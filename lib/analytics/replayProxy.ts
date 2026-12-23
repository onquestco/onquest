import { gunzipSync } from 'node:zlib';
import { ANON_ID, type Env } from './common';
import { downstreamHeaders, readBodyUpTo, upstreamHeaders } from './ingestProxy';

// /ingest/replay forwards session replay to PostHog (decision 0007), the same way /ingest
// forwards events: a route handler, so the browser's Referer, cookies, auth and IP never leave.
// It answers two things only: the project's replay settings (GET array/<key>/config) and
// recording batches (POST s). A batch is opened and rebuilt: only $snapshot events go on, with
// the recorder's own properties, under the verified session's user key or the anon id.

/** Vercel takes 4.5 MB per request; a recorder batch stays well under 1 MB compressed. */
export const MAX_REPLAY_BODY_BYTES = 4 * 1024 * 1024;
const MAX_UNZIPPED_BYTES = 16 * 1024 * 1024;
const MAX_SNAPSHOTS = 100;
const KEPT_PROPERTIES = new Set(['$session_id', '$window_id', '$lib', '$lib_version']);

type Snapshot = { event: '$snapshot'; properties: Record<string, unknown>; timestamp?: string; uuid?: string };
export type ReplayRoute = { kind: 'config' } | { kind: 'snapshots' } | null;

/** "array/<our key>/config" or "s"; anything else (flags, events, scripts) is not forwarded. */
export function replayRoute(path: string[], apiKey: string): ReplayRoute {
  const joined = path.join('/').replace(/\/$/, '');
  if (joined === `array/${apiKey}/config`) return { kind: 'config' };
  if (joined === 's') return { kind: 'snapshots' };
  return null;
}

/** Remote config is served from PostHog's assets host: us.i.posthog.com → us-assets.i.posthog.com. */
export function assetsHost(host: string): string {
  return host.replace(/^(us|eu)\.i\.posthog\.com$/, '$1-assets.i.posthog.com');
}

/** The recorder's body: gzip, base64 (sendBeacon / form data) or plain JSON. Null when unreadable. */
export function decodeReplayBody(body: Uint8Array | null, search: string): unknown {
  if (!body || body.byteLength === 0) return null;
  try {
    if (body[0] === 0x1f && body[1] === 0x8b) {
      return JSON.parse(gunzipSync(body, { maxOutputLength: MAX_UNZIPPED_BYTES }).toString('utf8'));
    }
    const text = new TextDecoder('utf-8', { fatal: true }).decode(body);
    if (new URLSearchParams(search).get('compression') === 'base64') {
      const base64 = text.startsWith('data=') ? decodeURIComponent(text.slice(5)) : text;
      return JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
    }
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * The $snapshot events in a body, each rebuilt from the recorder's own properties
 * ($snapshot_data, $snapshot_bytes, $session_id, …) and nothing else: no URL, referrer, screen
 * size or person properties. Events that aren't $snapshot, or have no usable id, are dropped.
 */
export function cleanSnapshots(
  parsed: unknown,
  context: { userKey: string | null; env: Env; apiKey: string },
): Snapshot[] {
  const list: unknown[] = Array.isArray(parsed)
    ? parsed
    : isObject(parsed) && Array.isArray(parsed.batch)
      ? parsed.batch
      : [parsed];
  if (list.length > MAX_SNAPSHOTS) return [];
  const out: Snapshot[] = [];
  for (const item of list) {
    if (!isObject(item) || item.event !== '$snapshot' || !isObject(item.properties)) continue;
    const anon = item.properties.distinct_id;
    const distinctId = context.userKey ?? (typeof anon === 'string' && ANON_ID.test(anon) ? anon : null);
    if (!distinctId || !Array.isArray(item.properties.$snapshot_data)) continue;
    if (typeof item.properties.$session_id !== 'string') continue;
    const kept = Object.fromEntries(
      Object.entries(item.properties).filter(([name]) => name.startsWith('$snapshot_') || KEPT_PROPERTIES.has(name)),
    );
    out.push({
      event: '$snapshot',
      properties: { ...kept, distinct_id: distinctId, token: context.apiKey, env: context.env, $geoip_disable: true },
      ...(typeof item.timestamp === 'string' ? { timestamp: item.timestamp } : {}),
      ...(typeof item.uuid === 'string' ? { uuid: item.uuid } : {}),
    });
  }
  return out;
}

export type ReplayDeps = {
  apiKey: string | undefined;
  host: string;
  env: Env;
  sessionUserKey: () => Promise<string | null>;
  send: typeof fetch;
  /** One line per request, for Vercel's runtime logs. Counts and settings only, never content. */
  log?: (line: string) => void;
};

const notForwarded = () => new Response(null, { status: 204 });

/**
 * What PostHog's replay settings say, without the rest of the config: whether recording is on
 * and what could hold it back (minimum duration, sampling, a linked flag or URL/event triggers).
 */
export function describeReplayConfig(config: unknown): Record<string, unknown> {
  if (!isObject(config)) return { readable: false };
  const replay = config.sessionRecording;
  if (!isObject(replay)) return { recording: replay === undefined ? 'missing' : replay };
  const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);
  return {
    recording: true,
    endpoint: replay.endpoint,
    minimumDurationMs: replay.minimumDurationMilliseconds ?? null,
    sampleRate: replay.sampleRate ?? null,
    linkedFlag: replay.linkedFlag ? 'set' : null,
    urlTriggers: count(replay.urlTriggers),
    eventTriggers: count(replay.eventTriggers),
    urlBlocklist: count(replay.urlBlocklist),
  };
}

/** The site's own origin ("https://onquest.in"), which PostHog checks against authorized domains. */
export function siteOrigin(requestUrl: string): string {
  return new URL(requestUrl).origin;
}

/** GET/POST /ingest/replay/<path>: replay settings and recording batches, nothing else. */
export async function handleReplay(request: Request, path: string[], deps: ReplayDeps): Promise<Response> {
  const log = deps.log ?? ((line: string) => console.info(line));
  if (!deps.apiKey) return notForwarded();
  const route = replayRoute(path, deps.apiKey);
  if (!route) return notForwarded();
  try {
    if (route.kind === 'config') {
      if (request.method !== 'GET') return notForwarded();
      // The browser sends no Origin on a same-site GET and we never pass its Referer on, so name
      // our own site: PostHog turns recording off for an unknown origin when authorized domains are set.
      const origin = siteOrigin(request.url);
      const headers = upstreamHeaders(request.headers);
      headers.set('origin', origin);
      headers.set('referer', `${origin}/`);
      const upstream = await deps.send(`https://${assetsHost(deps.host)}/array/${deps.apiKey}/config`, { headers });
      const text = await upstream.text();
      let summary: Record<string, unknown> = { readable: false };
      try {
        summary = describeReplayConfig(JSON.parse(text));
      } catch {
        // Not JSON: logged as unreadable.
      }
      log(`[replay] config ${JSON.stringify({ status: upstream.status, origin, ...summary })}`);
      const responseHeaders = downstreamHeaders(upstream.headers);
      responseHeaders.set('cache-control', 'no-store');
      return new Response(text, { status: upstream.status, headers: responseHeaders });
    }
    if (request.method !== 'POST') return notForwarded();
    const search = new URL(request.url).search;
    const body = await readBodyUpTo(request, MAX_REPLAY_BODY_BYTES);
    const parsed = decodeReplayBody(body, search);
    if (parsed === null) {
      log(`[replay] unreadable body ${JSON.stringify({ bytes: body?.byteLength ?? null, search: searchKeys(search) })}`);
      return notForwarded();
    }
    const userKey = await deps.sessionUserKey();
    const batch = cleanSnapshots(parsed, { userKey, env: deps.env, apiKey: deps.apiKey });
    const received = Array.isArray(parsed) ? parsed.length : isObject(parsed) && Array.isArray(parsed.batch) ? parsed.batch.length : 1;
    if (batch.length === 0) {
      log(`[replay] no snapshots kept ${JSON.stringify({ received, signedIn: userKey !== null })}`);
      return notForwarded();
    }
    const upstream = await deps.send(`https://${deps.host}/s/`, {
      method: 'POST',
      headers: upstreamHeaders(request.headers),
      body: JSON.stringify({ api_key: deps.apiKey, batch }),
    });
    const answer = await upstream.text();
    log(
      `[replay] snapshots ${JSON.stringify({ received, kept: batch.length, status: upstream.status, ...(upstream.ok ? {} : { answer: answer.slice(0, 300) }) })}`,
    );
    return new Response(answer, { status: upstream.status, headers: downstreamHeaders(upstream.headers) });
  } catch (error) {
    log(`[replay] failed ${error instanceof Error ? error.name : 'unknown'}`);
    return new Response(null, { status: 502 });
  }
}

/** Only the names of the query parameters ("compression", "ver"), never their values. */
function searchKeys(search: string): string[] {
  return [...new URLSearchParams(search).keys()];
}

import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import {
  assetsHost,
  cleanSnapshots,
  decodeReplayBody,
  describeReplayConfig,
  handleReplay,
  replayRoute,
} from './replayProxy';

const KEY = 'phc_test';
const ANON = 'anon_0f8c06e0-ff8e-4996-ada5-c17de627ae88';

const snapshot = (extra: Record<string, unknown> = {}) => ({
  event: '$snapshot',
  uuid: '0193-uuid',
  timestamp: '2026-12-22T10:00:00.000Z',
  properties: {
    distinct_id: ANON,
    token: KEY,
    $session_id: 's1',
    $window_id: 'w1',
    $snapshot_data: [{ type: 2, data: {} }],
    $snapshot_bytes: 120,
    $snapshot_source: 'web',
    $lib: 'web',
    $lib_version: '1.467.4',
    $current_url: 'https://onquest.in/@riya/secret-k3f9x2',
    $referrer: 'https://instagram.com/',
    $screen_width: 390,
    $ip: '1.2.3.4',
    ...extra,
  },
});

describe('replayRoute', () => {
  it('answers only our config and recording batches', () => {
    expect(replayRoute(['array', KEY, 'config'], KEY)).toEqual({ kind: 'config' });
    expect(replayRoute(['s', ''], KEY)).toEqual({ kind: 'snapshots' });
    expect(replayRoute(['s'], KEY)).toEqual({ kind: 'snapshots' });
    expect(replayRoute(['array', 'phc_other', 'config'], KEY)).toBeNull();
    expect(replayRoute(['flags'], KEY)).toBeNull();
    expect(replayRoute(['e'], KEY)).toBeNull();
    expect(replayRoute(['static', 'recorder.js'], KEY)).toBeNull();
    expect(replayRoute(['api', 'projects'], KEY)).toBeNull();
  });

  it('reads config from the assets host', () => {
    expect(assetsHost('us.i.posthog.com')).toBe('us-assets.i.posthog.com');
    expect(assetsHost('eu.i.posthog.com')).toBe('eu-assets.i.posthog.com');
  });
});

describe('decodeReplayBody', () => {
  const json = JSON.stringify([snapshot()]);

  it('reads gzip, base64 and plain JSON', () => {
    expect(decodeReplayBody(new Uint8Array(gzipSync(json)), '?ver=1')).toEqual([snapshot()]);
    const base64 = `data=${encodeURIComponent(Buffer.from(json).toString('base64'))}`;
    expect(decodeReplayBody(new TextEncoder().encode(base64), '?compression=base64')).toEqual([snapshot()]);
    expect(decodeReplayBody(new TextEncoder().encode(json), '')).toEqual([snapshot()]);
  });

  it('gives null for anything unreadable', () => {
    expect(decodeReplayBody(null, '')).toBeNull();
    expect(decodeReplayBody(new Uint8Array([0x1f, 0x8b, 1, 2, 3]), '')).toBeNull();
    expect(decodeReplayBody(new TextEncoder().encode('not json'), '')).toBeNull();
  });
});

describe('cleanSnapshots', () => {
  const context = { userKey: null, env: 'production' as const, apiKey: KEY };

  it('keeps the recording and drops the page address, referrer, screen and IP', () => {
    const [out] = cleanSnapshots([snapshot()], context);
    expect(out?.properties).toEqual({
      $session_id: 's1',
      $window_id: 'w1',
      $snapshot_data: [{ type: 2, data: {} }],
      $snapshot_bytes: 120,
      $snapshot_source: 'web',
      $lib: 'web',
      $lib_version: '1.467.4',
      distinct_id: ANON,
      token: KEY,
      env: 'production',
      $geoip_disable: true,
    });
    expect(JSON.stringify(out)).not.toContain('secret-k3f9x2');
    expect(out?.timestamp).toBe('2026-12-22T10:00:00.000Z');
  });

  it('puts a signed-in recording under the verified user key', () => {
    const [out] = cleanSnapshots([snapshot()], { ...context, userKey: 'user-key-1' });
    expect(out?.properties.distinct_id).toBe('user-key-1');
  });

  it('drops other events and snapshots without a usable id or data', () => {
    const others = [
      { event: '$pageview', properties: { distinct_id: ANON } },
      { event: '$identify', properties: { distinct_id: ANON } },
      snapshot({ distinct_id: 'someone-else' }),
      snapshot({ $snapshot_data: 'x' }),
      snapshot({ $session_id: undefined }),
    ];
    expect(cleanSnapshots(others, context)).toEqual([]);
    expect(cleanSnapshots({ batch: [snapshot()] }, context)).toHaveLength(1);
  });

  it('refuses oversized batches', () => {
    expect(cleanSnapshots(Array.from({ length: 101 }, () => snapshot()), context)).toEqual([]);
  });
});

describe('describeReplayConfig', () => {
  it('says whether recording is on and what could hold it back', () => {
    expect(describeReplayConfig({ sessionRecording: false })).toEqual({ recording: false });
    expect(describeReplayConfig({})).toEqual({ recording: 'missing' });
    expect(describeReplayConfig('x')).toEqual({ readable: false });
    expect(
      describeReplayConfig({
        sessionRecording: { endpoint: '/s/', sampleRate: '0.5', linkedFlag: 'flag', urlTriggers: [{}], eventTriggers: [] },
      }),
    ).toEqual({
      recording: true,
      endpoint: '/s/',
      minimumDurationMs: null,
      sampleRate: '0.5',
      linkedFlag: 'set',
      urlTriggers: 1,
      eventTriggers: 0,
      urlBlocklist: 0,
    });
  });
});

describe('handleReplay', () => {
  type Send = (url: string | URL | Request, init?: RequestInit) => Promise<Response>;
  const reply = (body: string, init?: ResponseInit): Send => vi.fn(async () => new Response(body, init));
  const deps = (send: Send = reply('{}', { status: 200 })) => ({
    apiKey: KEY,
    host: 'us.i.posthog.com',
    env: 'preview' as const,
    sessionUserKey: async () => null,
    send,
    log: () => undefined,
  });

  it('forwards a cleaned batch to /s/ without cookies, referer or IP', async () => {
    const send = vi.fn<Send>(async () => new Response('{}', { status: 200, headers: { 'set-cookie': 'ph=1' } }));
    const request = new Request('https://onquest.in/ingest/replay/s/?ver=1.467.4', {
      method: 'POST',
      headers: { cookie: 'sb-x=1', referer: 'https://onquest.in/@riya/secret-k3f9x2', 'x-forwarded-for': '1.2.3.4' },
      body: new Uint8Array(gzipSync(JSON.stringify([snapshot()]))),
    });
    const response = await handleReplay(request, ['s', ''], deps(send));
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toBeNull();
    const [url, init = {}] = send.mock.calls[0] ?? [];
    expect(url).toBe('https://us.i.posthog.com/s/');
    const headers = new Headers(init.headers);
    expect(headers.get('cookie')).toBeNull();
    expect(headers.get('referer')).toBeNull();
    expect(headers.get('x-forwarded-for')).toBeNull();
    const body = JSON.parse(String(init.body));
    expect(body.api_key).toBe(KEY);
    expect(body.batch).toHaveLength(1);
    expect(String(init.body)).not.toContain('secret-k3f9x2');
  });

  it('serves the replay settings from the assets host', async () => {
    const send = vi.fn<Send>(async () => new Response('{"sessionRecording":false}', { status: 200 }));
    const request = new Request(`https://onquest.in/ingest/replay/array/${KEY}/config`);
    const response = await handleReplay(request, ['array', KEY, 'config'], deps(send));
    expect(await response.text()).toBe('{"sessionRecording":false}');
    expect(send.mock.calls[0]?.[0]).toBe(`https://us-assets.i.posthog.com/array/${KEY}/config`);
  });

  it('names our own site as the origin of the config request, and logs what it says', async () => {
    const config = { sessionRecording: { endpoint: '/s/', minimumDurationMilliseconds: 5000, urlTriggers: [] } };
    const send = vi.fn<Send>(async () => new Response(JSON.stringify(config), { status: 200 }));
    const lines: string[] = [];
    const request = new Request(`https://onquest.in/ingest/replay/array/${KEY}/config`, {
      headers: { referer: 'https://onquest.in/@riya/secret-k3f9x2' },
    });
    await handleReplay(request, ['array', KEY, 'config'], { ...deps(send), log: (line) => lines.push(line) });
    const headers = new Headers(send.mock.calls[0]?.[1]?.headers);
    expect(headers.get('origin')).toBe('https://onquest.in');
    expect(headers.get('referer')).toBe('https://onquest.in/');
    expect(lines.join(' ')).toContain('"minimumDurationMs":5000');
    expect(lines.join(' ')).not.toContain('secret-k3f9x2');
  });

  it('logs the upstream answer when PostHog refuses a batch', async () => {
    const send = vi.fn<Send>(async () => new Response('invalid payload', { status: 400 }));
    const lines: string[] = [];
    const request = new Request('https://onquest.in/ingest/replay/s/', {
      method: 'POST',
      body: JSON.stringify([snapshot()]),
    });
    const response = await handleReplay(request, ['s'], { ...deps(send), log: (line) => lines.push(line) });
    expect(response.status).toBe(400);
    expect(lines[0]).toContain('"status":400');
    expect(lines[0]).toContain('invalid payload');
  });

  it('sends nothing without a key, for other paths, or for a body with no snapshots', async () => {
    const send = vi.fn<Send>(async () => new Response('{}'));
    const post = (body: string) => new Request('https://onquest.in/ingest/replay/s/', { method: 'POST', body });
    expect((await handleReplay(post('[]'), ['s'], { ...deps(send), apiKey: undefined })).status).toBe(204);
    expect((await handleReplay(post('{}'), ['flags'], deps(send))).status).toBe(204);
    expect((await handleReplay(post('[{"event":"$pageview","properties":{}}]'), ['s'], deps(send))).status).toBe(204);
    expect(send).not.toHaveBeenCalled();
  });
});

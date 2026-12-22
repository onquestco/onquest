import type { BeforeSendFn, PostHogConfig } from 'posthog-js';
import { routeTemplate } from './routeTemplate';

// Session replay (decision 0006). A recording of how a page moves (layout, scrolls, taps), never
// what it says: every bit of text, every input and every image is hidden in the browser before
// anything is sent, and page addresses keep the route pattern only, like analytics events.
// posthog-js records and nothing else: our own sender (client.ts) still sends every event.

/** Where the recorder sends to: our /ingest route, which forwards only $snapshot batches. */
export const REPLAY_API_HOST = '/ingest/replay';

/** On only with a PostHog key and NEXT_PUBLIC_SESSION_REPLAY=on. Inlined at build time. */
export function replayEnabled(flag: string | undefined, key: string | undefined): boolean {
  return Boolean(key) && flag?.trim().toLowerCase() === 'on';
}

/** "https://onquest.in/@riya/goa-k3f9x2?x=1#top" → "https://onquest.in/@[handle]/[slug]". */
export function maskPageUrl(url: string): string {
  try {
    const parsed = new URL(url, 'https://onquest.in');
    // Other sites (a stylesheet's host, a map tile server) keep only their origin.
    if (parsed.host !== 'onquest.in' && !isOurHost(parsed.host)) return parsed.origin;
    return `https://onquest.in${routeTemplate(parsed.pathname)}`;
  } catch {
    return 'https://onquest.in/[other]';
  }
}

function isOurHost(host: string): boolean {
  return host === 'www.onquest.in' || host.startsWith('localhost') || host.endsWith('.vercel.app');
}

const URL_ATTRIBUTES = new Set(['href', 'action', 'formaction', 'cite']);
const MEDIA_ATTRIBUTES = new Set(['src', 'srcset', 'poster', 'data-src', 'xlink:href', 'imagesrcset']);
const TEXT_ATTRIBUTES = new Set(['alt', 'title', 'placeholder', 'value', 'content', 'label']);
const CSS_URL = /url\((?:[^()]|\([^()]*\))*\)/gi;

/**
 * Element attributes as recorded. Links keep the route pattern (an unlisted Quest's slug never
 * leaves), media addresses are dropped (photo links), and so are background images in inline
 * styles. Everything else, like class and layout styles, stays so the replay looks right.
 */
export function maskAttribute(name: string, value: string): string {
  const attribute = name.toLowerCase();
  if (URL_ATTRIBUTES.has(attribute)) return value.startsWith('#') ? value : maskPageUrl(value);
  if (MEDIA_ATTRIBUTES.has(attribute)) return '';
  if (attribute === 'style') return value.replace(CSS_URL, 'none');
  // Alt text, titles, labels and values can be a caption or a person's name.
  if (TEXT_ATTRIBUTES.has(attribute) || attribute.startsWith('aria-')) return value ? '*' : value;
  return value;
}

/** Only the recorder's own events leave the browser; posthog-js sends nothing else. */
export const keepSnapshotsOnly: BeforeSendFn = (event) => (event?.event === '$snapshot' ? event : null);

/** The posthog-js settings. bootstrapId is our anon_id, so a replay joins the same person. */
export function replayConfig(bootstrapId: string): Partial<PostHogConfig> {
  return {
    api_host: REPLAY_API_HOST,
    ui_host: null,
    bootstrap: { distinctID: bootstrapId },
    persistence: 'localStorage',
    respect_dnt: true,
    // Nothing but the recorder: no events, pageviews, clicks, surveys, flags or extra scripts.
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    capture_exceptions: false,
    capture_performance: false,
    rageclick: false,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
    disable_external_dependency_loading: true,
    advanced_disable_feature_flags: true,
    advanced_disable_feature_flags_on_first_load: true,
    person_profiles: 'never',
    save_referrer: false,
    disable_capture_url_hashes: true,
    mask_all_text: true,
    mask_all_element_attributes: true,
    mask_personal_data_properties: true,
    get_current_url: maskPageUrl,
    before_send: keepSnapshotsOnly,
    enable_recording_console_log: false,
    disable_session_recording: false,
    session_recording: {
      maskAllInputs: true,
      // Every text node: captions, titles, comments, names and handles all show as ***.
      maskTextSelector: '*',
      // Photos, maps, videos and file pickers become grey boxes of the same size.
      blockSelector: 'img, picture, video, canvas, iframe, svg image, input[type="file"], [data-replay-hide]',
      maskAttributeFn: maskAttribute,
      // Page addresses in the recording (and any network entry) keep the route pattern only.
      maskCapturedNetworkRequestFn: (request) => ({ ...request, name: maskPageUrl(request.name) }),
      recordHeaders: false,
      recordBody: false,
      recordCrossOriginIframes: false,
      collectFonts: false,
      captureJsonLd: false,
    },
  };
}

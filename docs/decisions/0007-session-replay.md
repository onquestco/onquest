# 0007: Session replay in PostHog, with all text, inputs and images hidden

- **Status:** Proposed. Founder request of 22 Dec 2026 ("setup session replay using PostHog"), built on branch `feat/session-replay`; becomes Accepted when the CTO merges the PR and the founder approves the privacy policy wording below.
- **Applies to:** the browser (`lib/analytics/SessionReplay.tsx`, `lib/analytics/replayConfig.ts`) and the `/ingest/replay` route (`lib/analytics/replayProxy.ts`).
- **Overrides:** spec A §3.9 and the MVP plan reviews ("`disable_session_recording: true` … no session replay"), spec B review tech 7, `docs/specs/onquest-mvp-tasks.md` step 5 ("session replay off"), and the comment in `lib/analytics/client.ts` that we use no posthog-js. Everything else in those rules still holds: our own events keep going through `client.ts` and `/ingest`.

## Decision

1. **posthog-js records and does nothing else.** It loads only when `NEXT_PUBLIC_SESSION_REPLAY=on` (and a PostHog key is set), after the page is up, in its own chunk, from the `posthog-js/full/no-external` bundle (recorder built in, no outside scripts). Autocapture, pageviews, page leaves, heatmaps, dead clicks, exceptions, network timing, console logs, surveys, flags and the toolbar are all off; `before_send` drops every event but `$snapshot`. No cookies (`persistence: 'localStorage'`); Do Not Track is respected.
2. **The recording shows layout and movement, never content.** In the browser, before anything is sent:
   - every text node is masked (`maskTextSelector: '*'`), so captions, titles, comments, names and handles show as `***`;
   - every input is masked (`maskAllInputs`);
   - images, pictures, videos, canvases (the map), iframes, SVG images and file pickers are blocked (grey boxes of the same size), and anything marked `data-replay-hide`;
   - `src`/`srcset`/`poster` are emptied, background `url(…)`s in inline styles become `none`, and `alt`, `title`, `aria-*`, `placeholder`, `value` and `content` become `*`;
   - every page address, in the recording and on links (`href`), keeps the route pattern only (`/@[handle]/[slug]`, `routeTemplate()`), never a handle, slug, key, query or hash.
3. **`/ingest/replay` is the only way out.** It answers two things: the project's replay settings (`GET array/<key>/config`, from PostHog's assets host) and recording batches (`POST s`). Everything else gets 204. A batch is opened (gzip, base64 or JSON), and only `$snapshot` events with the recorder's own properties (`$snapshot_*`, `$session_id`, `$window_id`, `$lib`, `$lib_version`) are re-sent to `https://<POSTHOG_HOST>/s/`: no URL, referrer, screen size or IP. Like `/ingest`, it forwards no cookies, Referer, auth or `x-forwarded-for`, and sets `$geoip_disable`. The settings request names our own site (`Origin: https://onquest.in`), never the visitor's page, because PostHog turns recording off for an unknown origin when authorized domains are set. Each request logs one line (`[replay] …`, counts and settings only) to Vercel's runtime logs.
4. **Identity is decided on the server**, as in decision 0004: a signed-in recording goes under the verified session's user key, a signed-out one under the anon id (`oq_anon_id`, the same id our events use, passed to posthog-js as its bootstrap id). posthog-js makes no person profiles (`person_profiles: 'never'`).
5. **Two switches.** `NEXT_PUBLIC_SESSION_REPLAY` (Vercel, inlined at build: redeploy after changing) decides whether the recorder loads at all; PostHog's own *Session replay → Record user sessions* setting decides whether it records (posthog-js reads it from the remote config). Sampling, minimum duration and URL triggers are set in PostHog too. The masking in point 2 is set in code and wins over PostHog's "Privacy and masking" settings.

## Why

The founders want to watch how people move through OnQuest (where they hesitate, what they tap, where they give up) to fix the UX, which events alone don't show. Masking everything keeps the old rule's intent: no user text, photos or unlisted links leave the browser.

## Consequences

- The privacy policy changes in the same PR, shown only while `NEXT_PUBLIC_SESSION_REPLAY=on` (so it stays true of the build either way). **Founder to approve the wording** before Production turns it on: "With session recording on, we also record how pages move as you use them (layout, scrolling and taps) to find what's hard to use. All text, everything you type and every photo is hidden before it leaves your device, and page addresses never include your username or Quest links. Recordings are kept for 30 days." Set PostHog's recording retention to 30 days to match.
- Account deletion (spec AN-04) deletes the PostHog person and events; recordings of that person are not deleted by that call and expire with the retention period. If that's not enough, add a recordings delete to `lib/analytics/erasure.ts`.
- Text masking makes replays harder to follow (every label is `***`). To show app labels later, narrow `maskTextSelector` to user content only; never unmask user content.
- New dependency: `posthog-js` (browser only, loaded on demand).

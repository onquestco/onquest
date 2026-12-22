# 0008: Instagram reels play inside blogs, after a tap

- **Status:** Proposed. Founder-side request of 23 Dec 2026 ("insta reels embedded"), built on branch `instagram-reel-embeds`; becomes Accepted when the CTO merges the PR and the founder approves the privacy policy wording below.
- **Applies to:** `lib/blog/instagram.ts`, `features/blogs/BlogReel.tsx`, `BlogBody.tsx` (blog page and Preview).
- **Overrides:** the blogs PRD's "Out of scope: embedded videos" and its "Pasted links … no link previews", for Instagram posts on a line of their own only. Other links and other video sites are unchanged.

## Decision

1. **A line with nothing but Instagram links becomes players.** `https://(www.|m.)instagram.com/(reel|reels|p|tv)/<code>`, with or without the creator's name in the path. In a sentence, list or quote it stays a link.
2. **Nothing loads from Instagram until the reader taps play.** Then one iframe, `https://www.instagram.com/<kind>/<code>/embed/`, rebuilt from the code alone. No `embed.js`: no third-party script ever runs on our origin.
3. **The link is always in the HTML**, so a reel works without JavaScript, stays credited to its creator, and still leads somewhere if it's taken down.
4. **The iframe is sandboxed** (scripts, its own storage, popups; no top-level navigation, forms or downloads).

## Why tap to play

The privacy policy says "No advertising or third-party tracking cookies". A player that loads with the page would break that for every reader. It would also add up to a dozen Instagram pages to a blog, which hurts load speed and so search ranking.

## Consequences

- Privacy policy, "Cookies and storage", gains (**founder to approve the wording**): "Some blogs include Instagram reels. Nothing loads from Instagram until you tap play. After that, Instagram can set its own cookies and see your IP address, under its own privacy policy."
- Already published blogs with a reel link on its own line start showing a player. No stored text changes, and a rollback shows the plain links again.
- The planned CSP needs `frame-src https://www.instagram.com` (docs/03 §B.3; not set in code yet).
- Instagram decides what its player shows: private, deleted or embed-disabled reels show its own message, and the first tap may only load the player.
- Session replay already blocks iframes (decision 0007).

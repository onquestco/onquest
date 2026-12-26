export const SITE_NAME = 'OnQuest';

/** Absolute base URL, without a trailing slash. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;

/**
 * "See an example" in What's a Quest: Alok's published Madikeri Quest (founder's pick, 26 Dec 2026).
 * Safe to hard-code: a slug never changes after first publish, and an old handle 308s to the new one.
 * If this Quest goes private or is deleted, the link shows the unavailable page: pick another then.
 */
export const EXAMPLE_QUEST_PATH = '/@alok/the-madikeri-diary';

/** Settings → Send feedback (a mailto link). Founder to confirm the address. */
export const SUPPORT_EMAIL = 'support@onquest.in';

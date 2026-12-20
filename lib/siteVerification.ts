import type { Metadata } from 'next';

type Env = { GOOGLE_SITE_VERIFICATION?: string; BING_SITE_VERIFICATION?: string };

/**
 * Search Console (Google) and Bing Webmaster Tools ownership tags, from optional env vars so the
 * tokens can be pasted in Vercel. Unset or blank: no tag at all.
 */
export function siteVerification(env: Env = process.env): Metadata['verification'] {
  const google = env.GOOGLE_SITE_VERIFICATION?.trim();
  const bing = env.BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return undefined;
  return {
    ...(google ? { google } : {}),
    ...(bing ? { other: { 'msvalidate.01': bing } } : {}),
  };
}

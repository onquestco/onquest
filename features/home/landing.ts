import type { Metadata } from 'next';
import { absoluteUrl, SITE_NAME, SITE_URL } from '@/lib/site';

// onquest.in/ for signed-out visitors and crawlers: the public Home feed under an indexable URL.
// /home stays noindex (it's an app screen); this is the one address search engines should show.

export const LANDING_TITLE = `${SITE_NAME}: a home for your trips`;

export const LANDING_DESCRIPTION =
  'Turn your trip photos into interactive travel scrapbooks called Quests. Share them with a link, write travel blogs and export to Instagram stories.';

/** Read by crawlers and screen readers; the banner's h1 stays the visible heading. */
export const LANDING_INTRO = `${SITE_NAME} is a home on the web for your trips. ${LANDING_DESCRIPTION} Browse Quests and blogs from travelers below.`;

/**
 * Where `/` sends someone, or null to show the landing page. `?deleted=1` (after deleting an
 * account) goes to sign-in for its notice; signed-in people go to Home, as before.
 */
export function landingRedirect({ deleted, signedIn }: { deleted: boolean; signedIn: boolean }): string | null {
  if (deleted) return '/login?deleted=1';
  if (signedIn) return '/home';
  return null;
}

export function landingMetadata(): Metadata {
  const url = absoluteUrl('/');
  return {
    title: { absolute: LANDING_TITLE },
    description: LANDING_DESCRIPTION,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      title: LANDING_TITLE,
      description: LANDING_DESCRIPTION,
      url,
    },
    twitter: { card: 'summary', title: LANDING_TITLE, description: LANDING_DESCRIPTION },
  };
}

/** schema.org for the landing page (docs/03 §C.3): WebSite + Organization. Serialize with serializeJsonLd(). */
export function landingJsonLd() {
  const url = absoluteUrl('/');
  const organizationId = `${SITE_URL}/#organization`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: SITE_NAME,
        url,
        description: LANDING_DESCRIPTION,
        inLanguage: 'en',
        publisher: { '@id': organizationId },
      },
      {
        '@type': 'Organization',
        '@id': organizationId,
        name: SITE_NAME,
        url,
        logo: absoluteUrl('/apple-icon.png'),
      },
    ],
  };
}

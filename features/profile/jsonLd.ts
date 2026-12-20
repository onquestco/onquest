import { absoluteUrl, SITE_NAME, SITE_URL } from '@/lib/site';
import type { ProfileView } from './getProfile';

const isAbsoluteHttpUrl = (url: string) => /^https?:\/\//.test(url);

/**
 * schema.org for /@handle (docs/03 §C.3): a ProfilePage about a Person, and its breadcrumb
 * (Home → @handle). Bios are user text: serialize with serializeJsonLd(), which escapes "<".
 */
export function profileJsonLd(profile: ProfileView) {
  const url = absoluteUrl(`/@${profile.handle}`);
  const person = {
    '@type': 'Person',
    name: profile.name,
    alternateName: `@${profile.handle}`,
    url,
    ...(profile.avatarUrl && isAbsoluteHttpUrl(profile.avatarUrl) ? { image: profile.avatarUrl } : {}),
    ...(profile.bio ? { description: profile.bio } : {}),
  };
  const page = { '@type': 'ProfilePage', url, mainEntity: person };
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: `@${profile.handle}`, item: url },
    ],
  };
  return { '@context': 'https://schema.org', '@graph': [page, breadcrumb] };
}

import type { Metadata } from 'next';
import { absoluteUrl, SITE_NAME } from '@/lib/site';
import type { ProfileView } from './getProfile';

/** The line under the name on the link preview: "2 Quests · Goa, Gokarna". */
export function profileSummary(profile: ProfileView): string | undefined {
  const parts = [
    profile.stats.quests > 0 && `${profile.stats.quests} ${profile.stats.quests === 1 ? 'Quest' : 'Quests'}`,
    profile.places.length > 0 && profile.places.slice(0, 3).join(', '),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/** /@handle: indexed only with at least one public Quest or public blog (spec C §4.4, blogs D9). */
export function profileMetadata(profile: ProfileView): Metadata {
  const url = absoluteUrl(`/@${profile.handle}`);
  const description =
    profile.bio ??
    `${profile.stats.quests} ${profile.stats.quests === 1 ? 'Quest' : 'Quests'} on ${SITE_NAME}${
      profile.places.length > 0 ? `: ${profile.places.slice(0, 5).join(', ')}` : ''
    }`;
  return {
    title: `${profile.name} (@${profile.handle}) | ${SITE_NAME}`,
    description: description.slice(0, 155),
    alternates: { canonical: url },
    robots:
      profile.stats.quests > 0 || profile.blogs.length > 0
        ? { index: true, follow: true }
        : { index: false, follow: true },
    // og:image comes from app/(public)/u/[handle]/opengraph-image.tsx; X reuses it for the large card.
    openGraph: { type: 'profile', siteName: SITE_NAME, title: profile.name, url, description, username: profile.handle },
    twitter: { card: 'summary_large_image', title: `${profile.name} (@${profile.handle})`, description: description.slice(0, 155) },
  };
}

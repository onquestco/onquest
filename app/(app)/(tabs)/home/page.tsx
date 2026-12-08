import type { Metadata } from 'next';
import { getCurrentUser, getMyProfile } from '@/features/account/getCurrentUser';
import { getFollowingCount, getHome } from '@/features/home/getHome';
import { HomeView } from '@/features/home/HomeView';
import { getYourQuests } from '@/features/quests/getYourQuests';
import { SITE_NAME } from '@/lib/site';

export const metadata: Metadata = { title: `Home | ${SITE_NAME}`, robots: { index: false } };

// Open to everyone (OQ-16). Signed out: no greeting, no Your Quests, no follow feed.
export default async function HomePage() {
  const user = await getCurrentUser();
  const [profile, yourQuests, home, followingCount] = await Promise.all([
    user ? getMyProfile(user.id) : null,
    user ? getYourQuests() : [],
    getHome(Boolean(user)),
    user ? getFollowingCount(user.id) : 0,
  ]);
  return (
    <HomeView
      signedIn={Boolean(user)}
      name={profile?.name ?? null}
      yourQuests={yourQuests}
      feed={home.feed}
      suggested={home.suggested}
      followingCount={followingCount}
    />
  );
}

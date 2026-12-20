import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/features/account/getCurrentUser';
import { getHome } from '@/features/home/getHome';
import { landingMetadata, landingRedirect } from '@/features/home/landing';
import { LandingView } from '@/features/home/LandingView';

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata(): Promise<Metadata> {
  return landingMetadata();
}

// onquest.in: signed out (and crawlers), the public Home feed in the tabs shell, indexable.
// Signed in, Home as before (OQ-16); `?deleted=1` still goes to sign-in for its notice.
export default async function RootPage({ searchParams }: Props) {
  const deleted = (await searchParams).deleted === '1';
  const user = deleted ? null : await getCurrentUser();
  const destination = landingRedirect({ deleted, signedIn: Boolean(user) });
  if (destination) redirect(destination);
  const { suggested } = await getHome(false);
  return <LandingView suggested={suggested} />;
}

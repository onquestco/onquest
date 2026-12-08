import { redirect } from 'next/navigation';
import { getCurrentUser, getMyProfile } from '@/features/account/getCurrentUser';

// The desktop nav's Profile link on cached public pages, which don't know who's looking (OQ-5).
// Signed out, the (signed-in) layout sends people to /login; in the browser the sign-in popup
// catches the link first. Inherits the (app) layout's noindex.
export default async function MyProfilePage() {
  const user = await getCurrentUser();
  const profile = user ? await getMyProfile(user.id) : null;
  redirect(profile ? `/@${profile.handle}` : '/onboarding');
}

'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import { BottomBar } from '@/design-system/components/BottomBar';
import { ExploreIcon, HomeIcon, PlusIcon, ProfileIcon, QuestsIcon } from '@/design-system/components/icons';
import { askToSignIn } from '@/features/account/signInPrompt';
import { currentFromScreen, track } from '@/lib/analytics/client';
import { tabClickProperties, tabForHref, type TabName } from './tabEvents';

/**
 * Home · Explore · Create · Quests · Profile. Only on the tab screens; the create flow has none.
 * Signed out (no handle, OQ-16) Create, Quests and Profile open the sign-in popup: the links go
 * to pages that need an account, which SignInSheet catches.
 */
export function AppBottomBar({ handle }: { handle: string | null }) {
  const path = usePathname();
  const router = useRouter();
  const profile = handle ? `/@${handle}` : '/login?next=%2Fhome';
  const tab = (href: string, label: string, icon: ReactNode) => ({
    href,
    label,
    icon,
    // onquest.in/ is Home for signed-out visitors, so the Home tab is lit there too.
    active: path === href || (href === '/home' && path === '/'),
  });
  const tapped = (name: TabName) => track('tab_click', tabClickProperties(name, currentFromScreen()));

  // The tabs are design-system links: their taps are read here, on the way down.
  function tabLinkTapped(event: MouseEvent<HTMLElement>) {
    const href = (event.target as Element).closest('a')?.getAttribute('href');
    const name = href ? tabForHref(href, profile) : undefined;
    if (name) tapped(name);
  }

  return (
    <div className="contents" onClickCapture={tabLinkTapped}>
      <BottomBar
        left={[tab('/home', 'Home', <HomeIcon key="i" />), tab('/explore', 'Explore', <ExploreIcon key="i" />)]}
        right={[
          tab('/quests', 'Quests', <QuestsIcon key="i" />),
          tab(profile, 'Profile', <ProfileIcon key="i" />),
        ]}
        action={{
          label: 'Create',
          icon: <PlusIcon size={28} />,
          onClick: () => {
            tapped('create');
            if (handle) router.push('/create');
            // The Create tab is one of the "other interactions" (sign_in source 3), not a Make your own button.
            else askToSignIn({ intent: 'make_your_own', next: '/quests/new', source: 'other' });
          },
        }}
      />
    </div>
  );
}

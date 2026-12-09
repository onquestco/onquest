'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/design-system/components/Button';
import { Logo } from '@/design-system/components/Logo';
import { askToSignIn } from '@/features/account/signInPrompt';
import { BellBadge } from '@/features/notifications/BellBadge';
import { bellOpenedProperties } from '@/features/notifications/notificationClickEvents';
import { track } from '@/lib/analytics/client';
import { DesktopNav } from './DesktopNav';

// The prototype's top bar on the tabs: the logo on Home, the tab's name elsewhere, and the bell.
// From lg (1024 px, OQ-5) the desktop nav replaces all three; the tab's name stays for screen
// readers so every tab keeps its h1. Only lg: classes are added, so phones are unchanged.
const TITLES: Record<string, string> = { '/explore': 'Explore', '/quests': 'Your Quests' };

/**
 * Signed out (OQ-16) the bell becomes a Sign in button: there's nothing to be notified about.
 * `profileHref` is the Profile tab's link, the same one the bottom bar uses.
 */
export function AppHeader({ signedIn, profileHref }: { signedIn: boolean; profileHref: string }) {
  const pathname = usePathname();
  const title = TITLES[pathname];
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="mx-auto flex min-h-14 max-w-lg md:max-w-3xl lg:max-w-6xl items-center justify-between px-4 py-1">
        {title ? (
          <h1 className="text-title text-ink lg:sr-only">{title}</h1>
        ) : (
          <Link href="/home" aria-label="OnQuest home" className="lg:hidden">
            <Logo />
          </Link>
        )}
        {/* display: contents keeps the phone layout exactly as it was; lg hides it. */}
        <div className="contents lg:hidden">
          {signedIn ? (
            <BellBadge onOpen={(unread) => track('notification_click', bellOpenedProperties(unread))} />
          ) : (
            <Button
              variant="secondary"
              className="min-h-9 px-3.5 py-1.5 text-label"
              onClick={() => askToSignIn()}
            >
              Sign in
            </Button>
          )}
        </div>
        <DesktopNav profileHref={profileHref} signedIn={signedIn} />
      </div>
    </header>
  );
}

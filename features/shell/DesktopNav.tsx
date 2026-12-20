'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSyncExternalStore, type MouseEvent } from 'react';
import { Button } from '@/design-system/components/Button';
import { Logo } from '@/design-system/components/Logo';
import { askToSignIn, looksSignedIn } from '@/features/account/signInPrompt';
import { BellBadge } from '@/features/notifications/BellBadge';
import { bellOpenedProperties } from '@/features/notifications/notificationClickEvents';
import { currentFromScreen, track } from '@/lib/analytics/client';
import { tabClickProperties, tabForHref, type TabName } from './tabEvents';

// The desktop top nav (OQ-5): from lg (1024 px) it replaces the bottom bar, with the same
// destinations and the same tab_click codes. Below lg it's display: none, so phones are unchanged.

type Props = {
  /** `/@handle` when known on the server (tabs layout), `/profile` on cached public pages. */
  profileHref: string;
  /** true/false when the server knows (tabs layout); 'unknown' on cached pages: decided after mount. */
  signedIn: boolean | 'unknown';
};

export type NavLink = { href: string; label: string; active: boolean };

export function desktopNavLinks(pathname: string, profileHref: string): NavLink[] {
  return [
    { href: '/home', label: 'Home' },
    { href: '/explore', label: 'Explore' },
    { href: '/quests', label: 'Quests' },
    { href: profileHref, label: 'Profile' },
  ].map((link) => ({ ...link, active: pathname === link.href || (link.href === '/home' && pathname === '/') }));
}

/** Create: signed in it opens the create chooser; signed out the sign-in popup, as on the bottom bar. */
export function createClicked(signedIn: boolean, push: (href: string) => void) {
  if (signedIn) push('/create');
  // The Create tab is one of the "other interactions" (sign_in source 3), not a Make your own button.
  else askToSignIn({ intent: 'make_your_own', next: '/quests/new', source: 'other' });
}

const noSubscription = () => () => undefined;

export function DesktopNav({ profileHref, signedIn }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  // Cached pages can't know the viewer on the server: read the session cookie after hydration.
  const browserSignedIn = useSyncExternalStore(noSubscription, looksSignedIn, () => null);
  const resolved = signedIn === 'unknown' ? browserSignedIn : signedIn;
  const tapped = (name: TabName) => track('tab_click', tabClickProperties(name, currentFromScreen()));

  function linkClicked(event: MouseEvent<HTMLElement>) {
    const href = (event.target as Element).closest('a')?.getAttribute('href');
    const name = href ? tabForHref(href, profileHref) : undefined;
    if (name) tapped(name);
  }

  return (
    <nav aria-label="Main" className="hidden w-full items-center gap-8 lg:flex">
      <Link href="/home" aria-label="OnQuest home" className="flex min-h-11 items-center">
        <Logo />
      </Link>
      <ul className="flex items-center gap-6" onClickCapture={linkClicked}>
        {desktopNavLinks(pathname, profileHref).map((link) => (
          <li key={link.label}>
            <Link
              href={link.href}
              aria-current={link.active ? 'page' : undefined}
              className={`flex min-h-11 items-center text-body focus-visible:outline-2 focus-visible:outline-brand-strong ${
                link.active ? 'font-semibold text-brand-strong' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      <div className="ml-auto flex items-center gap-4">
        <Button
          onClick={() => {
            tapped('create');
            createClicked(resolved === true, (href) => router.push(href));
          }}
        >
          Create
        </Button>
        {/* Same size before and after the cookie is read, so nothing shifts. */}
        <div className="flex min-h-11 min-w-20 items-center justify-end">
          {resolved === true && (
            <BellBadge onOpen={(unread) => track('notification_click', bellOpenedProperties(unread))} />
          )}
          {resolved === false && (
            <Button variant="secondary" className="min-h-9 px-3.5 py-1.5 text-label" onClick={() => askToSignIn()}>
              Sign in
            </Button>
          )}
        </div>
      </div>
    </nav>
  );
}

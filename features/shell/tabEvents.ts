import { TAB_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';

// tab_click (analytics v2, docs/analytics/v2/events.csv): a tab in the bottom bar or desktop nav
// is tapped, with the screen it was tapped on. Signed out, Create, Quests and Profile still count as their tab; the
// sign-in popup they open sends sign_in_click.

export type TabName = keyof typeof TAB_CODE;

/**
 * Which tab a bottom-bar or desktop-nav link is. `profileHref` is the person's own profile, the
 * sign-in link, or `/profile` on cached pages that don't know who's looking (OQ-5).
 */
export function tabForHref(href: string, profileHref: string): TabName | undefined {
  if (href === profileHref) return 'profile';
  if (href === '/home') return 'home';
  if (href === '/explore') return 'explore';
  if (href === '/quests') return 'quests';
  return undefined;
}

export function tabClickProperties(tab: TabName, fromScreen: number): EventProps<'tab_click'> {
  return { tab: TAB_CODE[tab], from_screen: fromScreen };
}

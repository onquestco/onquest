import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { askToSignIn } from '@/features/account/signInPrompt';
import { tabForHref } from './tabEvents';
import { createClicked, DesktopNav, desktopNavLinks } from './DesktopNav';

// vi.mock is hoisted above the imports. Rendered outside Next.js, so a fixed pathname, a plain
// router and a plain <a> stand in for next/navigation and next/link.
const navigation = vi.hoisted(() => ({ pathname: '/explore' }));
vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: () => undefined }),
}));
type LinkProps = { href: string; children: ReactNode; className?: string; 'aria-current'?: 'page' };
vi.mock('next/link', () => ({
  default: ({ href, children, className, 'aria-current': current }: LinkProps) =>
    createElement('a', { href, className, 'aria-current': current }, children),
}));
vi.mock('@/features/account/signInPrompt', () => ({ askToSignIn: vi.fn(), looksSignedIn: () => false }));
vi.mock('@/features/notifications/BellBadge', () => ({
  BellBadge: () => createElement('a', { href: '/notifications' }, 'Bell'),
}));
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn(), currentFromScreen: () => 0 }));

const render = (props: Parameters<typeof DesktopNav>[0]) =>
  renderToStaticMarkup(createElement(DesktopNav, props));

beforeEach(() => vi.mocked(askToSignIn).mockClear());

describe('DesktopNav', () => {
  it('is hidden below lg, so phones and tablets keep the bottom bar', () => {
    const html = render({ profileHref: '/@riya', signedIn: true });
    // The Logo's image preload comes first in the markup, so no ^ here.
    expect(html).toMatch(/<nav aria-label="Main" class="hidden [^"]*lg:flex/);
  });

  it('links Home, Explore, Quests and Profile, and marks the current one', () => {
    navigation.pathname = '/explore';
    const html = render({ profileHref: '/@riya', signedIn: true });
    for (const href of ['/home', '/explore', '/quests', '/@riya']) expect(html).toContain(`href="${href}"`);
    expect(html).toMatch(/<a href="\/explore" class="[^"]*text-brand-strong[^"]*" aria-current="page">Explore<\/a>/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('>Create</button>');
  });

  it('marks Profile on your own profile', () => {
    expect(desktopNavLinks('/@riya', '/@riya').find((link) => link.active)?.label).toBe('Profile');
    expect(desktopNavLinks('/@sam', '/@riya').some((link) => link.active)).toBe(false);
  });

  it('marks Home on onquest.in/, the signed-out Home', () => {
    expect(desktopNavLinks('/', '/profile').find((link) => link.active)?.label).toBe('Home');
  });

  it('signed in shows the bell; signed out shows Sign in and the same sign-in Profile link as the bottom bar', () => {
    expect(render({ profileHref: '/@riya', signedIn: true })).toContain('Bell');
    const signedOut = render({ profileHref: '/login?next=%2Fhome', signedIn: false });
    expect(signedOut).toContain('>Sign in</button>');
    expect(signedOut).not.toContain('Bell');
    expect(signedOut).toContain('href="/login?next=%2Fhome"');
  });

  it('on cached pages renders neither bell nor Sign in on the server: decided after mount', () => {
    const html = render({ profileHref: '/profile', signedIn: 'unknown' });
    expect(html).not.toContain('Bell');
    expect(html).not.toContain('Sign in');
    expect(html).toContain('href="/profile"');
  });

  it('every link counts as its tab for tab_click', () => {
    const links = desktopNavLinks('/home', '/profile');
    expect(links.map((link) => tabForHref(link.href, '/profile'))).toEqual(['home', 'explore', 'quests', 'profile']);
  });

  it('Create signed out opens the sign-in popup; signed in goes to /create', () => {
    const push = vi.fn();
    createClicked(false, push);
    expect(askToSignIn).toHaveBeenCalledWith({ intent: 'make_your_own', next: '/quests/new', source: 'other' });
    expect(push).not.toHaveBeenCalled();
    createClicked(true, push);
    expect(push).toHaveBeenCalledWith('/create');
    expect(askToSignIn).toHaveBeenCalledOnce();
  });
});

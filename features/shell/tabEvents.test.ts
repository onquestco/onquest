import { describe, expect, it } from 'vitest';
import { FROM_SCREEN_CODE } from '@/lib/analytics/codes';
import { expectNoProblems } from '@/lib/analytics/validate';
import { tabClickProperties, tabForHref } from './tabEvents';

describe('tab_click', () => {
  it('each tab with the screen it was tapped on', () => {
    const properties = tabClickProperties('explore', FROM_SCREEN_CODE.home);
    expect(properties).toEqual({ tab: 1, from_screen: 0 });
    expectNoProblems('tab_click', properties);
    expect(tabClickProperties('create', FROM_SCREEN_CODE.profile)).toEqual({ tab: 2, from_screen: 3 });
  });

  it('knows the bottom bar’s links, the profile tab signed in or out', () => {
    expect(tabForHref('/home', '/@riya')).toBe('home');
    expect(tabForHref('/explore', '/@riya')).toBe('explore');
    expect(tabForHref('/quests', '/@riya')).toBe('quests');
    expect(tabForHref('/@riya', '/@riya')).toBe('profile');
    expect(tabForHref('/login?next=%2Fhome', '/login?next=%2Fhome')).toBe('profile');
    expect(tabForHref('/@sam', '/@riya')).toBeUndefined();
  });

  it('the desktop nav’s /profile link counts as the profile tab', () => {
    expect(tabForHref('/profile', '/profile')).toBe('profile');
    expect(tabForHref('/explore', '/profile')).toBe('explore');
  });
});

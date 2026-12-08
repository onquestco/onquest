import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import {
  followListViewedProperties,
  profileSourceFor,
  profileTabClickProperties,
  profileViewedProperties,
} from './profileEvents';

const KEY = '00000000-0000-4000-8000-0000000000aa';
const ME = '00000000-0000-4000-8000-0000000000bb';

describe('profile_viewed', () => {
  it('who it is, flags and counts; the source when known', () => {
    const properties = profileViewedProperties({
      profileKey: KEY,
      isSelf: false,
      follows: true,
      source: 6,
      publicQuestCount: 5,
      blogCount: 2,
    });
    expect(properties).toEqual({
      profile_user_id: KEY,
      is_self_flg: false,
      source: 6,
      follows_flg: true,
      public_quest_count: 5,
      blog_count: 2,
    });
    expectNoProblems('profile_viewed', properties);
    const untagged = profileViewedProperties({
      profileKey: KEY,
      isSelf: true,
      follows: false,
      source: undefined,
      publicQuestCount: 0,
      blogCount: 0,
    });
    expect(untagged).not.toHaveProperty('source');
    expectNoProblems('profile_viewed', untagged);
  });

  it('a tagged link gives its code; an untagged landing is a shared link', () => {
    expect(profileSourceFor(4, false)).toBe(4);
    expect(profileSourceFor(null, true)).toBe(6);
    expect(profileSourceFor(null, false)).toBeUndefined();
    expect(profileSourceFor(12, true)).toBeUndefined();
    expect(profileSourceFor('email', true)).toBeUndefined();
  });
});

describe('profile_tab_click', () => {
  it('the profile’s switch has no filter', () => {
    const properties = profileTabClickProperties({ screen: 'profile', tab: 'blogs', itemCount: 3 });
    expect(properties).toEqual({ screen: 0, tab: 1, item_count: 3 });
    expectNoProblems('profile_tab_click', properties);
  });

  it('the Quests tab’s Show filter', () => {
    const properties = profileTabClickProperties({ screen: 'quests_tab', tab: 'quests', filter: 'drafts', itemCount: 2 });
    expect(properties).toEqual({ screen: 1, tab: 0, filter: 2, item_count: 2 });
    expectNoProblems('profile_tab_click', properties);
  });
});

describe('follow_list_viewed', () => {
  it('whose list, which one, and whether it’s your own', () => {
    expect(followListViewedProperties(KEY, 'following', KEY)).toEqual({
      profile_user_id: KEY,
      list: 1,
      is_self_flg: true,
    });
    const properties = followListViewedProperties(KEY, 'followers', ME);
    expect(properties).toEqual({ profile_user_id: KEY, list: 0, is_self_flg: false });
    expectNoProblems('follow_list_viewed', properties);
  });
});

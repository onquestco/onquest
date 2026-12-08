import { describe, expect, it } from 'vitest';
import { expectNoProblems, validateEvent } from '@/lib/analytics/validate';
import { userFollowedProperties } from './followEvents';

const TARGET = '00000000-0000-4000-8000-0000000000cc';

describe('user_followed', () => {
  it('a follow: target, source code, mutual flag and the count after it', () => {
    const properties = userFollowedProperties(TARGET, {
      following: true,
      source: 'explore',
      followsBack: true,
      followingAfter: 12,
    });
    expect(properties).toEqual({
      target_user_id: TARGET,
      unfollow_flg: false,
      source: 2,
      is_mutual_flg: true,
      following_count_after: 12,
    });
    expectNoProblems('user_followed', properties);
  });

  it('maps every source setFollow accepts', () => {
    const sources = { profile: 0, quest: 1, explore: 2, search: 3, followers_list: 4 } as const;
    for (const [source, code] of Object.entries(sources) as [keyof typeof sources, number][]) {
      const properties = userFollowedProperties(TARGET, {
        following: false,
        source,
        followsBack: false,
        followingAfter: 0,
      });
      expect(properties).toMatchObject({ unfollow_flg: true, source: code });
      expectNoProblems('user_followed', properties);
    }
  });

  it('is still sent when the follow-back and count couldn’t be read', () => {
    const properties = userFollowedProperties(TARGET, {
      following: true,
      source: 'profile',
      followsBack: undefined,
      followingAfter: undefined,
    });
    const { properties: sent, problems } = validateEvent('user_followed', properties);
    expect(sent).toEqual({ target_user_id: TARGET, unfollow_flg: false, source: 0 });
    expect(problems.sort()).toEqual(['following_count_after: missing', 'is_mutual_flg: missing']);
  });
});

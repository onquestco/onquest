import { FOLLOW_SOURCE_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';

// user_followed (analytics v2, docs/analytics/v2/events.csv): sent by setFollow after a follow or
// unfollow that changed something. Keys, a code, a flag and a count only. A fact that couldn't be
// read arrives as undefined and is left out: the event is still sent (spec §4.2).

export type FollowSource = keyof typeof FOLLOW_SOURCE_CODE;

export function userFollowedProperties(
  targetKey: string,
  facts: {
    following: boolean;
    source: FollowSource;
    /** The target already follows the person back. */
    followsBack: boolean | undefined;
    /** How many people the person follows after this change. */
    followingAfter: number | undefined;
  },
): EventProps<'user_followed'> {
  return {
    target_user_id: targetKey,
    unfollow_flg: !facts.following,
    source: FOLLOW_SOURCE_CODE[facts.source],
    is_mutual_flg: facts.followsBack,
    following_count_after: facts.followingAfter,
  } as EventProps<'user_followed'>;
}

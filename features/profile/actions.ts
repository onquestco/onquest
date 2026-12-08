'use server';

import { updateTag } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import { followsNow, followingCount } from '@/features/trip-page/contentFacts';
import { stateChanged } from '@/features/trip-page/contentEvents';
import { action } from '@/lib/action';
import { trackServer } from '@/lib/analytics/server';
import { profileTag } from '@/lib/cacheTags';
import { notifyFollowed } from '@/lib/email/notifyServer';
import { userFollowedProperties } from './followEvents';

// Following (spec C §3.3, §4.2). Set-state, like likes: repeated taps never add follows.

const FollowSchema = z.object({
  targetKey: z.uuid(),
  follow: z.boolean(),
  source: z.enum(['profile', 'quest', 'explore', 'search', 'followers_list']), // user_followed.source (C-12)
});

export const setFollow = action(FollowSchema, async ({ targetKey, follow, source }, { user, db }) => {
  if (targetKey === user.id) return { saved: false as const, error: 'self' as const };
  // Read first: set_follow answers the same whether or not the tap changed anything.
  const followingBefore = await followsNow(db, user.id, targetKey);
  const { data, error } = await db.rpc('set_follow', { p_target_key: targetKey, p_follow: follow });
  if (error?.code === 'OQ404') return { saved: false as const, error: 'not_found' as const };
  if (error?.code === 'OQ422') return { saved: false as const, error: 'self' as const };
  if (error) throw new Error('Could not save follow');
  const result = z
    .object({ following: z.boolean(), notified: z.boolean(), follower_count: z.number() })
    .parse(data);
  // Both profiles' counts change.
  updateTag(profileTag(user.id));
  updateTag(profileTag(targetKey));
  if (result.notified) after(() => notifyFollowed({ followeeKey: targetKey, followerKey: user.id }));
  if (stateChanged(followingBefore, result.following)) {
    after(async () => {
      const [followsBack, followingAfter] = await Promise.all([
        followsNow(db, targetKey, user.id),
        followingCount(db, user.id),
      ]);
      const properties = userFollowedProperties(targetKey, {
        following: result.following,
        source,
        followsBack,
        followingAfter,
      });
      await trackServer('user_followed', user.id, properties);
    });
  }
  return { saved: true as const, following: result.following, followerCount: result.follower_count };
});

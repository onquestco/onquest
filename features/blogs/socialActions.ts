'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { getMyProfile } from '@/features/account/getCurrentUser';
import { deletedCommentSavedAt, likedNow, ownerKeyOf } from '@/features/trip-page/contentFacts';
import { commentDeletedProperties, stateChanged } from '@/features/trip-page/contentEvents';
import { reactionError } from '@/features/trip-page/socialRows';
import { action } from '@/lib/action';
import { trackServer } from '@/lib/analytics/server';
import { notifyBlogOwner, sendDueLikeEmails } from '@/lib/email/notifyServer';
import { COMMENT_MAX, type Comment } from '@/lib/social/schema';
import { commentPostedProperties, likedProperties } from './blogEvents';
import { refreshBlogSocial } from './refreshBlog';

// Likes and comments on a blog (blogs spec §4.2), the same rules as on a Quest: each refreshes
// only the blog's social tag, so a like never rebuilds the page. Domain errors come back in
// `data`, never thrown. Email and analytics run after the response (after()).

/** Where a like was tapped (content_liked.source, as BLOG_LIKE_SOURCE_CODE). */
export type BlogLikeSource = 'blog_page' | 'feed' | 'after_sign_in';

const LikeSchema = z.object({
  blogKey: z.uuid(),
  liked: z.boolean(),
  source: z.enum(['blog_page', 'feed', 'after_sign_in']),
});

export const setBlogLike = action(LikeSchema, async ({ blogKey, liked, source }, { user, db }) => {
  // Read first: set_blog_like answers the same whether or not the tap changed anything.
  const likedBefore = await likedNow(db, 'blog', blogKey, user.id);
  const { data, error } = await db.rpc('set_blog_like', { p_blog_key: blogKey, p_liked: liked });
  if (reactionError(error) === 'not_visible') return { saved: false as const, error: 'not_visible' as const };
  if (error) throw new Error('Could not save like');
  const result = z.object({ liked: z.boolean(), notified: z.boolean(), like_count: z.number() }).parse(data);
  refreshBlogSocial(blogKey);
  // Only a person's first like ever on this blog notifies (the bell after a minute, if still liked).
  if (result.notified) after(() => notifyBlogOwner({ kind: 'like', blogKey, actorKey: user.id }));
  after(() => sendDueLikeEmails()); // like emails go out a minute late, if still liked (decision 0005)
  after(async () => {
    if (!stateChanged(likedBefore, result.liked)) return;
    const ownerKey = await ownerKeyOf('blog', blogKey);
    const properties = likedProperties(blogKey, result.liked, source, result.like_count, ownerKey);
    await trackServer('content_liked', user.id, properties);
  });
  return { saved: true as const, liked: result.liked, likeCount: result.like_count };
});

const CommentSchema = z.object({ blogKey: z.uuid(), body: z.string().trim().min(1).max(COMMENT_MAX) });

export const postBlogComment = action(CommentSchema, async ({ blogKey, body }, { user, db }) => {
  const { data, error } = await db.rpc('post_blog_comment', { p_blog_key: blogKey, p_body: body });
  const failure = reactionError(error);
  if (failure === 'comments_off' || failure === 'not_visible' || failure === 'too_fast') {
    return { posted: false as const, error: failure };
  }
  if (error) throw new Error('Could not post comment');
  const saved = z.object({ key: z.uuid(), saved_at: z.string() }).parse(data);
  const profile = await getMyProfile(user.id);
  refreshBlogSocial(blogKey);
  // The writer's own comments notify nobody: notifyBlogOwner checks.
  after(() => notifyBlogOwner({ kind: 'comment', blogKey, actorKey: user.id, commentBody: body }));
  after(async () => {
    const ownerKey = await ownerKeyOf('blog', blogKey);
    await trackServer('comment_posted', user.id, commentPostedProperties(blogKey, body, ownerKey, user.id));
  });
  const comment: Comment = {
    key: saved.key,
    body,
    savedAt: saved.saved_at,
    author: { key: user.id, handle: profile?.handle ?? '', name: profile?.name ?? profile?.handle ?? '' },
  };
  return { posted: true as const, comment };
});

/** The blog's writer removes a comment (abuse: one tap). */
export const deleteBlogComment = action(
  z.object({ commentKey: z.uuid() }),
  async ({ commentKey }, { user, db }) => {
    const { data, error } = await db.rpc('delete_blog_comment', { p_comment_key: commentKey });
    const failure = reactionError(error);
    if (failure === 'not_owner' || failure === 'not_found') return { deleted: false as const, error: failure };
    if (error) throw new Error('Could not delete comment');
    const blogKey = z.uuid().parse(data);
    refreshBlogSocial(blogKey);
    const deletedAt = new Date();
    after(async () => {
      const properties = commentDeletedProperties('blog', blogKey, {
        commentSavedAt: await deletedCommentSavedAt('blog', commentKey),
        now: deletedAt,
      });
      await trackServer('comment_deleted', user.id, properties);
    });
    return { deleted: true as const };
  },
);

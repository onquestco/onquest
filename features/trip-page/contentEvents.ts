import { COMMENT_DELETED_BY_CODE, CONTENT_TYPE_CODE, VISIBILITY_CODE } from '@/lib/analytics/codes';
import { daysSince, hoursSince } from '@/lib/analytics/elapsed';
import type { EventProps } from '@/lib/analytics/taxonomy';
import type { Visibility } from '@/lib/trip/schema';

// Properties of the social and ⋯-menu server events shared by Quests and blogs (analytics v2,
// docs/analytics/v2/events.csv): content_liked, comment_posted, comment_deleted,
// visibility_changed, comments_toggled, content_deleted. Never a comment's text, a title or a
// URL: only keys, counts, lengths, ages and codes. A fact that couldn't be read arrives as
// undefined and is left out: validation reports it by name and the event is still sent (§4.2).

export type ContentKind = 'quest' | 'blog';

/** content_liked: a like or unlike that changed something. */
export function contentLikedProperties(
  kind: ContentKind,
  contentKey: string,
  facts: { ownerKey: string | undefined; liked: boolean; source: number; likeCountAfter: number },
): EventProps<'content_liked'> {
  return {
    content_type: CONTENT_TYPE_CODE[kind],
    content_id: contentKey,
    owner_user_id: facts.ownerKey,
    unlike_flg: !facts.liked,
    source: facts.source,
    like_count_after: facts.likeCountAfter,
  } as EventProps<'content_liked'>;
}

/** comment_posted: the length in code points (as the 300 limit counts them), never the text. */
export function commentPostedProperties(
  kind: ContentKind,
  contentKey: string,
  facts: { ownerKey: string | undefined; commenterKey: string; body: string },
): EventProps<'comment_posted'> {
  return {
    content_type: CONTENT_TYPE_CODE[kind],
    content_id: contentKey,
    owner_user_id: facts.ownerKey,
    comment_length: [...facts.body].length,
    is_owner_flg: facts.ownerKey === undefined ? undefined : facts.ownerKey === facts.commenterKey,
  } as EventProps<'comment_posted'>;
}

/** comment_deleted: only the content's owner can delete a comment today (deleted_by 0). */
export function commentDeletedProperties(
  kind: ContentKind,
  contentKey: string,
  facts: { commentSavedAt: string | undefined; now: Date },
): EventProps<'comment_deleted'> {
  return {
    content_type: CONTENT_TYPE_CODE[kind],
    content_id: contentKey,
    deleted_by: COMMENT_DELETED_BY_CODE.owner,
    comment_age_hours: hoursSince(facts.commentSavedAt, facts.now),
  } as EventProps<'comment_deleted'>;
}

/** visibility_changed: sent only when the visibility really changed (stateChanged). */
export function visibilityChangedProperties(
  kind: ContentKind,
  contentKey: string,
  facts: { from: Visibility; to: Visibility; publishedAt: string | null; now: Date },
): EventProps<'visibility_changed'> {
  return {
    content_type: CONTENT_TYPE_CODE[kind],
    content_id: contentKey,
    from_visibility: VISIBILITY_CODE[facts.from],
    to_visibility: VISIBILITY_CODE[facts.to],
    days_since_publish: daysSince(facts.publishedAt, facts.now),
  } as EventProps<'visibility_changed'>;
}

/** comments_toggled, with the comments that exist at the time (hidden while comments are off). */
export function commentsToggledProperties(
  kind: ContentKind,
  contentKey: string,
  facts: { on: boolean; commentCount: number | undefined },
): EventProps<'comments_toggled'> {
  return {
    content_type: CONTENT_TYPE_CODE[kind],
    content_id: contentKey,
    comments_on_flg: facts.on,
    comment_count: facts.commentCount,
  } as EventProps<'comments_toggled'>;
}

export type DeletedFacts = {
  wasPublished: boolean;
  photoCount: number;
  likeCount: number | undefined;
  commentCount: number | undefined;
  /** When the record was first saved; undefined if it couldn't be read. */
  createdAt: string | undefined;
  now: Date;
};

/** content_deleted: a Quest, a blog or a draft of either. */
export function contentDeletedProperties(
  kind: ContentKind,
  contentKey: string,
  facts: DeletedFacts,
): EventProps<'content_deleted'> {
  return {
    content_type: CONTENT_TYPE_CODE[kind],
    content_id: contentKey,
    was_published_flg: facts.wasPublished,
    photo_count: facts.photoCount,
    like_count: facts.likeCount,
    comment_count: facts.commentCount,
    age_days: daysSince(facts.createdAt, facts.now),
  } as EventProps<'content_deleted'>;
}

/** A save that leaves the state as it was isn't counted ("Sent only on a state change"). */
export function stateChanged<Value>(before: Value | undefined, after: Value): boolean {
  // Unknown before (the read failed): count it, so a real change is never lost.
  return before === undefined || before !== after;
}

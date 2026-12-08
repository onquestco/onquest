import type { BlogCreateSource } from '@/features/shell/CreateChooser';
import {
  commentPostedProperties as contentCommentPostedProperties,
  commentsToggledProperties as contentCommentsToggledProperties,
  contentDeletedProperties,
  contentLikedProperties,
  visibilityChangedProperties as contentVisibilityChangedProperties,
} from '@/features/trip-page/contentEvents';
import {
  BLOG_EDITOR_ACTION_CODE,
  BLOG_FORMAT_CODE,
  BLOG_LIKE_SOURCE_CODE,
  BLOG_START_CLICK_LOC_CODE,
  FORMAT_VIA_CODE,
  UNAVAILABLE_REASON_CODE,
  VISIBILITY_CODE,
} from '@/lib/analytics/codes';
import { daysSince } from '@/lib/analytics/elapsed';
import type { EventProps } from '@/lib/analytics/taxonomy';
import type { BlogDocument } from '@/lib/blog/schema';
import type { Visibility } from '@/lib/trip/schema';

// Properties of the blog events (analytics v2, docs/analytics/v2/events.csv). Never the title,
// body, place or a URL: only sizes, counts, codes and keys. A fact that couldn't be read arrives
// as undefined and is left out, never guessed: the event is still sent (spec §4.2).

type CharsBucket = '0' | '1-500' | '501-2000' | '2001-5000' | '5001-10000';

/** How long the body is, in code points (as the limits count them), as a band. */
export function charsBucket(body: string): CharsBucket {
  const length = [...body].length;
  if (length === 0) return '0';
  if (length <= 500) return '1-500';
  if (length <= 2000) return '501-2000';
  if (length <= 5000) return '2001-5000';
  return '5001-10000';
}

/** blog_create_started: the composer opened on a new blog. */
/** Where "Write a blog" was: CreateChooser's sources, or an empty Blogs list (?source=blogs_empty). */
export type BlogStartSource = BlogCreateSource | 'blogs_empty';

/** /blogs/new's ?source=, from the URL: anything unknown is the Create menu. */
export function blogStartSource(raw: string | undefined): BlogStartSource {
  return raw === 'write_your_own' || raw === 'blogs_empty' ? raw : 'create';
}

export function createStartedProperties(blogKey: string, source: BlogStartSource) {
  return { blog_id: blogKey, click_loc: BLOG_START_CLICK_LOC_CODE[source] };
}

export type EditorAction = keyof typeof BLOG_EDITOR_ACTION_CODE;

/** The photos in the composer's blog: saved ones and ones still uploading. */
export function editorPhotoCount(state: { document: { photos: unknown[] }; pending: unknown[] }): number {
  return state.document.photos.length + state.pending.length;
}

/**
 * blog_editor_action, with the photos in the blog after it. `blocked` is a refused action (more
 * photos than the blog holds).
 */
export function editorActionProperties(
  blogKey: string,
  action: EditorAction,
  photoCount: number,
  blocked = false,
): EventProps<'blog_editor_action'> {
  return {
    blog_id: blogKey,
    action: BLOG_EDITOR_ACTION_CODE[action],
    photo_count: photoCount,
    blocked_flg: blocked,
  };
}

export type FormatCommandName = keyof typeof BLOG_FORMAT_CODE;

/** blog_format_click: a toolbar button or its keyboard shortcut. */
export function formatClickProperties(
  blogKey: string,
  format: FormatCommandName,
  via: keyof typeof FORMAT_VIA_CODE,
): EventProps<'blog_format_click'> {
  return { blog_id: blogKey, format: BLOG_FORMAT_CODE[format], via: FORMAT_VIA_CODE[via] };
}

/**
 * blog_unavailable. No blog_id: the cached page knows only the link, never the blog behind it
 * (as quest_unavailable).
 */
export function blogUnavailableProperties(
  reason: keyof typeof UNAVAILABLE_REASON_CODE,
  signedIn: boolean,
): EventProps<'blog_unavailable'> {
  return { reason: UNAVAILABLE_REASON_CODE[reason], signed_in_flg: signedIn };
}

/** blog_draft_saved */
export function draftSavedProperties(blogKey: string, document: BlogDocument) {
  return { blog_id: blogKey, chars_bucket: charsBucket(document.body), photo_count: document.photos.length };
}

/**
 * blog_published, on the first Post. minutes_since_start is left out when the draft has no start
 * (drafts saved before startedAt existed): the event is still sent (spec §8). isFirstBlog is
 * undefined when the writer's other blogs couldn't be read.
 */
export function publishedProperties(
  blogKey: string,
  document: BlogDocument,
  visibility: Visibility,
  now: Date,
  isFirstBlog: boolean | undefined,
): EventProps<'blog_published'> {
  const started = document.startedAt ? new Date(document.startedAt).getTime() : Number.NaN;
  const minutes = Number.isNaN(started)
    ? undefined
    : Math.round((Math.max(0, now.getTime() - started) / 60_000) * 10) / 10;
  return {
    blog_id: blogKey,
    visibility: VISIBILITY_CODE[visibility],
    photo_count: document.photos.length,
    chars_bucket: charsBucket(document.body),
    has_quest_flg: document.linkedQuestKey !== undefined,
    has_place_flg: document.place !== undefined,
    minutes_since_start: minutes,
    is_first_blog_flg: isFirstBlog,
  } as EventProps<'blog_published'>;
}

/** blog_updated: a later Post of a blog that is already up, with days since its first Post. */
export function updatedProperties(blogKey: string, firstPostedAt: string | null, now: Date) {
  return { blog_id: blogKey, days_since_post: daysSince(firstPostedAt, now) } as EventProps<'blog_updated'>;
}

/**
 * content_deleted for "Delete draft" on a blog that was never posted (blogs-editor spec §10). A
 * blog that was never posted can't have likes or comments.
 */
export function draftDeletedProperties(
  blogKey: string,
  document: BlogDocument,
  facts: { createdAt: string | undefined; now: Date },
) {
  return contentDeletedProperties('blog', blogKey, {
    wasPublished: false,
    photoCount: document.photos.length,
    likeCount: 0,
    commentCount: 0,
    createdAt: facts.createdAt,
    now: facts.now,
  });
}

/** content_deleted for a posted blog, with what it had when it was deleted. */
export function postedDeletedProperties(
  blogKey: string,
  facts: {
    photoCount: number;
    likeCount: number | undefined;
    commentCount: number | undefined;
    createdAt: string | undefined;
    now: Date;
  },
) {
  return contentDeletedProperties('blog', blogKey, { wasPublished: true, ...facts });
}

/** visibility_changed from the ⋯ menu (only when it really changed). */
export function visibilityChangedProperties(
  blogKey: string,
  facts: { from: Visibility; to: Visibility; publishedAt: string | null; now: Date },
) {
  return contentVisibilityChangedProperties('blog', blogKey, facts);
}

/** comments_toggled from the ⋯ menu. */
export function commentsToggledProperties(blogKey: string, on: boolean, commentCount: number | undefined) {
  return contentCommentsToggledProperties('blog', blogKey, { on, commentCount });
}

/** content_liked: a like or unlike, with the count set_blog_like returned. */
export function likedProperties(
  blogKey: string,
  liked: boolean,
  source: keyof typeof BLOG_LIKE_SOURCE_CODE,
  likeCountAfter: number,
  ownerKey: string | undefined,
) {
  return contentLikedProperties('blog', blogKey, {
    ownerKey,
    liked,
    source: BLOG_LIKE_SOURCE_CODE[source],
    likeCountAfter,
  });
}

/** comment_posted: the length in code points, never the text. */
export function commentPostedProperties(
  blogKey: string,
  body: string,
  ownerKey: string | undefined,
  commenterKey: string,
) {
  return contentCommentPostedProperties('blog', blogKey, { ownerKey, commenterKey, body });
}

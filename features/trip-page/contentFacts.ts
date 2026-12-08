import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminSupabase } from '@/lib/supabase/admin';
import type { ContentKind } from './contentEvents';

// Small reads for the social and ⋯-menu server events (analytics v2 §10). The person's own rows
// are read through their RLS client. Other people's rows (the owner of a Quest someone liked,
// comment and like counts, a deleted comment's age) can only be read with the service role: only
// keys, counts and times come back, and they go to analytics only. Every read answers undefined
// instead of throwing: analytics never fails an action.

const TABLES = {
  quest: {
    content: 'trips',
    archive: 'trips_archive',
    likes: 'likes',
    comments: 'comments',
    commentsArchive: 'comments_archive',
    contentColumn: 'trip_key',
  },
  blog: {
    content: 'blogs',
    archive: 'blogs_archive',
    likes: 'blog_likes',
    comments: 'blog_comments',
    commentsArchive: 'blog_comments_archive',
    contentColumn: 'blog_key',
  },
} as const;

async function quietly<Value>(read: () => Promise<Value | undefined>): Promise<Value | undefined> {
  try {
    return await read();
  } catch {
    return undefined;
  }
}

/** Whether this person likes it right now (their own like row, RLS). Read before set_like. */
export function likedNow(db: SupabaseClient, kind: ContentKind, contentKey: string, userKey: string) {
  const tables = TABLES[kind];
  return quietly(async () => {
    const { data, error } = await db
      .from(tables.likes)
      .select('key')
      .eq(tables.contentColumn, contentKey)
      .eq('user_key', userKey)
      .maybeSingle();
    return error ? undefined : data !== null;
  });
}

/** Whether `followerKey` follows `followeeKey` (RLS lets either of them see the row). */
export function followsNow(db: SupabaseClient, followerKey: string, followeeKey: string) {
  return quietly(async () => {
    const { data, error } = await db
      .from('follows')
      .select('key')
      .eq('follower_key', followerKey)
      .eq('followee_key', followeeKey)
      .maybeSingle();
    return error ? undefined : data !== null;
  });
}

/** How many people this person follows (their own follow rows, RLS). */
export function followingCount(db: SupabaseClient, userKey: string) {
  return quietly(async () => {
    const { count, error } = await db
      .from('follows')
      .select('key', { count: 'exact', head: true })
      .eq('follower_key', userKey);
    return error || count === null ? undefined : count;
  });
}

/**
 * When the record was first saved: its oldest archived row, else `liveSavedAt` (a record never
 * saved twice has no archive). Owner, RLS; read before a delete, which removes the archive too.
 */
export function createdAt(db: SupabaseClient, kind: ContentKind, contentKey: string, liveSavedAt?: string) {
  return quietly(async () => {
    const { data, error } = await db
      .from(TABLES[kind].archive)
      .select('saved_at')
      .eq('key', contentKey)
      .order('saved_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (error) return undefined;
    return (data as { saved_at: string } | null)?.saved_at ?? liveSavedAt;
  });
}

/** Whether the owner has another published Quest or blog than this one (owner, RLS). */
export function hasOtherPublished(db: SupabaseClient, kind: ContentKind, ownerKey: string, contentKey: string) {
  return quietly(async () => {
    const { count, error } = await db
      .from(TABLES[kind].content)
      .select('key', { count: 'exact', head: true })
      .eq('owner_key', ownerKey)
      .eq('status', 'published')
      .neq('key', contentKey);
    return error || count === null ? undefined : count > 0;
  });
}

/** The owner of someone's Quest or blog (service role). */
export function ownerKeyOf(kind: ContentKind, contentKey: string) {
  return quietly(async () => {
    const { data, error } = await createAdminSupabase()
      .from(TABLES[kind].content)
      .select('owner_key')
      .eq('key', contentKey)
      .maybeSingle();
    return error || !data ? undefined : (data as { owner_key: string }).owner_key;
  });
}

async function countRows(kind: ContentKind, table: 'likes' | 'comments', contentKey: string) {
  const tables = TABLES[kind];
  const { count, error } = await createAdminSupabase()
    .from(tables[table])
    .select('key', { count: 'exact', head: true })
    .eq(tables.contentColumn, contentKey);
  return error || count === null ? undefined : count;
}

/** Likes and comments on it right now, hidden ones included (service role). */
export function socialCounts(kind: ContentKind, contentKey: string) {
  return quietly(async () => {
    const [likes, comments] = await Promise.all([
      countRows(kind, 'likes', contentKey),
      countRows(kind, 'comments', contentKey),
    ]);
    return { likes, comments };
  });
}

/** Comments on it right now (service role). */
export function commentCount(kind: ContentKind, contentKey: string) {
  return quietly(() => countRows(kind, 'comments', contentKey));
}

/** When a comment that has just been deleted was posted (its archived row, service role). */
export function deletedCommentSavedAt(kind: ContentKind, commentKey: string) {
  return quietly(async () => {
    const { data, error } = await createAdminSupabase()
      .from(TABLES[kind].commentsArchive)
      .select('saved_at')
      .eq('key', commentKey)
      .order('archived_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    return error || !data ? undefined : (data as { saved_at: string }).saved_at;
  });
}

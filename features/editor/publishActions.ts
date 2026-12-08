'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { getMyProfile } from '@/features/account/getCurrentUser';
import { commentCount, createdAt, socialCounts } from '@/features/trip-page/contentFacts';
import {
  commentsToggledProperties,
  contentDeletedProperties,
  stateChanged,
  visibilityChangedProperties,
} from '@/features/trip-page/contentEvents';
import { action } from '@/lib/action';
import { trackServer } from '@/lib/analytics/server';
import { absoluteUrl } from '@/lib/site';
import { deletePhotoFiles, deleteQuestFiles, listPhotoIds, photoUploadedAt } from '@/lib/storage';
import { countWords } from '@/lib/trip/countWords';
import { VisibilitySchema } from '@/lib/trip/schema';
import { draftToTripData } from '@/lib/trip/toTripData';
import { getTemplate } from '@/templates/registry';
import { saveError } from './dbErrors';
import { photosToSweep } from './photoSweep';
import { publishedTemplateId, sendPublishEvent } from './publishEvents';
import { firstPublishSlug } from './publishSlug';
import { loadOwnTrip, loadPublishedDocument } from './questRows';
import { refreshQuestPages, refreshQuestSocial } from './refreshTrip';

// Publishing and the ⋯ menu (spec A §4.2). Every change to the public row passes the saved_at it
// was based on; a stale tab gets `conflict` ("This Quest changed on another device").

// For quest_creation_complete and quest_updated (analytics v2 §4.3). Optional, so old bundles
// still publish; anything malformed is dropped rather than failing the publish.
const PublishAnalyticsSchema = z
  .object({
    clickLoc: z.number().int().min(0).max(10).optional(),
    editCount: z.number().int().min(0).optional(),
    changeTypes: z
      .array(z.number().int().min(0).max(11))
      .refine((codes) => new Set(codes).size === codes.length)
      .optional(),
  })
  .optional()
  .catch(undefined);

const PublishSchema = z.object({
  key: z.uuid(),
  basedOnDraft: z.string().min(1),
  basedOnTrip: z.string().min(1),
  visibility: VisibilitySchema,
  title: z.string().trim().min(1).max(60),
  analytics: PublishAnalyticsSchema,
});

export const publishQuest = action(PublishSchema, async (input, { user, db }) => {
  // The template before this publish is only readable now: publish_trip replaces it.
  const [own, profile, previousTemplateId] = await Promise.all([
    loadOwnTrip(db, input.key),
    getMyProfile(user.id),
    publishedTemplateId(db, input.key),
  ]);
  if (!own || !profile) return { published: false as const, error: 'not_found' as const };
  const { trip, draft } = own;
  const photoFolder = `${user.id}/${input.key}`;

  // Counted from the page as viewers will see it, so it can't drift from the page's robots tag.
  const preview = draftToTripData(
    {
      key: input.key,
      photoFolder,
      visibility: input.visibility,
      savedAt: draft.saved_at_text,
      document: { ...draft.document, title: input.title },
    },
    { handle: profile.handle, name: profile.name, avatar_url: null },
    trip.seed,
    getTemplate(draft.document.templateId).defaults,
  );
  const { data, error } = await db.rpc('publish_trip', {
    p_key: input.key,
    p_based_on_draft: input.basedOnDraft,
    p_based_on_trip: input.basedOnTrip,
    p_visibility: input.visibility,
    p_title: input.title,
    p_slug: firstPublishSlug(input.title, input.visibility),
    p_word_count: countWords(preview),
  });
  const failure = saveError(error);
  if (
    failure === 'conflict' ||
    failure === 'not_found' ||
    failure === 'too_few_photos' ||
    failure === 'too_many_photos'
  ) {
    return { published: false as const, error: failure };
  }
  if (error) throw new Error('Could not publish Quest');

  const result = z.object({ saved_at: z.string(), slug: z.string(), first_publish: z.boolean() }).parse(data);
  refreshQuestPages({
    ownerKey: user.id,
    tripKey: input.key,
    handles: [profile.handle],
    slugs: [result.slug],
  });

  // Sent only now that the publish is saved; the extra reads happen after the response.
  const publishedAt = new Date();
  after(() =>
    sendPublishEvent(db, {
      user,
      questKey: input.key,
      firstPublish: result.first_publish,
      document: draft.document,
      title: input.title,
      visibility: input.visibility,
      analytics: input.analytics,
      previousTemplateId,
      firstPublishedAt: trip.published_at,
      now: publishedAt,
    }),
  );

  // Removed photos keep their files until now, for Undo; sweep them once the response is sent.
  const keep = [...draft.document.photos.map((photo) => photo.id)];
  after(async () => {
    try {
      const stored = await Promise.all(
        (await listPhotoIds(db, photoFolder))
          .filter((photoId) => !keep.includes(photoId))
          .map(async (photoId) => ({ photoId, createdAt: await photoUploadedAt(db, photoFolder, photoId) })),
      );
      await deletePhotoFiles(db, photoFolder, photosToSweep(stored, keep, new Date()));
    } catch (sweepError) {
      // The Quest is published either way; leftover files are swept on the next publish.
      console.error('Photo sweep failed:', sweepError instanceof Error ? sweepError.name : 'unknown');
    }
  });

  const path = `/@${profile.handle}/${result.slug}`;
  return {
    published: true as const,
    savedAt: result.saved_at,
    path,
    url: absoluteUrl(path),
    firstPublish: result.first_publish,
  };
});

const VisibilityChangeSchema = z.object({
  key: z.uuid(),
  basedOn: z.string().min(1),
  visibility: VisibilitySchema,
});

/** Changing who can see a Quest never changes its link (M28). */
export const setQuestVisibility = action(
  VisibilityChangeSchema,
  async ({ key, basedOn, visibility }, { user, db }) => {
    const [own, profile] = await Promise.all([loadOwnTrip(db, key), getMyProfile(user.id)]);
    if (!own || !profile) return { saved: false as const, error: 'not_found' as const };
    const { data, error } = await db.rpc('set_trip_visibility', {
      p_key: key,
      p_based_on: basedOn,
      p_visibility: visibility,
    });
    const failure = saveError(error);
    if (failure === 'conflict' || failure === 'not_found') return { saved: false as const, error: failure };
    if (error) throw new Error('Could not change visibility');
    refreshQuestPages({ ownerKey: user.id, tripKey: key, handles: [profile.handle], slugs: [own.trip.slug] });
    // Counted after publishing only, and not when the current option is tapped again.
    if (own.trip.status === 'published' && stateChanged(own.trip.visibility, visibility)) {
      const properties = visibilityChangedProperties('quest', key, {
        from: own.trip.visibility,
        to: visibility,
        publishedAt: own.trip.published_at,
        now: new Date(),
      });
      after(() => trackServer('visibility_changed', user.id, properties));
    }
    return { saved: true as const, savedAt: data as string };
  },
);

const CommentsChangeSchema = z.object({ key: z.uuid(), basedOn: z.string().min(1), on: z.boolean() });

/** Comments off hides every comment and blocks new ones (M14). */
export const setQuestComments = action(CommentsChangeSchema, async ({ key, basedOn, on }, { user, db }) => {
  // Read for analytics only: a failed read mustn't fail the save (undefined = unknown, still counted).
  const own = await loadOwnTrip(db, key).catch(() => undefined);
  if (own === null) return { saved: false as const, error: 'not_found' as const };
  const { data, error } = await db.rpc('set_trip_comments', { p_key: key, p_based_on: basedOn, p_on: on });
  const failure = saveError(error);
  if (failure === 'conflict' || failure === 'not_found') return { saved: false as const, error: failure };
  if (error) throw new Error('Could not change comments');
  refreshQuestSocial(key);
  if (stateChanged(own?.trip.comments_on, on)) {
    after(async () => {
      const count = await commentCount('quest', key);
      const properties = commentsToggledProperties('quest', key, { on, commentCount: count });
      await trackServer('comments_toggled', user.id, properties);
    });
  }
  return { saved: true as const, savedAt: data as string };
});

/**
 * Files first, then rows: if the rows fail, the Quest still exists and can be deleted again,
 * and no rows are left pointing at deleted files.
 */
export const deleteQuest = action(z.object({ key: z.uuid() }), async ({ key }, { user, db }) => {
  const own = await loadOwnTrip(db, key);
  if (!own) return { deleted: false as const, error: 'not_found' as const };
  // Read before the delete: its likes, comments, archive and published row go with it.
  const wasPublished = own.trip.status === 'published';
  const [counts, created, published] = await Promise.all([
    socialCounts('quest', key),
    createdAt(db, 'quest', key, own.trip.saved_at_text),
    wasPublished ? loadPublishedDocument(db, key).catch(() => null) : null,
  ]);
  await deleteQuestFiles(db, `${user.id}/${key}`);
  const { data, error } = await db.rpc('delete_trip', { p_key: key });
  if (saveError(error) === 'not_found') return { deleted: false as const, error: 'not_found' as const };
  if (error) throw new Error('Could not delete Quest');
  const removed = z.object({ handles: z.array(z.string()), slug: z.string() }).parse(data);
  refreshQuestPages({ ownerKey: user.id, tripKey: key, handles: removed.handles, slugs: [removed.slug] });
  const properties = contentDeletedProperties('quest', key, {
    wasPublished,
    // What viewers saw for a published Quest, else the draft.
    photoCount: (published ?? own.draft.document).photos.length,
    likeCount: counts?.likes,
    commentCount: counts?.comments,
    createdAt: created,
    now: new Date(),
  });
  after(() => trackServer('content_deleted', user.id, properties));
  return { deleted: true as const };
});

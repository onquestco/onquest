import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { QuestDocumentSchema } from '@/lib/trip/schema';
import { deleteQuest, setQuestComments, setQuestVisibility } from './publishActions';

// The Quest ⋯-menu events (visibility_changed, comments_toggled, content_deleted) go out only after
// the write succeeded, and only when it changed something (analytics v2 §10), with a fake
// database. The builders' values are in features/trip-page/contentEvents.test.ts.

const KEY = '00000000-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-08T12:00:00Z');

// vi.mock factories are hoisted above everything else, so what they use is hoisted too.
const { USER, mocks } = vi.hoisted(() => ({
  USER: '00000000-0000-4000-8000-0000000000aa',
  mocks: {
    calls: [] as string[],
    rpc: vi.fn(),
    loadOwnTrip: vi.fn(),
    loadPublishedDocument: vi.fn(),
    trackServer: vi.fn(),
    socialCounts: vi.fn(),
    commentCount: vi.fn(),
    createdAt: vi.fn(),
    deleteQuestFiles: vi.fn(),
    /** Work handed to after(), so a test can wait for it as the response would. */
    afterWork: [] as unknown[],
  },
}));

vi.mock('next/server', () => ({ after: (work: () => unknown) => void mocks.afterWork.push(work()) }));
vi.mock('next/font/google', () => import('@/templates/shared/nextFontStub'));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: USER } } }) },
    rpc: mocks.rpc,
  }),
}));
vi.mock('@/features/account/getCurrentUser', () => ({
  getMyProfile: async () => ({ handle: 'riya', name: 'Riya' }),
}));
vi.mock('./questRows', () => ({
  loadOwnTrip: mocks.loadOwnTrip,
  loadPublishedDocument: mocks.loadPublishedDocument,
}));
vi.mock('./refreshTrip', () => ({ refreshQuestPages: vi.fn(), refreshQuestSocial: vi.fn() }));
vi.mock('./publishEvents', () => ({ publishedTemplateId: vi.fn(), sendPublishEvent: vi.fn() }));
vi.mock('@/lib/storage', () => ({
  listPhotoIds: async () => [],
  photoUploadedAt: vi.fn(),
  deletePhotoFiles: vi.fn(),
  deleteQuestFiles: mocks.deleteQuestFiles,
}));
vi.mock('@/lib/analytics/server', () => ({ trackServer: mocks.trackServer }));
vi.mock('@/features/trip-page/contentFacts', () => ({
  socialCounts: mocks.socialCounts,
  commentCount: mocks.commentCount,
  createdAt: mocks.createdAt,
}));

const photo = (n: number) => ({ id: `00000000-0000-4000-8000-00000000010${n}`, width: 1600, height: 1200 });

function ownTrip(published: boolean) {
  return {
    trip: {
      key: KEY,
      status: published ? 'published' : 'draft',
      visibility: 'public',
      slug: published ? 'goa' : '',
      published_at: published ? '2026-11-28T09:00:00Z' : null,
      comments_on: true,
      saved_at_text: '2026-11-30 09:00:00+00',
    },
    draft: {
      document: QuestDocumentSchema.parse({
        templateId: 'coastal',
        content: { favourites: [], days: [] },
        photos: [photo(1), photo(2), photo(3), photo(4)],
        places: [],
      }),
    },
  };
}

/** The action's result once everything it handed to after() has finished. */
async function settled<T>(result: Promise<T>): Promise<T> {
  const value = await result;
  await Promise.all(mocks.afterWork);
  return value;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  mocks.calls.length = 0;
  mocks.afterWork.length = 0;
  mocks.loadOwnTrip.mockResolvedValue(ownTrip(true));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('setQuestVisibility → visibility_changed', () => {
  it('is sent when the visibility changed, with both codes and days since publishing', async () => {
    mocks.rpc.mockResolvedValue({ data: 'saved', error: null });
    await settled(setQuestVisibility({ key: KEY, basedOn: 'trip-saved', visibility: 'private' }));
    expect(mocks.trackServer).toHaveBeenCalledWith('visibility_changed', USER, {
      content_type: 0,
      content_id: KEY,
      from_visibility: 0,
      to_visibility: 2,
      days_since_publish: 10,
    });
  });

  it('is not sent when the same option is tapped again', async () => {
    mocks.rpc.mockResolvedValue({ data: 'saved', error: null });
    await settled(setQuestVisibility({ key: KEY, basedOn: 'trip-saved', visibility: 'public' }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('is not sent for a draft, or when the save conflicts', async () => {
    mocks.loadOwnTrip.mockResolvedValue(ownTrip(false));
    mocks.rpc.mockResolvedValue({ data: 'saved', error: null });
    await settled(setQuestVisibility({ key: KEY, basedOn: 'trip-saved', visibility: 'private' }));

    mocks.loadOwnTrip.mockResolvedValue(ownTrip(true));
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'OQ409', message: 'conflict' } });
    const result = await settled(setQuestVisibility({ key: KEY, basedOn: 'old', visibility: 'private' }));
    expect(result).toEqual({ ok: true, data: { saved: false, error: 'conflict' } });
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });
});

describe('setQuestComments → comments_toggled', () => {
  it('is sent when the switch changed, with the comments there are', async () => {
    mocks.rpc.mockResolvedValue({ data: 'saved', error: null });
    mocks.commentCount.mockResolvedValue(6);
    await settled(setQuestComments({ key: KEY, basedOn: 'trip-saved', on: false }));
    expect(mocks.commentCount).toHaveBeenCalledWith('quest', KEY);
    expect(mocks.trackServer).toHaveBeenCalledWith('comments_toggled', USER, {
      content_type: 0,
      content_id: KEY,
      comments_on_flg: false,
      comment_count: 6,
    });
  });

  it('is not sent when the switch was already there', async () => {
    mocks.rpc.mockResolvedValue({ data: 'saved', error: null });
    await settled(setQuestComments({ key: KEY, basedOn: 'trip-saved', on: true }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('still saves, and counts the change, when the earlier read fails', async () => {
    mocks.loadOwnTrip.mockRejectedValue(new Error('Could not load Quest'));
    mocks.rpc.mockResolvedValue({ data: 'saved', error: null });
    mocks.commentCount.mockResolvedValue(2);
    const result = await settled(setQuestComments({ key: KEY, basedOn: 'trip-saved', on: true }));
    expect(result).toEqual({ ok: true, data: { saved: true, savedAt: 'saved' } });
    expect(mocks.trackServer).toHaveBeenCalledWith('comments_toggled', USER, {
      content_type: 0,
      content_id: KEY,
      comments_on_flg: true,
      comment_count: 2,
    });
  });

  it('answers not_found for a Quest that isn’t yours, without a save', async () => {
    mocks.loadOwnTrip.mockResolvedValue(null);
    const result = await settled(setQuestComments({ key: KEY, basedOn: 'trip-saved', on: false }));
    expect(result).toEqual({ ok: true, data: { saved: false, error: 'not_found' } });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

describe('deleteQuest → content_deleted', () => {
  beforeEach(() => {
    mocks.socialCounts.mockImplementation(async () => {
      mocks.calls.push('counts');
      return { likes: 14, comments: 3 };
    });
    mocks.createdAt.mockImplementation(async () => {
      mocks.calls.push('created_at');
      return '2026-11-08T12:00:00+00:00';
    });
    mocks.deleteQuestFiles.mockImplementation(async () => void mocks.calls.push('files'));
    mocks.rpc.mockImplementation(async (name: string) => {
      mocks.calls.push(name);
      return { data: { handles: ['riya'], slug: 'goa' }, error: null };
    });
  });

  it('reads what the Quest had before deleting it, and sends it once deleted', async () => {
    // Viewers saw two photos; the draft has four.
    mocks.loadPublishedDocument.mockResolvedValue({ photos: [photo(1), photo(2)] });
    await settled(deleteQuest({ key: KEY }));
    expect(mocks.calls.slice(-2)).toEqual(['files', 'delete_trip']);
    expect(mocks.calls.slice(0, 2).sort()).toEqual(['counts', 'created_at']);
    expect(mocks.trackServer).toHaveBeenCalledWith('content_deleted', USER, {
      content_type: 0,
      content_id: KEY,
      was_published_flg: true,
      photo_count: 2,
      like_count: 14,
      comment_count: 3,
      age_days: 30,
    });
  });

  it('a draft: was_published_flg false and the draft’s photos', async () => {
    mocks.loadOwnTrip.mockResolvedValue(ownTrip(false));
    await settled(deleteQuest({ key: KEY }));
    expect(mocks.loadPublishedDocument).not.toHaveBeenCalled();
    expect(mocks.trackServer).toHaveBeenCalledWith(
      'content_deleted',
      USER,
      expect.objectContaining({ was_published_flg: false, photo_count: 4 }),
    );
  });

  it('is not sent when the delete fails', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'OQ404', message: 'not found' } });
    const result = await settled(deleteQuest({ key: KEY }));
    expect(result).toEqual({ ok: true, data: { deleted: false, error: 'not_found' } });
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });
});

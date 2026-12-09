import { beforeEach, describe, expect, it, vi } from 'vitest';
import { setFollow } from '@/features/profile/actions';
import { deleteComment, postComment, setLike } from './actions';

// The social server events go out only after the write succeeded, and likes and follows only when
// the tap changed something (analytics v2 §10), with a fake database. The builders' values are in
// contentEvents.test.ts and followEvents.test.ts.

const QUEST = '00000000-0000-4000-8000-0000000000c1';
const COMMENT = '00000000-0000-4000-8000-0000000000e1';

// vi.mock factories are hoisted above everything else, so what they use is hoisted too.
const { USER, OWNER, mocks } = vi.hoisted(() => ({
  USER: '00000000-0000-4000-8000-0000000000bb',
  OWNER: '00000000-0000-4000-8000-0000000000aa',
  mocks: {
    rpc: vi.fn(),
    trackServer: vi.fn(),
    notifyQuestOwner: vi.fn(),
    sendDueLikeEmails: vi.fn(),
    notifyFollowed: vi.fn(),
    likedNow: vi.fn(),
    followsNow: vi.fn(),
    followingCount: vi.fn(),
    ownerKeyOf: vi.fn(),
    deletedCommentSavedAt: vi.fn(),
    /** Work handed to after(), so a test can wait for it as the response would. */
    afterWork: [] as unknown[],
  },
}));

vi.mock('next/server', () => ({ after: (work: () => unknown) => void mocks.afterWork.push(work()) }));
vi.mock('next/cache', () => ({ updateTag: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: USER } } }) },
    rpc: mocks.rpc,
  }),
}));
vi.mock('@/features/account/getCurrentUser', () => ({
  getMyProfile: async () => ({ handle: 'sam', name: 'Sam' }),
}));
vi.mock('@/lib/analytics/server', () => ({ trackServer: mocks.trackServer }));
vi.mock('@/lib/email/notifyServer', () => ({
  notifyQuestOwner: mocks.notifyQuestOwner,
  notifyFollowed: mocks.notifyFollowed,
  sendDueLikeEmails: mocks.sendDueLikeEmails,
}));
vi.mock('./contentFacts', () => ({
  likedNow: mocks.likedNow,
  followsNow: mocks.followsNow,
  followingCount: mocks.followingCount,
  ownerKeyOf: mocks.ownerKeyOf,
  deletedCommentSavedAt: mocks.deletedCommentSavedAt,
}));

/** The action's result once everything it handed to after() has finished. */
async function settled<T>(result: Promise<T>): Promise<T> {
  const value = await result;
  await Promise.all(mocks.afterWork);
  return value;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.afterWork.length = 0;
  mocks.ownerKeyOf.mockResolvedValue(OWNER);
});

describe('setLike', () => {
  const answer = (liked: boolean, notified: boolean) => ({
    data: { liked, notified, like_count: liked ? 3 : 2 },
    error: null,
  });

  it('sends content_liked for a new like, with the source code and the owner', async () => {
    mocks.likedNow.mockResolvedValue(false);
    mocks.rpc.mockResolvedValue(answer(true, true));
    await settled(setLike({ tripKey: QUEST, liked: true, source: 'fullscreen' }));
    expect(mocks.notifyQuestOwner).toHaveBeenCalledWith({ kind: 'like', tripKey: QUEST, actorKey: USER });
    expect(mocks.trackServer).toHaveBeenCalledWith('content_liked', USER, {
      content_type: 0,
      content_id: QUEST,
      owner_user_id: OWNER,
      unlike_flg: false,
      source: 1,
      like_count_after: 3,
    });
  });

  it('sends an unlike too', async () => {
    mocks.likedNow.mockResolvedValue(true);
    mocks.rpc.mockResolvedValue(answer(false, false));
    await settled(setLike({ tripKey: QUEST, liked: false, source: 'feed' }));
    expect(mocks.trackServer).toHaveBeenCalledWith(
      'content_liked',
      USER,
      expect.objectContaining({ unlike_flg: true, source: 2 }),
    );
  });

  it('sends nothing when the tap changed nothing (already liked)', async () => {
    mocks.likedNow.mockResolvedValue(true);
    mocks.rpc.mockResolvedValue(answer(true, false));
    await settled(setLike({ tripKey: QUEST, liked: true, source: 'quest_page' }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('sends nothing when the like wasn’t saved', async () => {
    mocks.likedNow.mockResolvedValue(false);
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'OQ404', message: 'not visible' } });
    const result = await settled(setLike({ tripKey: QUEST, liked: true, source: 'quest_page' }));
    expect(result).toEqual({ ok: true, data: { saved: false, error: 'not_visible' } });
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });
});

describe('postComment', () => {
  it('sends comment_posted with the length only', async () => {
    mocks.rpc.mockResolvedValue({ data: { key: COMMENT, saved_at: '2026-12-08 10:00:00+00' }, error: null });
    await settled(postComment({ tripKey: QUEST, body: '  Lovely light  ' }));
    expect(mocks.trackServer).toHaveBeenCalledWith('comment_posted', USER, {
      content_type: 0,
      content_id: QUEST,
      owner_user_id: OWNER,
      comment_length: 12,
      is_owner_flg: false,
    });
    expect(JSON.stringify(mocks.trackServer.mock.calls)).not.toContain('Lovely');
  });

  it('sends nothing when comments are off', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'OQ403', message: 'comments off' } });
    await settled(postComment({ tripKey: QUEST, body: 'Hi' }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });
});

describe('deleteComment', () => {
  it('sends comment_deleted with the comment’s age', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-08T12:00:00Z'), toFake: ['Date'] });
    mocks.rpc.mockResolvedValue({ data: QUEST, error: null });
    mocks.deletedCommentSavedAt.mockResolvedValue('2026-12-08T07:00:00+00:00');
    await settled(deleteComment({ commentKey: COMMENT }));
    vi.useRealTimers();
    expect(mocks.deletedCommentSavedAt).toHaveBeenCalledWith('quest', COMMENT);
    expect(mocks.trackServer).toHaveBeenCalledWith('comment_deleted', USER, {
      content_type: 0,
      content_id: QUEST,
      deleted_by: 0,
      comment_age_hours: 5,
    });
  });

  it('sends nothing for someone else’s Quest', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: 'OQ403', message: 'not owner' } });
    await settled(deleteComment({ commentKey: COMMENT }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });
});

describe('setFollow', () => {
  const answer = (following: boolean) => ({
    data: { following, notified: following, follower_count: 4 },
    error: null,
  });

  it('sends user_followed for a new follow, mutual, with the count after it', async () => {
    mocks.followsNow.mockImplementation(async (_db: unknown, follower: string) => follower === OWNER);
    mocks.followingCount.mockResolvedValue(9);
    mocks.rpc.mockResolvedValue(answer(true));
    await settled(setFollow({ targetKey: OWNER, follow: true, source: 'search' }));
    expect(mocks.trackServer).toHaveBeenCalledWith('user_followed', USER, {
      target_user_id: OWNER,
      unfollow_flg: false,
      source: 3,
      is_mutual_flg: true,
      following_count_after: 9,
    });
  });

  it('sends nothing when the tap changed nothing (already following)', async () => {
    mocks.followsNow.mockResolvedValue(true);
    mocks.rpc.mockResolvedValue(answer(true));
    await settled(setFollow({ targetKey: OWNER, follow: true, source: 'profile' }));
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('sends nothing for yourself', async () => {
    await settled(setFollow({ targetKey: USER, follow: true, source: 'profile' }));
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });
});

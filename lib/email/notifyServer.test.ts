import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyBlogOwner, notifyFollowed, notifyQuestOwner } from './notifyServer';

// notification_sent (analytics v2): one for the bell item, one more only when its email went out.
// The person notified is the event's user_id. Supabase, Resend and PostHog are stand-ins.

const QUEST = '00000000-0000-4000-8000-0000000000c1';
const BLOG = '00000000-0000-4000-8000-0000000000d1';

// vi.mock factories are hoisted above everything else, so what they use is hoisted too.
const { OWNER, ACTOR, mocks } = vi.hoisted(() => ({
  OWNER: '00000000-0000-4000-8000-0000000000aa',
  ACTOR: '00000000-0000-4000-8000-0000000000bb',
  mocks: { trackServer: vi.fn(), notifyByEmail: vi.fn(), ownerKey: '' },
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/analytics/server', () => ({ trackServer: mocks.trackServer }));
vi.mock('./notify', () => ({ notifyByEmail: mocks.notifyByEmail }));
vi.mock('./resend', () => ({ sendWithResend: vi.fn() }));
vi.mock('../supabase/admin', () => ({
  createAdminSupabase: () => {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: { owner_key: mocks.ownerKey }, error: null }),
    };
    return { from: () => query };
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.ownerKey = OWNER;
  mocks.notifyByEmail.mockResolvedValue('sent');
});

const sentOn = () =>
  mocks.trackServer.mock.calls.map(([event, userKey, properties]) => ({ event, userKey, properties }));

describe('notification_sent', () => {
  it('a Quest like: bell, then email, both on the owner', async () => {
    await notifyQuestOwner({ kind: 'like', tripKey: QUEST, actorKey: ACTOR });
    const about = { kind: 0, actor_user_id: ACTOR, content_type: 0, content_id: QUEST };
    expect(sentOn()).toEqual([
      { event: 'notification_sent', userKey: OWNER, properties: { ...about, channel: 0 } },
      { event: 'notification_sent', userKey: OWNER, properties: { ...about, channel: 1 } },
    ]);
  });

  it('a blog comment whose email is switched off: the bell only, never the text', async () => {
    mocks.notifyByEmail.mockResolvedValue('switched_off');
    await notifyBlogOwner({ kind: 'comment', blogKey: BLOG, actorKey: ACTOR, commentBody: 'Lovely' });
    expect(sentOn()).toEqual([
      {
        event: 'notification_sent',
        userKey: OWNER,
        properties: { kind: 1, channel: 0, actor_user_id: ACTOR, content_type: 1, content_id: BLOG },
      },
    ]);
    expect(JSON.stringify(sentOn())).not.toContain('Lovely');
  });

  it('a follow: about the follower’s profile', async () => {
    mocks.notifyByEmail.mockResolvedValue('over_budget');
    await notifyFollowed({ followeeKey: OWNER, followerKey: ACTOR });
    expect(sentOn()).toEqual([
      {
        event: 'notification_sent',
        userKey: OWNER,
        properties: { kind: 2, channel: 0, actor_user_id: ACTOR, content_type: 2, content_id: ACTOR },
      },
    ]);
  });

  it('nothing for the owner’s own comment (no bell item)', async () => {
    mocks.ownerKey = ACTOR;
    await notifyQuestOwner({ kind: 'comment', tripKey: QUEST, actorKey: ACTOR, commentBody: 'Thanks' });
    expect(mocks.trackServer).not.toHaveBeenCalled();
    expect(mocks.notifyByEmail).not.toHaveBeenCalled();
  });
});

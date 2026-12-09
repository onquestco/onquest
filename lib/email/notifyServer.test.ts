import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyBlogOwner, notifyFollowed, notifyQuestOwner, sendDueLikeEmails } from './notifyServer';

// notification_sent (analytics v2): one for the bell item, one more only when its email went out.
// The person notified is the event's user_id. Supabase, Resend and PostHog are stand-ins.

const QUEST = '00000000-0000-4000-8000-0000000000c1';
const BLOG = '00000000-0000-4000-8000-0000000000d1';

// vi.mock factories are hoisted above everything else, so what they use is hoisted too.
const { OWNER, ACTOR, mocks } = vi.hoisted(() => ({
  OWNER: '00000000-0000-4000-8000-0000000000aa',
  ACTOR: '00000000-0000-4000-8000-0000000000bb',
  mocks: { trackServer: vi.fn(), notifyByEmail: vi.fn(), rpc: vi.fn(), ownerKey: '' },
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
    return { from: () => query, rpc: mocks.rpc };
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
  it('a Quest like: the bell only; its email waits for sendDueLikeEmails', async () => {
    await notifyQuestOwner({ kind: 'like', tripKey: QUEST, actorKey: ACTOR });
    const about = { kind: 0, actor_user_id: ACTOR, content_type: 0, content_id: QUEST };
    expect(sentOn()).toEqual([
      { event: 'notification_sent', userKey: OWNER, properties: { ...about, channel: 0 } },
    ]);
    expect(mocks.notifyByEmail).not.toHaveBeenCalled();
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

describe('sendDueLikeEmails (likes a minute old and still liked, migration 18)', () => {
  const NOTIFICATION = '00000000-0000-4000-8000-0000000000e1';

  it('emails each claimed like, naming the liker, and sends notification_sent for the email', async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        { key: NOTIFICATION, recipient_key: OWNER, actor_key: ACTOR, trip_key: QUEST },
        { key: '00000000-0000-4000-8000-0000000000e2', recipient_key: OWNER, actor_key: ACTOR, blog_key: BLOG },
      ],
      error: null,
    });
    expect(await sendDueLikeEmails()).toEqual({ claimed: 2, sent: 2 });
    expect(mocks.rpc).toHaveBeenCalledWith('claim_due_like_emails', { p_budget: 70, p_limit: 20 });
    expect(mocks.notifyByEmail.mock.calls.map(([event]) => event)).toEqual([
      { kind: 'like', recipientKey: OWNER, actorKey: ACTOR, tripKey: QUEST, blogKey: undefined },
      { kind: 'like', recipientKey: OWNER, actorKey: ACTOR, tripKey: undefined, blogKey: BLOG },
    ]);
    const about = { kind: 0, channel: 1, actor_user_id: ACTOR };
    expect(sentOn()).toEqual([
      { event: 'notification_sent', userKey: OWNER, properties: { ...about, content_type: 0, content_id: QUEST } },
      { event: 'notification_sent', userKey: OWNER, properties: { ...about, content_type: 1, content_id: BLOG } },
    ]);
  });

  it('sends nothing when nothing is due (a like unliked within the minute is never claimed)', async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    expect(await sendDueLikeEmails()).toEqual({ claimed: 0, sent: 0 });
    expect(mocks.notifyByEmail).not.toHaveBeenCalled();
    expect(mocks.trackServer).not.toHaveBeenCalled();
  });

  it('never throws when the claim fails', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: 'down' } });
    expect(await sendDueLikeEmails()).toEqual({ claimed: 0, sent: 0 });
    expect(mocks.notifyByEmail).not.toHaveBeenCalled();
  });
});

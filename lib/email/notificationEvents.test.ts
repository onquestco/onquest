import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '../analytics/validate';
import { notificationSentProperties } from './notificationEvents';

const ACTOR = '00000000-0000-4000-8000-0000000000bb';
const QUEST = '00000000-0000-4000-8000-0000000000c1';
const BLOG = '00000000-0000-4000-8000-0000000000d1';

describe('notification_sent', () => {
  it('a like on a Quest, on the bell', () => {
    const about = { kind: 'like', content: 'quest', contentKey: QUEST } as const;
    const properties = notificationSentProperties(about, ACTOR, 'bell');
    expect(properties).toEqual({ kind: 0, channel: 0, actor_user_id: ACTOR, content_type: 0, content_id: QUEST });
    expectNoProblems('notification_sent', properties);
  });

  it('a comment on a blog, by email', () => {
    const properties = notificationSentProperties(
      { kind: 'comment', content: 'blog', contentKey: BLOG },
      ACTOR,
      'email',
    );
    expect(properties).toEqual({ kind: 1, channel: 1, actor_user_id: ACTOR, content_type: 1, content_id: BLOG });
    expectNoProblems('notification_sent', properties);
  });

  it('a follow is about the follower’s profile: content_id is their key', () => {
    const properties = notificationSentProperties({ kind: 'follow' }, ACTOR, 'bell');
    expect(properties).toEqual({ kind: 2, channel: 0, actor_user_id: ACTOR, content_type: 2, content_id: ACTOR });
    expectNoProblems('notification_sent', properties);
  });
});

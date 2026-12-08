import { describe, expect, it } from 'vitest';
import { expectNoProblems, validateEvent } from '@/lib/analytics/validate';
import type { NotificationItem } from '@/lib/social/schema';
import { bellOpenedProperties, itemOpenedProperties } from './notificationClickEvents';

const NOW = new Date('2026-12-08T12:00:00Z');
const base = { key: '00000000-0000-4000-8000-000000000001', savedAt: '2026-12-08T09:30:00Z', unread: true };
const quest = { key: '00000000-0000-4000-8000-000000000002', title: 'Goa', path: '/@riya/goa' };
const actor = { handle: 'sam', name: 'Sam' };

describe('notification_click', () => {
  it('an item: kind, bell channel, what it is about, unread on the page and its age', () => {
    const like: NotificationItem = { ...base, kind: 'like', quest };
    const properties = itemOpenedProperties(like, 4, NOW);
    expect(properties).toEqual({ action: 1, kind: 0, channel: 0, content_type: 0, unread_count: 4, age_hours: 2 });
    expectNoProblems('notification_click', properties);
  });

  it('a comment on a blog, and a follow (about the follower’s profile)', () => {
    const comment: NotificationItem = { ...base, kind: 'comment', actor, blog: quest, commentExcerpt: 'Nice' };
    const follow: NotificationItem = { ...base, kind: 'follow', actor };
    expect(itemOpenedProperties(comment, 0, NOW)).toMatchObject({ kind: 1, content_type: 1 });
    expect(itemOpenedProperties(follow, 0, NOW)).toMatchObject({ kind: 2, content_type: 2 });
    expectNoProblems('notification_click', itemOpenedProperties(comment, 0, NOW));
    expectNoProblems('notification_click', itemOpenedProperties(follow, 0, NOW));
  });

  it('never sends the comment excerpt, a name or a title', () => {
    const comment: NotificationItem = { ...base, kind: 'comment', actor, quest, commentExcerpt: 'Nice' };
    const sent = JSON.stringify(itemOpenedProperties(comment, 1, NOW));
    for (const text of ['Nice', 'Sam', 'sam', 'Goa', '/@riya']) expect(sent).not.toContain(text);
  });

  it('the bell: unread count; kind, content and age don’t apply and are left out (still sent)', () => {
    const { properties, problems } = validateEvent('notification_click', bellOpenedProperties(3));
    expect(properties).toEqual({ action: 0, channel: 0, unread_count: 3 });
    expect(problems).toEqual(['content_type: missing', 'age_hours: missing']);
  });
});

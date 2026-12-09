import { describe, expect, it } from 'vitest';
import type { NotificationItem } from '@/lib/social/schema';
import { notificationHref, notificationText, timeAgo } from './notificationText';

const quest = { key: '00000000-0000-4000-8000-0000000000aa', title: 'Goa trip', path: '/@riya/goa-trip' };
const base = {
  key: '00000000-0000-4000-a000-000000000001',
  savedAt: '2026-11-10T06:00:00.000Z',
  unread: true,
};

describe('notificationText', () => {
  const alok = { handle: 'alok18', name: 'Alok Kumar' };

  it('names the newest liker by @handle only, and counts the others (decision 0005)', () => {
    expect(notificationText({ ...base, kind: 'like', likeCount: 1, actor: alok, quest })).toBe(
      '@alok18 liked Goa trip',
    );
    expect(notificationText({ ...base, kind: 'like', actor: alok, quest })).toBe('@alok18 liked Goa trip');
    expect(notificationText({ ...base, kind: 'like', likeCount: 2, actor: alok, quest })).toBe(
      '@alok18 and 1 other liked Goa trip',
    );
    expect(notificationText({ ...base, kind: 'like', likeCount: 3, actor: alok, quest })).toBe(
      '@alok18 and 2 others liked Goa trip',
    );
  });
  it('says "Someone" for an old-shape like with no actor (liker gone or unknown)', () => {
    expect(notificationText({ ...base, kind: 'like', likeCount: 1, quest })).toBe('Someone liked Goa trip');
    expect(notificationText({ ...base, kind: 'like', likeCount: 3, quest })).toBe('3 people liked Goa trip');
  });
  it('quotes the comment, or says only that there was one once it is deleted', () => {
    const actor = { handle: 'meera', name: 'Meera' };
    expect(notificationText({ ...base, kind: 'comment', actor, quest, commentExcerpt: 'So cool' })).toBe(
      '@meera commented on Goa trip: "So cool"',
    );
    expect(notificationText({ ...base, kind: 'comment', actor, quest })).toBe(
      '@meera commented on your Quest',
    );
    expect(notificationText({ ...base, kind: 'comment', quest, commentExcerpt: 'So cool' })).toBe(
      'Someone commented on Goa trip: "So cool"',
    );
  });
  it('names the new follower by @handle, or "Someone"', () => {
    expect(notificationText({ ...base, kind: 'follow', actor: { handle: 'kabir', name: 'Kabir' } })).toBe(
      '@kabir started following you',
    );
    expect(notificationText({ ...base, kind: 'follow' })).toBe('Someone started following you');
  });
});

describe('notificationHref', () => {
  it('opens comments at the comments, likes at the Quest, follows at the profile', () => {
    const comment: NotificationItem = { ...base, kind: 'comment', quest };
    expect(notificationHref(comment)).toBe('/@riya/goa-trip#comments');
    expect(notificationHref({ ...base, kind: 'like', quest })).toBe('/@riya/goa-trip');
    expect(notificationHref({ ...base, kind: 'follow', actor: { handle: 'kabir', name: 'Kabir' } })).toBe(
      '/@kabir',
    );
  });
});

describe('blog notifications (blogs spec §3.6)', () => {
  const blog = { key: '00000000-0000-4000-8000-0000000000bb', title: 'Goa on 15k', path: '/@riya/blog/goa-on-15k' };
  const actor = { handle: 'meera', name: 'Meera' };

  it("say the blog's title, and 'your blog' when there's nothing else to say", () => {
    expect(notificationText({ ...base, kind: 'like', likeCount: 1, blog })).toBe('Someone liked Goa on 15k');
    expect(notificationText({ ...base, kind: 'like', likeCount: 2, blog })).toBe('2 people liked Goa on 15k');
    expect(notificationText({ ...base, kind: 'like', likeCount: 2, actor, blog })).toBe(
      '@meera and 1 other liked Goa on 15k',
    );
    expect(notificationText({ ...base, kind: 'comment', actor, blog, commentExcerpt: 'So cool' })).toBe(
      '@meera commented on Goa on 15k: "So cool"',
    );
    expect(notificationText({ ...base, kind: 'comment', actor, blog })).toBe('@meera commented on your blog');
  });

  it('open the blog, at its comments for a comment', () => {
    expect(notificationHref({ ...base, kind: 'like', blog })).toBe('/@riya/blog/goa-on-15k');
    expect(notificationHref({ ...base, kind: 'comment', actor, blog })).toBe('/@riya/blog/goa-on-15k#comments');
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-11-10T06:00:00.000Z');
  it('counts up in minutes, hours and days, then shows the date', () => {
    expect(timeAgo('2026-11-10T05:59:40.000Z', now)).toBe('Just now');
    expect(timeAgo('2026-11-10T05:56:00.000Z', now)).toBe('4m');
    expect(timeAgo('2026-11-10T03:00:00.000Z', now)).toBe('3h');
    expect(timeAgo('2026-11-08T06:00:00.000Z', now)).toBe('2d');
    expect(timeAgo('2026-10-20T06:00:00.000Z', now)).toBe('20 Oct');
  });
});

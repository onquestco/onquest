import { describe, expect, it } from 'vitest';
import { expectNoProblems, validateEvent } from '@/lib/analytics/validate';
import {
  commentDeletedProperties,
  commentPostedProperties,
  commentsToggledProperties,
  contentDeletedProperties,
  contentLikedProperties,
  stateChanged,
  visibilityChangedProperties,
} from './contentEvents';

// The Quest halves of the social and ⋯-menu events (the blog halves are in blogEvents.test.ts).
// Each builder fills every required property, so nothing is stripped or reported when it's sent.

const QUEST = '00000000-0000-4000-8000-0000000000c1';
const OWNER = '00000000-0000-4000-8000-0000000000aa';
const READER = '00000000-0000-4000-8000-0000000000bb';
const NOW = new Date('2026-12-08T12:00:00Z');

describe('content_liked', () => {
  it('a Quest like: owner, source code and the count after it', () => {
    const properties = contentLikedProperties('quest', QUEST, {
      ownerKey: OWNER,
      liked: true,
      source: 1,
      likeCountAfter: 7,
    });
    expect(properties).toEqual({
      content_type: 0,
      content_id: QUEST,
      owner_user_id: OWNER,
      unlike_flg: false,
      source: 1,
      like_count_after: 7,
    });
    expectNoProblems('content_liked', properties);
  });

  it('an unlike whose owner couldn’t be read is still sent, without owner_user_id', () => {
    const properties = contentLikedProperties('quest', QUEST, {
      ownerKey: undefined,
      liked: false,
      source: 0,
      likeCountAfter: 0,
    });
    const { properties: sent, problems } = validateEvent('content_liked', properties);
    expect(sent).toMatchObject({ unlike_flg: true, like_count_after: 0 });
    expect(sent).not.toHaveProperty('owner_user_id');
    expect(problems).toEqual(['owner_user_id: missing']);
  });
});

describe('comment_posted', () => {
  it('the length in code points, never the text, and whether the owner wrote it', () => {
    const reader = commentPostedProperties('quest', QUEST, {
      ownerKey: OWNER,
      commenterKey: READER,
      body: '😀 Wow',
    });
    expect(reader).toEqual({
      content_type: 0,
      content_id: QUEST,
      owner_user_id: OWNER,
      comment_length: 5,
      is_owner_flg: false,
    });
    expect(JSON.stringify(reader)).not.toContain('Wow');
    expectNoProblems('comment_posted', reader);

    const owner = commentPostedProperties('quest', QUEST, { ownerKey: OWNER, commenterKey: OWNER, body: 'x' });
    expect(owner.is_owner_flg).toBe(true);
    expectNoProblems('comment_posted', owner);
  });

  it('leaves is_owner_flg out when the owner is unknown, rather than guessing', () => {
    const properties = commentPostedProperties('quest', QUEST, {
      ownerKey: undefined,
      commenterKey: READER,
      body: 'Hi',
    });
    expect(properties.is_owner_flg).toBeUndefined();
  });
});

describe('comment_deleted', () => {
  it('the owner deleted it (0), with its age in whole hours', () => {
    const properties = commentDeletedProperties('quest', QUEST, {
      commentSavedAt: '2026-12-07T09:30:00+00:00',
      now: NOW,
    });
    expect(properties).toEqual({ content_type: 0, content_id: QUEST, deleted_by: 0, comment_age_hours: 26 });
    expectNoProblems('comment_deleted', properties);
  });

  it('a blog comment whose post time couldn’t be read is still sent, without its age', () => {
    const properties = commentDeletedProperties('blog', QUEST, { commentSavedAt: undefined, now: NOW });
    const { properties: sent, problems } = validateEvent('comment_deleted', properties);
    expect(sent).toEqual({ content_type: 1, content_id: QUEST, deleted_by: 0 });
    expect(problems).toEqual(['comment_age_hours: missing']);
  });
});

describe('visibility_changed', () => {
  it('both visibilities as codes, and whole days since the first publish', () => {
    const properties = visibilityChangedProperties('quest', QUEST, {
      from: 'unlisted',
      to: 'public',
      publishedAt: '2026-11-28T18:00:00+00:00',
      now: NOW,
    });
    expect(properties).toEqual({
      content_type: 0,
      content_id: QUEST,
      from_visibility: 1,
      to_visibility: 0,
      days_since_publish: 9,
    });
    expectNoProblems('visibility_changed', properties);
  });
});

describe('comments_toggled', () => {
  it('the switch as a flag, with the comments there are', () => {
    for (const on of [true, false]) {
      const properties = commentsToggledProperties('quest', QUEST, { on, commentCount: 3 });
      expect(properties).toEqual({
        content_type: 0,
        content_id: QUEST,
        comments_on_flg: on,
        comment_count: 3,
      });
      expectNoProblems('comments_toggled', properties);
    }
  });
});

describe('content_deleted', () => {
  it('a published Quest, with what it had and its age', () => {
    const properties = contentDeletedProperties('quest', QUEST, {
      wasPublished: true,
      photoCount: 12,
      likeCount: 30,
      commentCount: 6,
      createdAt: '2026-10-09T12:00:00+00:00',
      now: NOW,
    });
    expect(properties).toEqual({
      content_type: 0,
      content_id: QUEST,
      was_published_flg: true,
      photo_count: 12,
      like_count: 30,
      comment_count: 6,
      age_days: 60,
    });
    expectNoProblems('content_deleted', properties);
  });

  it('a draft', () => {
    const properties = contentDeletedProperties('quest', QUEST, {
      wasPublished: false,
      photoCount: 3,
      likeCount: 0,
      commentCount: 0,
      createdAt: NOW.toISOString(),
      now: NOW,
    });
    expect(properties).toMatchObject({ was_published_flg: false, photo_count: 3, age_days: 0 });
    expectNoProblems('content_deleted', properties);
  });
});

describe('stateChanged', () => {
  it('counts a real change, and an unknown "before" rather than lose one', () => {
    expect(stateChanged(false, true)).toBe(true);
    expect(stateChanged<string>('public', 'private')).toBe(true);
    expect(stateChanged(true, true)).toBe(false);
    expect(stateChanged<string>('unlisted', 'unlisted')).toBe(false);
    expect(stateChanged(undefined, true)).toBe(true);
  });
});

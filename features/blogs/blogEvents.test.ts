import { describe, expect, it } from 'vitest';
import { expectNoProblems, validateEvent } from '@/lib/analytics/validate';
import { BlogDocumentSchema } from '@/lib/blog/schema';
import {
  charsBucket,
  commentPostedProperties,
  commentsToggledProperties,
  createStartedProperties,
  draftDeletedProperties,
  draftSavedProperties,
  editorActionProperties,
  editorPhotoCount,
  blogStartSource,
  blogUnavailableProperties,
  formatClickProperties,
  likedProperties,
  postedDeletedProperties,
  publishedProperties,
  updatedProperties,
  visibilityChangedProperties,
} from './blogEvents';

// Each builder fills every required property of its v2 event (analytics v2 §4.2), so nothing is
// stripped or reported when it's sent.

const KEY = '00000000-0000-4000-8000-0000000000c1';
const photo = { id: '00000000-0000-4000-8000-0000000000b1', width: 1600, height: 1200 };
const NOW = new Date('2026-11-24T10:30:00Z');
const OWNER = '00000000-0000-4000-8000-0000000000aa';
const READER = '00000000-0000-4000-8000-0000000000bb';

describe('charsBucket', () => {
  it('bands the length in code points', () => {
    expect(charsBucket('')).toBe('0');
    expect(charsBucket('x'.repeat(500))).toBe('1-500');
    expect(charsBucket('😀'.repeat(500))).toBe('1-500'); // 1,000 UTF-16 units, 500 characters
    expect(charsBucket('x'.repeat(501))).toBe('501-2000');
    expect(charsBucket('x'.repeat(5000))).toBe('2001-5000');
    expect(charsBucket('x'.repeat(10_000))).toBe('5001-10000');
  });
});

describe('blog_create_started', () => {
  it('sends where the composer was opened from as click_loc', () => {
    expect(createStartedProperties(KEY, 'create')).toEqual({ blog_id: KEY, click_loc: 0 });
    expect(createStartedProperties(KEY, 'write_your_own')).toEqual({ blog_id: KEY, click_loc: 1 });
    expectNoProblems('blog_create_started', createStartedProperties(KEY, 'write_your_own'));
    // "Write a blog" in an empty Blogs list (AN-13).
    expect(createStartedProperties(KEY, 'blogs_empty')).toEqual({ blog_id: KEY, click_loc: 2 });
    expectNoProblems('blog_create_started', createStartedProperties(KEY, 'blogs_empty'));
  });

  it('reads ?source= from the URL; anything unknown is the Create menu', () => {
    expect(blogStartSource('write_your_own')).toBe('write_your_own');
    expect(blogStartSource('blogs_empty')).toBe('blogs_empty');
    expect(blogStartSource('create')).toBe('create');
    expect(blogStartSource(undefined)).toBe('create');
    expect(blogStartSource('<script>')).toBe('create');
  });
});

describe('blog_editor_action', () => {
  it('every action, with the photos after it (was blog_quest_linked, blog_previewed)', () => {
    expect(editorActionProperties(KEY, 'link_quest', 2)).toEqual({
      blog_id: KEY,
      action: 3,
      photo_count: 2,
      blocked_flg: false,
    });
    const codes = {
      add_photos: 0,
      remove_photo: 1,
      add_place: 2,
      link_quest: 3,
      create_quest: 4,
      preview: 5,
      close: 6,
      remove_quest: 7,
      reorder_photos: 8,
      remove_place: 9,
    } as const;
    for (const [action, code] of Object.entries(codes) as [keyof typeof codes, number][]) {
      const properties = editorActionProperties(KEY, action, 4);
      expect(properties.action).toBe(code);
      expectNoProblems('blog_editor_action', properties);
    }
  });

  it('an 11th photo is refused: blocked, and the blog still holds 10', () => {
    const properties = editorActionProperties(KEY, 'add_photos', 10, true);
    expect(properties).toMatchObject({ action: 0, photo_count: 10, blocked_flg: true });
    expectNoProblems('blog_editor_action', properties);
  });

  it('counts saved photos and ones still uploading', () => {
    expect(editorPhotoCount({ document: { photos: [1, 2] }, pending: [3] })).toBe(3);
  });
});

describe('blog_draft_saved', () => {
  it('carries the band and the photo count', () => {
    const properties = draftSavedProperties(KEY, BlogDocumentSchema.parse({ body: 'Hello', photos: [photo] }));
    expect(properties).toEqual({ blog_id: KEY, chars_bucket: '1-500', photo_count: 1 });
    expectNoProblems('blog_draft_saved', properties);
  });
});

describe('blog_published', () => {
  it('says what was posted, and how long it took from the first keystroke', () => {
    const document = BlogDocumentSchema.parse({
      title: 'Goa',
      body: 'x'.repeat(600),
      photos: [photo],
      place: { name: 'Goa' },
      linkedQuestKey: '00000000-0000-4000-8000-0000000000a1',
      startedAt: '2026-11-24T10:00:00Z',
    });
    const properties = publishedProperties(KEY, document, 'unlisted', NOW, true);
    expect(properties).toEqual({
      blog_id: KEY,
      visibility: 1,
      photo_count: 1,
      chars_bucket: '501-2000',
      has_quest_flg: true,
      has_place_flg: true,
      minutes_since_start: 30,
      is_first_blog_flg: true,
    });
    expectNoProblems('blog_published', properties);
    expect(publishedProperties(KEY, document, 'public', NOW, false).is_first_blog_flg).toBe(false);
  });

  it('is still sent when the writer’s other blogs couldn’t be read, without is_first_blog_flg', () => {
    const properties = publishedProperties(KEY, BlogDocumentSchema.parse({ body: 'Hi' }), 'public', NOW, undefined);
    const { properties: sent, problems } = validateEvent('blog_published', properties);
    expect(sent).not.toHaveProperty('is_first_blog_flg');
    expect(problems).toEqual([expect.stringContaining('is_first_blog_flg')]);
  });

  it('an old draft with no startedAt is still sent, without minutes_since_start (spec §8)', () => {
    // A draft stored before startedAt existed: the shape the database still holds.
    const oldDraft = BlogDocumentSchema.parse({ title: 'Goa', body: 'Hi', photos: [] });
    expect(oldDraft.startedAt).toBeUndefined();
    const properties = publishedProperties(KEY, oldDraft, 'public', NOW, true);
    expect(properties).toMatchObject({ visibility: 0, has_quest_flg: false, has_place_flg: false });
    expect(properties.minutes_since_start).toBeUndefined();
    expectNoProblems('blog_published', properties);
    expect(validateEvent('blog_published', properties).properties).not.toHaveProperty('minutes_since_start');
  });
});

describe('blog_updated', () => {
  it('says how many whole days ago the blog was first posted', () => {
    const properties = updatedProperties(KEY, '2026-11-20T11:00:00+00:00', NOW);
    expect(properties).toEqual({ blog_id: KEY, days_since_post: 3 });
    expectNoProblems('blog_updated', properties);
    expect(updatedProperties(KEY, '2026-11-24T10:00:00+00:00', NOW).days_since_post).toBe(0);
  });
});

describe('content_deleted', () => {
  const facts = { createdAt: '2026-11-14T09:00:00+00:00', now: NOW };

  it('a never-posted draft: no likes or comments can exist (was blog_deleted)', () => {
    const empty = draftDeletedProperties(KEY, BlogDocumentSchema.parse({}), facts);
    expect(empty).toEqual({
      content_type: 1,
      content_id: KEY,
      was_published_flg: false,
      photo_count: 0,
      like_count: 0,
      comment_count: 0,
      age_days: 10,
    });
    expectNoProblems('content_deleted', empty);

    const full = draftDeletedProperties(
      KEY,
      BlogDocumentSchema.parse({
        title: 'Goa',
        body: 'x'.repeat(10_000),
        photos: Array.from({ length: 10 }, (_, i) => ({ ...photo, id: `00000000-0000-4000-8000-00000000010${i}` })),
      }),
      facts,
    );
    expect(full.photo_count).toBe(10);
    expectNoProblems('content_deleted', full);
  });

  it('a posted blog, with what it had (was blog_managed {action: delete})', () => {
    const properties = postedDeletedProperties(KEY, { ...facts, photoCount: 3, likeCount: 12, commentCount: 4 });
    expect(properties).toEqual({
      content_type: 1,
      content_id: KEY,
      was_published_flg: true,
      photo_count: 3,
      like_count: 12,
      comment_count: 4,
      age_days: 10,
    });
    expectNoProblems('content_deleted', properties);
  });
});

describe('visibility_changed and comments_toggled (were blog_managed)', () => {
  it('send both visibilities as codes, and the days since the first Post', () => {
    const properties = visibilityChangedProperties(KEY, {
      from: 'public',
      to: 'private',
      publishedAt: '2026-11-01T10:00:00+00:00',
      now: NOW,
    });
    expect(properties).toEqual({
      content_type: 1,
      content_id: KEY,
      from_visibility: 0,
      to_visibility: 2,
      days_since_publish: 23,
    });
    expectNoProblems('visibility_changed', properties);
  });

  it('send the comments switch as a flag, with the comments there are', () => {
    for (const on of [true, false]) {
      expect(commentsToggledProperties(KEY, on, 5)).toEqual({
        content_type: 1,
        content_id: KEY,
        comments_on_flg: on,
        comment_count: 5,
      });
      expectNoProblems('comments_toggled', commentsToggledProperties(KEY, on, 5));
    }
  });
});

describe('content_liked (was blog_liked)', () => {
  it('sends the owner, the source code and the count after the change', () => {
    expect(likedProperties(KEY, true, 'blog_page', 4, OWNER)).toEqual({
      content_type: 1,
      content_id: KEY,
      owner_user_id: OWNER,
      unlike_flg: false,
      source: 0,
      like_count_after: 4,
    });
    expect(likedProperties(KEY, false, 'after_sign_in', 0, OWNER)).toMatchObject({ unlike_flg: true, source: 3 });
    expect(likedProperties(KEY, true, 'feed', 1, OWNER).source).toBe(2);
    for (const source of ['blog_page', 'feed', 'after_sign_in'] as const) {
      expectNoProblems('content_liked', likedProperties(KEY, true, source, 1, OWNER));
    }
  });
});

describe('comment_posted (was blog_comment_posted)', () => {
  it('sends the length in code points, never the text, and whether the writer commented', () => {
    const properties = commentPostedProperties(KEY, '😀 Lovely', OWNER, READER);
    expect(properties).toEqual({
      content_type: 1,
      content_id: KEY,
      owner_user_id: OWNER,
      comment_length: 8,
      is_owner_flg: false,
    });
    expect(JSON.stringify(properties)).not.toContain('Lovely');
    expectNoProblems('comment_posted', properties);
    expectNoProblems('comment_posted', commentPostedProperties(KEY, 'x'.repeat(300), OWNER, OWNER));
    expect(commentPostedProperties(KEY, 'Thanks!', OWNER, OWNER).is_owner_flg).toBe(true);
  });
});

describe('blog_format_click', () => {
  it('each toolbar command, from the toolbar or its shortcut', () => {
    expect(formatClickProperties(KEY, 'bold', 'shortcut')).toEqual({ blog_id: KEY, format: 0, via: 1 });
    const commands = [
      'bold',
      'italic',
      'strike',
      'code',
      'h1',
      'h2',
      'h3',
      'bullet',
      'numbered',
      'quote',
      'link',
      'spoiler',
      'undo',
      'redo',
    ] as const;
    commands.forEach((command, code) => {
      const properties = formatClickProperties(KEY, command, 'toolbar');
      expect(properties.format).toBe(code);
      expectNoProblems('blog_format_click', properties);
    });
  });
});

describe('blog_unavailable', () => {
  it('the reason and whether the reader looks signed in; no blog_id on a cached page', () => {
    expect(blogUnavailableProperties('private', true)).toEqual({ reason: 0, signed_in_flg: true });
    expect(blogUnavailableProperties('removed', false)).toEqual({ reason: 1, signed_in_flg: false });
    expectNoProblems('blog_unavailable', blogUnavailableProperties('removed', false));
  });
});

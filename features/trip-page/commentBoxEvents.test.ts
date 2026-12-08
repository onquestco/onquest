import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import { commentBoxOpenProperties } from './commentBoxEvents';

const KEY = '00000000-0000-4000-8000-000000000001';

describe('comment_box_open', () => {
  it('signed out on a Quest', () => {
    const properties = commentBoxOpenProperties({ subject: 'quest', contentKey: KEY, signedIn: false, isOwner: false });
    expect(properties).toEqual({ content_type: 0, content_id: KEY, signed_in_flg: false, is_owner_flg: false });
    expectNoProblems('comment_box_open', properties);
  });

  it('the writer on their own blog', () => {
    const properties = commentBoxOpenProperties({ subject: 'blog', contentKey: KEY, signedIn: true, isOwner: true });
    expect(properties).toEqual({ content_type: 1, content_id: KEY, signed_in_flg: true, is_owner_flg: true });
    expectNoProblems('comment_box_open', properties);
  });
});

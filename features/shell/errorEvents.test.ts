import { describe, expect, it } from 'vitest';
import { FROM_SCREEN_CODE } from '@/lib/analytics/codes';
import { expectNoProblems } from '@/lib/analytics/validate';
import { errorShownProperties } from './errorEvents';

const KEY = '00000000-0000-4000-8000-000000000001';

describe('error_shown', () => {
  it('sign-in failed: the code and the screen only', () => {
    const properties = errorShownProperties({ type: 'sign_in', fromScreen: FROM_SCREEN_CODE.sign_in });
    expect(properties).toEqual({ error_type: 0, action_taken: 0, from_screen: 13 });
    expectNoProblems('error_shown', properties);
  });

  it('a photo upload failed: the attempt, no key before Next', () => {
    const properties = errorShownProperties({ type: 'photo_upload', attempt: 2, fromScreen: FROM_SCREEN_CODE.create_flow });
    expect(properties).toEqual({ error_type: 1, action_taken: 0, attempt: 2, from_screen: 8 });
    expectNoProblems('error_shown', properties);
  });

  it('the ⋯ menu’s conflict loads the latest by itself', () => {
    const properties = errorShownProperties({
      type: 'conflict',
      action: 'load_latest',
      contentKey: KEY,
      fromScreen: FROM_SCREEN_CODE.quests_tab,
    });
    expect(properties).toEqual({ error_type: 5, action_taken: 3, content_id: KEY, from_screen: 2 });
    expectNoProblems('error_shown', properties);
  });

  it('codes every type the app shows', () => {
    const types = { sign_in: 0, photo_upload: 1, arranging: 2, publish_or_save: 3, offline: 4, conflict: 5 } as const;
    for (const [type, code] of Object.entries(types) as [keyof typeof types, number][]) {
      expect(errorShownProperties({ type, fromScreen: 9 }).error_type).toBe(code);
    }
  });
});

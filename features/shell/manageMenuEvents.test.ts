import { describe, expect, it } from 'vitest';
import { FROM_SCREEN_CODE } from '@/lib/analytics/codes';
import { expectNoProblems } from '@/lib/analytics/validate';
import { manageMenuOpenProperties, questMenuFromScreen } from './manageMenuEvents';

const KEY = '00000000-0000-4000-8000-000000000001';

describe('manage_menu_open', () => {
  it('a published Quest on the Quests tab', () => {
    const properties = manageMenuOpenProperties({
      contentType: 'quest',
      key: KEY,
      fromScreen: FROM_SCREEN_CODE.quests_tab,
      visibility: 'unlisted',
      isDraft: false,
    });
    expect(properties).toEqual({ content_type: 0, content_id: KEY, from_screen: 2, visibility: 1, is_draft_flg: false });
    expectNoProblems('manage_menu_open', properties);
  });

  it('a blog draft on the profile', () => {
    const properties = manageMenuOpenProperties({
      contentType: 'blog',
      key: KEY,
      fromScreen: FROM_SCREEN_CODE.profile,
      visibility: 'private',
      isDraft: true,
    });
    expect(properties).toEqual({ content_type: 1, content_id: KEY, from_screen: 3, visibility: 2, is_draft_flg: true });
    expectNoProblems('manage_menu_open', properties);
  });

  it('⋯ on the Quest page (?manage=<key>) counts as the Quest page', () => {
    const tab = FROM_SCREEN_CODE.quests_tab;
    expect(questMenuFromScreen(`?manage=${KEY}`, KEY, tab)).toBe(FROM_SCREEN_CODE.quest_page);
    expect(questMenuFromScreen('?manage=00000000-0000-4000-8000-000000000002', KEY, tab)).toBe(tab);
    expect(questMenuFromScreen('', KEY, FROM_SCREEN_CODE.home)).toBe(FROM_SCREEN_CODE.home);
  });
});

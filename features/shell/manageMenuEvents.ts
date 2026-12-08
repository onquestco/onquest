import { CONTENT_TYPE_CODE, FROM_SCREEN_CODE, VISIBILITY_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';
import type { Visibility } from '@/lib/trip/schema';

// manage_menu_open (analytics v2, docs/analytics/v2/events.csv): the ⋯ menu opens on your own
// Quest or blog. Key, codes and a flag only.

type FromScreen = (typeof FROM_SCREEN_CODE)[keyof typeof FROM_SCREEN_CODE];

export function manageMenuOpenProperties(menu: {
  contentType: 'quest' | 'blog';
  key: string;
  fromScreen: FromScreen;
  visibility: Visibility;
  isDraft: boolean;
}): EventProps<'manage_menu_open'> {
  return {
    content_type: CONTENT_TYPE_CODE[menu.contentType],
    content_id: menu.key,
    from_screen: menu.fromScreen,
    visibility: VISIBILITY_CODE[menu.visibility],
    is_draft_flg: menu.isDraft,
  };
}

/**
 * ⋯ on the Quest page opens the sheet on the Quests tab with ?manage=<key> (screen 19), so the
 * sheet counts that open as coming from the Quest page. `search` is location.search.
 */
export function questMenuFromScreen(search: string, questKey: string, current: FromScreen): FromScreen {
  return new URLSearchParams(search).get('manage') === questKey ? FROM_SCREEN_CODE.quest_page : current;
}

import {
  FOLLOW_LIST_CODE,
  PROFILE_SOURCE_CODE,
  PROFILE_TAB_CODE,
  PROFILE_TAB_SCREEN_CODE,
  QUEST_FILTER_CODE,
} from '@/lib/analytics/codes';
import type { Src } from '@/lib/analytics/src';
import type { EventProps } from '@/lib/analytics/taxonomy';

// Profile events (analytics v2, docs/analytics/v2/events.csv): profile_viewed, profile_tab_click
// and follow_list_viewed. Keys, codes, counts and flags; never a name, handle or bio.

/**
 * A tagged in-app link (?src=<code>) gives its code. An untagged profile the browser opened
 * directly came from a shared link; any other untagged one is left without a source.
 */
export function profileSourceFor(src: Src | null, landing: boolean): number | undefined {
  if (typeof src === 'number') {
    const known: number[] = Object.values(PROFILE_SOURCE_CODE);
    return known.includes(src) ? src : undefined;
  }
  return src === null && landing ? PROFILE_SOURCE_CODE.shared_link : undefined;
}

export function profileViewedProperties(view: {
  profileKey: string;
  isSelf: boolean;
  follows: boolean;
  source: number | undefined;
  publicQuestCount: number;
  blogCount: number;
}): EventProps<'profile_viewed'> {
  return {
    profile_user_id: view.profileKey,
    is_self_flg: view.isSelf,
    ...(view.source === undefined ? {} : { source: view.source }),
    follows_flg: view.follows,
    public_quest_count: view.publicQuestCount,
    blog_count: view.blogCount,
  } as EventProps<'profile_viewed'>;
}

export type ProfileTab = keyof typeof PROFILE_TAB_CODE;
export type QuestFilterName = keyof typeof QUEST_FILTER_CODE;

/** The Quests · Blogs switch (profile or Quests tab), or the Quests tab's Show filter. */
export function profileTabClickProperties(click: {
  screen: keyof typeof PROFILE_TAB_SCREEN_CODE;
  tab: ProfileTab;
  /** The Quests tab's Show filter only; never on the profile. */
  filter?: QuestFilterName;
  itemCount: number;
}): EventProps<'profile_tab_click'> {
  return {
    screen: PROFILE_TAB_SCREEN_CODE[click.screen],
    tab: PROFILE_TAB_CODE[click.tab],
    ...(click.filter === undefined ? {} : { filter: QUEST_FILTER_CODE[click.filter] }),
    item_count: click.itemCount,
  };
}

export function followListViewedProperties(
  profileKey: string,
  list: keyof typeof FOLLOW_LIST_CODE,
  viewerKey: string,
): EventProps<'follow_list_viewed'> {
  return { profile_user_id: profileKey, list: FOLLOW_LIST_CODE[list], is_self_flg: viewerKey === profileKey };
}

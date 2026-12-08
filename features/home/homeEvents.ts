import { WHATS_A_QUEST_SOURCE_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';
import type { FeedPage } from '@/lib/social/schema';
import type { QuestCard } from '@/lib/trip/cards';

// Home's events (analytics v2, docs/analytics/v2/events.csv): home_viewed, feed_load_more_click
// and whats_a_quest_click. Counts and flags only.

export type HomeFacts = {
  signedIn: boolean;
  yourQuests: QuestCard[];
  /** People the person follows; undefined when it couldn't be read (left out, still sent). */
  followingCount: number | undefined;
  /** The first feed page; null signed out or when it failed to load. */
  feed: FeedPage | null;
  suggestedCount: number;
};

export function homeViewedProperties(home: HomeFacts): EventProps<'home_viewed'> {
  const feedItems = home.feed?.items.length ?? 0;
  return {
    signed_in_flg: home.signedIn,
    own_quest_count: home.yourQuests.length,
    draft_count: home.yourQuests.filter((quest) => quest.status === 'draft').length,
    following_count: home.signedIn ? home.followingCount : 0,
    feed_item_count: feedItems,
    suggested_item_count: home.suggestedCount,
    // HomeFeed shows "Follow travellers…" only signed in, with the feed loaded and empty.
    feed_empty_flg: home.signedIn && home.feed !== null && feedItems === 0,
  } as EventProps<'home_viewed'>;
}

/** "Load more": the page it loads (the first page came with Home, so the first tap loads page 2). */
export function feedLoadMoreProperties(pagesShown: number): EventProps<'feed_load_more_click'> {
  return { page_no: pagesShown + 1 };
}

export type WhatsAQuestSource = keyof typeof WHATS_A_QUEST_SOURCE_CODE;

export function whatsAQuestProperties(source: WhatsAQuestSource): EventProps<'whats_a_quest_click'> {
  return { source: WHATS_A_QUEST_SOURCE_CODE[source] };
}

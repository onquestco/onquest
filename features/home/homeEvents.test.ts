import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import type { FeedPage } from '@/lib/social/schema';
import type { QuestCard } from '@/lib/trip/cards';
import { feedLoadMoreProperties, homeViewedProperties, whatsAQuestProperties } from './homeEvents';

const quest = (status: 'draft' | 'published') => ({ status }) as QuestCard;
const feed = (count: number) => ({ items: Array.from({ length: count }, () => ({})), nextOffset: null, now: '' }) as unknown as FeedPage;

describe('home_viewed', () => {
  it('signed in: your Quests and drafts, follows, feed and suggestions', () => {
    const properties = homeViewedProperties({
      signedIn: true,
      yourQuests: [quest('published'), quest('draft'), quest('draft')],
      followingCount: 7,
      feed: feed(4),
      suggestedCount: 6,
    });
    expect(properties).toEqual({
      signed_in_flg: true,
      own_quest_count: 3,
      draft_count: 2,
      following_count: 7,
      feed_item_count: 4,
      suggested_item_count: 6,
      feed_empty_flg: false,
    });
    expectNoProblems('home_viewed', properties);
  });

  it('an empty feed shows "Follow travellers…"; a feed that failed doesn’t', () => {
    const base = { signedIn: true, yourQuests: [], followingCount: 0, suggestedCount: 6 };
    expect(homeViewedProperties({ ...base, feed: feed(0) }).feed_empty_flg).toBe(true);
    expect(homeViewedProperties({ ...base, feed: null }).feed_empty_flg).toBe(false);
  });

  it('signed out: Popular on OnQuest only', () => {
    const properties = homeViewedProperties({
      signedIn: false,
      yourQuests: [],
      followingCount: undefined,
      feed: null,
      suggestedCount: 10,
    });
    expect(properties).toEqual({
      signed_in_flg: false,
      own_quest_count: 0,
      draft_count: 0,
      following_count: 0,
      feed_item_count: 0,
      suggested_item_count: 10,
      feed_empty_flg: false,
    });
    expectNoProblems('home_viewed', properties);
  });
});

describe('feed_load_more_click and whats_a_quest_click', () => {
  it('the first Load more loads page 2', () => {
    expect(feedLoadMoreProperties(1)).toEqual({ page_no: 2 });
    expectNoProblems('feed_load_more_click', feedLoadMoreProperties(3));
  });

  it('the What’s a Quest? sheet from Home or Settings', () => {
    expect(whatsAQuestProperties('home_banner')).toEqual({ source: 0 });
    expect(whatsAQuestProperties('settings')).toEqual({ source: 1 });
    expectNoProblems('whats_a_quest_click', whatsAQuestProperties('settings'));
  });
});

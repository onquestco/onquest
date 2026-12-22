'use client';

import { useRef, useState } from 'react';
import { Button } from '@/design-system/components/Button';
import { FeedPageSchema, type FeedPage } from '@/lib/social/schema';
import { track } from '@/lib/analytics/client';
import { QUEST_SOURCE_CODE } from '@/lib/analytics/codes';
import type { QuestCard } from '@/lib/trip/cards';
import { BlogFeedCard } from './BlogFeedCard';
import { FeedCard } from './FeedCard';
import { appendFeedPage } from './feedItems';
import { feedLoadMoreProperties } from './homeEvents';

type Props = { signedIn: boolean; first: FeedPage | null; suggested: QuestCard[] };

/**
 * The feed (M21): Quests and public blogs (S2) from people you follow, most liked first
 * (decision 0006), 10 at a time; then suggestions. Signed out (OQ-16) there's no one followed,
 * so it's Quest suggestions only, as "Popular on OnQuest" (blogs are in the signed-in feed only,
 * decided 23 Nov).
 */
export function HomeFeed({ signedIn, first, suggested }: Props) {
  const [items, setItems] = useState(first?.items ?? []);
  const [nextOffset, setNextOffset] = useState(first?.nextOffset ?? null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(signedIn && first === null);
  // Pages on screen: the first came with Home.
  const pagesShown = useRef(1);

  async function loadMore() {
    if (nextOffset === null || !first) return;
    track('feed_load_more_click', feedLoadMoreProperties(pagesShown.current));
    setLoading(true);
    setFailed(false);
    try {
      const query = new URLSearchParams({ offset: String(nextOffset), now: first.now });
      const response = await fetch(`/api/feed?${query.toString()}`, { cache: 'no-store' });
      const page = FeedPageSchema.parse(await response.json());
      setItems((list) => appendFeedPage(list, page.items));
      setNextOffset(page.nextOffset);
      pagesShown.current += 1;
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  const suggestedTitle = signedIn ? 'Suggested for you' : 'Popular on OnQuest';
  return (
    <>
      {signedIn && (
        <section className="flex flex-col gap-4" aria-label="From people you follow">
          <h2 className="text-lead font-semibold text-ink">From people you follow</h2>
          {items.length === 0 && !failed && (
            <p className="text-body text-ink-muted">Follow travellers to see their Quests here.</p>
          )}
          {/* Two columns on a desktop (OQ-5); one on phones. */}
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((item) =>
              item.type === 'blog' ? <BlogFeedCard key={item.key} blog={item} /> : <FeedCard key={item.key} quest={item} src={QUEST_SOURCE_CODE.home_feed} />,
            )}
          </div>
          {failed && (
            <p role="alert" className="text-body text-ink-muted">
              Couldn&apos;t load the feed. Try again in a moment.
            </p>
          )}
          {nextOffset !== null && (
            <Button variant="secondary" block disabled={loading} onClick={() => void loadMore()}>
              {loading ? 'Loading…' : 'Load more'}
            </Button>
          )}
        </section>
      )}
      {suggested.length > 0 && (
        <section className="flex flex-col gap-4" aria-label={suggestedTitle}>
          <h2 className="text-lead font-semibold text-ink">{suggestedTitle}</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {suggested.map((quest) => (
              <FeedCard key={quest.key} quest={quest} signedIn={signedIn} src={QUEST_SOURCE_CODE.suggested} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

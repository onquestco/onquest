import type { FeedPage } from '@/lib/social/schema';
import type { QuestCard } from '@/lib/trip/cards';
import { HomeBanner } from './HomeBanner';
import { homeViewedProperties } from './homeEvents';
import { HomeFeed } from './HomeFeed';
import { HomeViewed } from './HomeViewed';
import { YourQuestsRow } from './YourQuestsRow';

type Props = {
  signedIn: boolean;
  name: string | null;
  yourQuests: QuestCard[];
  feed: FeedPage | null;
  suggested: QuestCard[];
  /** For home_viewed; undefined when it couldn't be read. */
  followingCount?: number;
};

/** Screen 11: the banner, your Quests, the feed and suggestions. */
export function HomeView({ signedIn, name, yourQuests, feed, suggested, followingCount }: Props) {
  return (
    <main className="mx-auto flex max-w-lg md:max-w-3xl flex-col gap-8 px-4 py-4">
      <HomeBanner
        firstName={name?.split(' ')[0]}
        hasPublishedQuest={signedIn ? yourQuests.some((quest) => quest.status === 'published') : undefined}
      />
      {signedIn && <YourQuestsRow initial={yourQuests} />}
      <HomeFeed signedIn={signedIn} first={feed} suggested={suggested} />
      {/* Counted here, so only the counts reach the browser. */}
      <HomeViewed
        properties={homeViewedProperties({ signedIn, yourQuests, followingCount, feed, suggestedCount: suggested.length })}
      />
    </main>
  );
}

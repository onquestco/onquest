'use client';

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Button } from '@/design-system/components/Button';
import { Chip } from '@/design-system/components/Chip';
import { SearchIcon } from '@/design-system/components/icons';
import { track } from '@/lib/analytics/client';
import { GUIDE_SOURCE_CODE, QUEST_SOURCE_CODE } from '@/lib/analytics/codes';
import type { BlogCard } from '@/lib/blog/cards';
import { SearchResultsSchema, type GuideCard, type Person, type SearchResults } from '@/lib/social/schema';
import type { QuestCard } from '@/lib/trip/cards';
import { BlogStoryRows } from './BlogStoryRows';
import {
  exploreViewedProperties,
  searchProperties,
  searchResultClickProperties,
  tappedResultPosition,
  type SearchResultType,
} from './exploreEvents';
import { GuideCards } from './GuideCards';
import { PeopleList } from './PeopleList';
import { QuestGrid } from './QuestGrid';

type Props = {
  signedIn: boolean;
  chips: string[];
  trending: QuestCard[];
  guides: GuideCard[];
  /** Public blogs, best first (list_explore_blogs); after the guides (decided 23 Nov). */
  blogs?: BlogCard[];
  travellers: Person[];
};

const PAUSE_MS = 500; // search after a typing pause (the search_performed trigger)
const MIN = 2;
// Shown until real Quests give enough places of their own (the prototype's chips).
const STARTER_CHIPS = ['Goa', 'Spiti', 'Kerala', 'Delhi', 'Coorg', 'Manali'];

function Section({
  title,
  children,
  onResultTap,
}: {
  title: string;
  children: ReactNode;
  /** Search results: a tap on one of the section's results (search_result_click). */
  onResultTap?: (event: MouseEvent<HTMLElement>) => void;
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-3" onClickCapture={onResultTap}>
      <h2 className="text-lead font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

/** Screen 13: place chips, trending, stories (guides, then blogs) and travellers; search replaces them while typing. */
export function ExploreView({ signedIn, chips: placeChips, trending, guides, blogs = [], travellers }: Props) {
  const chips = placeChips.length >= 3 ? placeChips : STARTER_CHIPS;
  const [text, setText] = useState('');
  const [results, setResults] = useState<SearchResults | null>(null);
  const [searchedFor, setSearchedFor] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);
  const query = text.trim();
  // The place chip that filled the box, until the person types (search.trigger 1).
  const chipPicked = useRef<string | null>(null);
  const viewed = useRef(false);

  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    track(
      'explore_viewed',
      exploreViewedProperties({
        chips: chips.length,
        trending: trending.length,
        guides: guides.length,
        blogs: blogs.length,
        travellers: travellers.length,
      }),
    );
  }, [chips.length, trending.length, guides.length, blogs.length, travellers.length]);

  // Results are on screen for `searchedFor`: a tap's position is within its section.
  function resultTapped(type: SearchResultType) {
    return (event: MouseEvent<HTMLElement>) => {
      const position = tappedResultPosition(event.target as Element, event.currentTarget);
      if (position !== undefined) track('search_result_click', searchResultClickProperties(type, position, searchedFor));
    };
  }

  useEffect(() => {
    if (query.length < MIN) return;
    const ticket = ++latest.current;
    const timer = setTimeout(() => {
      setLoading(true);
      setFailed(false);
      fetch(`/api/search?${new URLSearchParams({ q: query }).toString()}`, { cache: 'no-store' })
        .then((response) => response.json())
        .then((body: unknown) => {
          if (ticket !== latest.current) return; // a newer search is on its way
          const found = SearchResultsSchema.parse(body);
          setResults(found);
          setSearchedFor(query);
          // Sent once the results are known; never the text, only its length.
          track('search', searchProperties(query, chipPicked.current, found));
        })
        .catch(() => {
          if (ticket === latest.current) setFailed(true);
        })
        .finally(() => {
          if (ticket === latest.current) setLoading(false);
        });
    }, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const searching = query.length >= MIN;
  const empty =
    results &&
    results.quests.length + results.people.length + results.guides.length + results.blogs.length === 0;

  return (
    <main className="mx-auto flex max-w-lg md:max-w-3xl flex-col gap-4 px-4 py-4">
      {/* The prototype's search band: icon, rounded field, Clear while there's text. */}
      <div className="sticky top-14 z-10 -mx-4 -mt-4 flex items-center gap-2 border-b border-line bg-surface px-4 py-2.5 text-ink-muted">
        <SearchIcon />
        <label className="flex flex-1">
          <span className="sr-only">Search places, Quests or people</span>
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            value={text}
            maxLength={60}
            autoComplete="off"
            placeholder="Search places, Quests or people"
            onChange={(event) => {
              chipPicked.current = null;
              setText(event.target.value);
            }}
            className="min-h-11 w-full rounded-pill border border-line-control bg-surface-page px-4 text-body text-ink placeholder:text-ink-subtle focus:border-brand-strong focus:outline-2 focus:outline-brand-strong"
          />
        </label>
        {text && (
          <Button
            variant="quiet"
            className="px-1"
            onClick={() => {
              chipPicked.current = null;
              setText('');
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {searching ? (
        // Keeps the last results on screen while the next search loads.
        <div className="flex flex-col gap-6" aria-busy={loading}>
          {failed && (
            <p role="alert" className="text-body text-ink-muted">
              Search isn&apos;t working right now. Try again in a moment.
            </p>
          )}
          {empty && (
            <div className="flex flex-col gap-1">
              <p className="text-body text-ink">Nothing for &ldquo;{searchedFor}&rdquo;</p>
              <p className="text-body text-ink-muted">Try a place, like Goa or Manali.</p>
            </div>
          )}
          {results && results.quests.length > 0 && (
            <Section title="Quests" onResultTap={resultTapped('quest')}>
              <QuestGrid quests={results.quests} src={QUEST_SOURCE_CODE.search} />
            </Section>
          )}
          {results && results.people.length > 0 && (
            <Section title="People" onResultTap={resultTapped('person')}>
              <PeopleList people={results.people} source="search" signedIn={signedIn} />
            </Section>
          )}
          {/* Stories: OnQuest guides, then public blogs (PRD B8). */}
          {results && results.guides.length + results.blogs.length > 0 && (
            <Section title="Stories and guides" onResultTap={resultTapped('story')}>
              {results.guides.length > 0 && <GuideCards guides={results.guides} src={GUIDE_SOURCE_CODE.search} />}
              {results.blogs.length > 0 && <BlogStoryRows blogs={results.blogs} />}
            </Section>
          )}
        </div>
      ) : (
        <>
          {chips.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Places">
              {chips.map((chip) => (
                <li key={chip}>
                  <Chip
                    onClick={() => {
                      chipPicked.current = chip;
                      setText(chip);
                    }}
                  >
                    {chip}
                  </Chip>
                </li>
              ))}
            </ul>
          )}
          {trending.length > 0 && (
            <Section title="Trending Quests">
              <QuestGrid quests={trending} showLikes src={QUEST_SOURCE_CODE.explore_trending} />
            </Section>
          )}
          {guides.length + blogs.length > 0 && (
            <Section title="Stories and guides">
              {guides.length > 0 && <GuideCards guides={guides} src={GUIDE_SOURCE_CODE.explore} />}
              {blogs.length > 0 && <BlogStoryRows blogs={blogs} />}
            </Section>
          )}
          {travellers.length > 0 && (
            <Section title="Travellers to follow">
              <PeopleList people={travellers} source="explore" signedIn={signedIn} />
            </Section>
          )}
          {trending.length === 0 && guides.length === 0 && blogs.length === 0 && travellers.length === 0 && (
            <p className="text-body text-ink-muted">
              Nothing to explore yet. Be the first to publish a Quest.
            </p>
          )}
        </>
      )}
    </main>
  );
}

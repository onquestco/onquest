import { SEARCH_RESULT_TYPE_CODE, SEARCH_TRIGGER_CODE } from '@/lib/analytics/codes';
import type { EventProps } from '@/lib/analytics/taxonomy';
import type { SearchResults } from '@/lib/social/schema';

// Explore's events (analytics v2, docs/analytics/v2/events.csv): explore_viewed, search and
// search_result_click. The typed text is never sent, only its length; a place chip's name is
// sent because it's a town the app offered, not something typed (searchPublic.ts).

export function exploreViewedProperties(shown: {
  chips: number;
  trending: number;
  guides: number;
  blogs: number;
  travellers: number;
}): EventProps<'explore_viewed'> {
  return {
    chip_count: shown.chips,
    trending_count: shown.trending,
    story_count: shown.guides + shown.blogs,
    people_count: shown.travellers,
  };
}

/** A search whose results arrived. `chip` is the place chip that filled the box, if it did. */
export function searchProperties(
  query: string,
  chip: string | null,
  results: SearchResults,
): EventProps<'search'> {
  const stories = results.guides.length + results.blogs.length;
  const fromChip = chip !== null && chip === query;
  return {
    trigger: fromChip ? SEARCH_TRIGGER_CODE.chip : SEARCH_TRIGGER_CODE.typed,
    ...(fromChip ? { chip_name: chip } : {}),
    query_length: [...query].length,
    result_quest_count: results.quests.length,
    result_people_count: results.people.length,
    result_story_count: stories,
    no_results_flg: results.quests.length + results.people.length + stories === 0,
  };
}

export type SearchResultType = keyof typeof SEARCH_RESULT_TYPE_CODE;

/** `position` is 1-based within its section (Quests, People, or Stories: guides then blogs). */
export function searchResultClickProperties(
  type: SearchResultType,
  position: number,
  query: string,
): EventProps<'search_result_click'> {
  return { result_type: SEARCH_RESULT_TYPE_CODE[type], position, query_length: [...query].length };
}

/**
 * The 1-based position of the tapped result among a section's rows (`<li>`s), or undefined for a
 * tap that isn't on a result's own link (a Follow button, or its sign-in link when signed out).
 */
export function tappedResultPosition(target: Element, section: Element): number | undefined {
  const link = target.closest('a');
  if (!link || !section.contains(link) || link.getAttribute('href')?.startsWith('/login')) return undefined;
  const row = link.closest('li');
  const index = row ? Array.from(section.querySelectorAll('li')).indexOf(row) : -1;
  return index < 0 ? undefined : index + 1;
}

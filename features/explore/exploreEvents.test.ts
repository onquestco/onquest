import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import type { SearchResults } from '@/lib/social/schema';
import {
  exploreViewedProperties,
  searchProperties,
  searchResultClickProperties,
  tappedResultPosition,
} from './exploreEvents';

const results = (quests: number, people: number, guides: number, blogs: number) =>
  ({
    quests: Array.from({ length: quests }, () => ({})),
    people: Array.from({ length: people }, () => ({})),
    guides: Array.from({ length: guides }, () => ({})),
    blogs: Array.from({ length: blogs }, () => ({})),
  }) as unknown as SearchResults;

describe('explore_viewed', () => {
  it('counts what Explore shows; stories are guides and blogs', () => {
    const properties = exploreViewedProperties({ chips: 6, trending: 8, guides: 2, blogs: 3, travellers: 5 });
    expect(properties).toEqual({ chip_count: 6, trending_count: 8, story_count: 5, people_count: 5 });
    expectNoProblems('explore_viewed', properties);
  });
});

describe('search', () => {
  it('typed: the length only, never the text', () => {
    const properties = searchProperties('goa beach', null, results(3, 1, 1, 2));
    expect(properties).toEqual({
      trigger: 0,
      query_length: 9,
      result_quest_count: 3,
      result_people_count: 1,
      result_story_count: 3,
      no_results_flg: false,
    });
    expect(JSON.stringify(properties)).not.toContain('goa');
    expectNoProblems('search', properties);
  });

  it('a place chip sends its town name', () => {
    const properties = searchProperties('Spiti', 'Spiti', results(0, 0, 0, 0));
    expect(properties).toMatchObject({ trigger: 1, chip_name: 'Spiti', query_length: 5, no_results_flg: true });
    expectNoProblems('search', properties);
  });

  it('a chip the person then typed over counts as typed, with no chip name', () => {
    const properties = searchProperties('Spiti valley', 'Spiti', results(1, 0, 0, 0));
    expect(properties.trigger).toBe(0);
    expect(properties).not.toHaveProperty('chip_name');
  });
});

describe('search_result_click', () => {
  it('type, position and the query’s length', () => {
    const properties = searchResultClickProperties('story', 2, 'goa');
    expect(properties).toEqual({ result_type: 2, position: 2, query_length: 3 });
    expectNoProblems('search_result_click', properties);
  });

  it('the position counts rows across a section’s lists, and ignores sign-in links', () => {
    // Just enough of the DOM: rows (<li>), each with its link; tests run without a browser.
    type Fake = { closest: (selector: string) => Fake | null; getAttribute?: (name: string) => string | null };
    const rows: Fake[] = [];
    const link = (href: string, row: Fake): Fake => ({
      closest: (selector) => (selector === 'a' ? link(href, row) : row),
      getAttribute: () => href,
    });
    const row = (): Fake => {
      const made: Fake = { closest: () => null };
      rows.push(made);
      return made;
    };
    const [guideA, , blog] = [row(), row(), row()];
    const section = { contains: () => true, querySelectorAll: () => rows };
    const asElement = (fake: unknown) => fake as Element;
    expect(tappedResultPosition(asElement(link('/guides/a', guideA as Fake)), asElement(section))).toBe(1);
    expect(tappedResultPosition(asElement(link('/@riya/blog/x', blog as Fake)), asElement(section))).toBe(3);
    expect(tappedResultPosition(asElement(link('/login?next=%2F', blog as Fake)), asElement(section))).toBeUndefined();
    expect(tappedResultPosition(asElement({ closest: () => null }), asElement(section))).toBeUndefined();
  });
});

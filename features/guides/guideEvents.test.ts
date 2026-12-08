import { describe, expect, it } from 'vitest';
import { expectNoProblems } from '@/lib/analytics/validate';
import { guideSourceFor, guideViewedProperties } from './guideEvents';

describe('guide_viewed', () => {
  it('Explore and search tag their links; an untagged landing is a shared link', () => {
    expect(guideSourceFor(0, false)).toBe(0);
    expect(guideSourceFor(1, true)).toBe(1);
    expect(guideSourceFor(null, true)).toBe(2);
    expect(guideSourceFor(null, false)).toBeUndefined();
    expect(guideSourceFor(9, false)).toBeUndefined();
    expect(guideSourceFor('email', true)).toBeUndefined();
  });

  it('the slug, and the source when known (still sent without it)', () => {
    const properties = guideViewedProperties('goa-in-3-days', 1);
    expect(properties).toEqual({ guide_id: 'goa-in-3-days', source: 1 });
    expectNoProblems('guide_viewed', properties);
    expect(guideViewedProperties('goa-in-3-days', undefined)).toEqual({ guide_id: 'goa-in-3-days' });
    expectNoProblems('guide_viewed', guideViewedProperties('goa-in-3-days', undefined));
  });
});

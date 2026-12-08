import { GUIDE_SOURCE_CODE } from '@/lib/analytics/codes';
import type { Src } from '@/lib/analytics/src';
import type { EventProps } from '@/lib/analytics/taxonomy';

// guide_viewed (analytics v2, docs/analytics/v2/events.csv). Guides are written by the OnQuest
// team, so the slug is not user text.

/**
 * Explore and search tag their guide links (?src=0 / 1). An untagged guide the browser opened
 * directly came from a shared link; any other untagged one is left without a source.
 */
export function guideSourceFor(src: Src | null, landing: boolean): number | undefined {
  if (typeof src === 'number') {
    const known: number[] = Object.values(GUIDE_SOURCE_CODE);
    return known.includes(src) ? src : undefined;
  }
  return src === null && landing ? GUIDE_SOURCE_CODE.shared_link : undefined;
}

export function guideViewedProperties(slug: string, source: number | undefined): EventProps<'guide_viewed'> {
  return { guide_id: slug, ...(source === undefined ? {} : { source }) } as EventProps<'guide_viewed'>;
}

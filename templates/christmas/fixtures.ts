import { goaTrip } from '@/lib/demo/goaTrip';
import { fullQuest, smallQuest } from '@/lib/demo/sampleQuests';
import type { Day, Photo, TripData } from '@/lib/trip/types';

// Christmas check trips, for christmas.test.ts and /demo?template=christmas&size=small|big|mixed.
// Built from the Goa sample's photos and places, like the other demo trips.

const christmas = (trip: TripData): TripData => ({ ...trip, templateId: 'christmas' });

const withoutCaptions = (photos: Photo[]) => photos.map((photo) => ({ ...photo, caption: undefined }));

/** 1 day / 3 photos / no text, no dates, no places: one page, no stamp, no route page. */
export const small = christmas(smallQuest);

/** 5 pages / 15 photos, captions and dates on every page, the route page. */
export const big = christmas(fullQuest);

const photos = goaTrip.photos;
const firstDays = goaTrip.days.slice(0, 3);

/** One page each with 1, 2 and 3 photos, and the Goa places (so stamps and the route page show). */
export const mixed = christmas({
  ...goaTrip,
  key: 'demo-christmas-mixed',
  id: 'demo-christmas-mixed',
  days: firstDays.map((day, index): Day => ({
    ...day,
    photos: photos.slice(index * 3, index * 3 + index + 1),
  })),
});

/** Every page without a single caption, quote or story. */
export const noCaptions = christmas({
  ...goaTrip,
  key: 'demo-christmas-quiet',
  id: 'demo-christmas-quiet',
  days: goaTrip.days.map((day): Day => ({
    ...day,
    quote: undefined,
    story: undefined,
    photos: withoutCaptions(day.photos),
  })),
});

/** Places but only one of them: no route page; the stamp still shows on that page. */
export const onePlace = christmas({
  ...goaTrip,
  key: 'demo-christmas-one-place',
  id: 'demo-christmas-one-place',
  places: goaTrip.places.slice(0, 1),
});

export const christmasFixtures = { small, big, mixed, noCaptions, onePlace };
export type ChristmasFixtureName = keyof typeof christmasFixtures;

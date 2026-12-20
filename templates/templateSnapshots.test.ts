import { createHash } from 'node:crypto';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { goaTrip } from '@/lib/demo/goaTrip';
import { fullQuest, oldLongDayQuest, smallQuest } from '@/lib/demo/sampleQuests';
import beach from './beach';
import mountain from './mountain';
import type { Template } from './types';

vi.mock('next/font/google', () => import('./shared/nextFontStub'));

// Published Beach and old-Mountain Quests must look exactly as they did before Coastal (templates
// spec AC3). The fingerprints below were taken in CI from main (082377e) before any template change;
// a different fingerprint means existing pages or their Instagram export would change. The story and
// carousel fingerprints were retaken on 20 Dec for edge-to-edge exports with the OnQuest icon (Swati):
// the export changed on purpose, the pages did not.
const EXPECTED: Record<string, string> = {
  'beach/carousel/full': '02f551a00447bf0b',
  'beach/carousel/goa': '72488193864ea738',
  'beach/carousel/old': '3ce652cf578d79f5',
  'beach/carousel/small': '4831bc370dd83fb0',
  'beach/page/full': 'cdc105386249c520',
  'beach/page/goa': '15759a1bcd1c5599',
  'beach/page/old': '4f48c7e2847ec790',
  'beach/page/small': '8cddc3fe26a43871',
  'beach/story/full': 'cf02c364fada6944',
  'beach/story/goa': 'cf02c364fada6944',
  'beach/story/old': 'cf02c364fada6944',
  'beach/story/small': 'd2cb375a471057b0',
  'mountain/carousel/full': '23e60b8246c3c259',
  'mountain/carousel/goa': 'de865340709247df',
  'mountain/carousel/old': '981f589aa2438c95',
  'mountain/carousel/small': '7ef15d822e31227d',
  'mountain/page/full': 'a4286e6487379a11',
  'mountain/page/goa': '4bbb5cc11c66915c',
  'mountain/page/old': 'af68e2b1d17b3ab4',
  'mountain/page/small': 'e72bf0640a53f868',
  'mountain/story/full': '042939d600de936b',
  'mountain/story/goa': '042939d600de936b',
  'mountain/story/old': '042939d600de936b',
  'mountain/story/small': '3097da12d0349ffc',
};

const fingerprint = (node: ReactNode) =>
  createHash('sha256').update(renderToStaticMarkup(node)).digest('hex').slice(0, 16);

const samples = { goa: goaTrip, small: smallQuest, full: fullQuest, old: oldLongDayQuest };

function fingerprints(template: Template) {
  const result: Record<string, string> = {};
  for (const [name, sample] of Object.entries(samples)) {
    const trip = { ...sample, templateId: template.id };
    result[`${template.id}/page/${name}`] = fingerprint(createElement(template.TripPage, { trip }));
    result[`${template.id}/story/${name}`] = fingerprint(createElement(template.StoryFrame, { trip }));
    result[`${template.id}/carousel/${name}`] = fingerprint(
      createElement(Fragment, null, ...template.CarouselFrames({ trip })),
    );
  }
  return result;
}

describe('Beach and old Mountain stay as they were', () => {
  it('renders the same markup for the page, the story and the carousel', () => {
    expect({ ...fingerprints(beach), ...fingerprints(mountain) }).toEqual(EXPECTED);
  });
});

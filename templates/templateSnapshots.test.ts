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
  'beach/carousel/full': 'a18bbfc845de4e92',
  'beach/carousel/goa': '21109630de11bcd6',
  'beach/carousel/old': 'eef6ad3a5386eaf7',
  'beach/carousel/small': '7f420c09c0536d64',
  'beach/page/full': 'cdc105386249c520',
  'beach/page/goa': '15759a1bcd1c5599',
  'beach/page/old': '4f48c7e2847ec790',
  'beach/page/small': '8cddc3fe26a43871',
  'beach/story/full': 'fe758c65fbd4126a',
  'beach/story/goa': 'fe758c65fbd4126a',
  'beach/story/old': 'fe758c65fbd4126a',
  'beach/story/small': 'a1542af710702627',
  'mountain/carousel/full': 'aee802815d57599e',
  'mountain/carousel/goa': '6cd12fc4ad821f91',
  'mountain/carousel/old': '869374c374adad4a',
  'mountain/carousel/small': 'cda71b39ac2eb6a2',
  'mountain/page/full': 'a4286e6487379a11',
  'mountain/page/goa': '4bbb5cc11c66915c',
  'mountain/page/old': 'af68e2b1d17b3ab4',
  'mountain/page/small': 'e72bf0640a53f868',
  'mountain/story/full': 'a34a5480f86b9029',
  'mountain/story/goa': 'a34a5480f86b9029',
  'mountain/story/old': 'a34a5480f86b9029',
  'mountain/story/small': '6f588dad4d22756d',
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

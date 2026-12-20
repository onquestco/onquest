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
  'beach/carousel/full': '4bc3ea78987be39a',
  'beach/carousel/goa': '9c90a7b97d081644',
  'beach/carousel/old': '25fa4ac7271bf035',
  'beach/carousel/small': '5b08c901f10b3de9',
  'beach/page/full': 'cdc105386249c520',
  'beach/page/goa': '15759a1bcd1c5599',
  'beach/page/old': '4f48c7e2847ec790',
  'beach/page/small': '8cddc3fe26a43871',
  'beach/story/full': 'a6d3f595d05ed088',
  'beach/story/goa': 'a6d3f595d05ed088',
  'beach/story/old': 'a6d3f595d05ed088',
  'beach/story/small': 'd45a32efff7123cb',
  'mountain/carousel/full': '3755d6ccc8601f4a',
  'mountain/carousel/goa': '62a85327f579762d',
  'mountain/carousel/old': '011417aa0b72e2c0',
  'mountain/carousel/small': 'ba2403867bde3f1d',
  'mountain/page/full': 'a4286e6487379a11',
  'mountain/page/goa': '4bbb5cc11c66915c',
  'mountain/page/old': 'af68e2b1d17b3ab4',
  'mountain/page/small': 'e72bf0640a53f868',
  'mountain/story/full': '35452792ec4cfeec',
  'mountain/story/goa': '35452792ec4cfeec',
  'mountain/story/old': '35452792ec4cfeec',
  'mountain/story/small': '920927b0275c106a',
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

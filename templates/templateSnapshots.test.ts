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
// carousel fingerprints were retaken on 20 Dec for edge-to-edge exports with the OnQuest logo:
// the export changed on purpose, the pages did not.
const EXPECTED: Record<string, string> = {
  'beach/carousel/full': '06bc7edb604fe431',
  'beach/carousel/goa': 'd39956ff1a977c64',
  'beach/carousel/old': '8ddc2a75752d2062',
  'beach/carousel/small': '30f347c6d3dc8c48',
  'beach/page/full': 'cdc105386249c520',
  'beach/page/goa': '15759a1bcd1c5599',
  'beach/page/old': '4f48c7e2847ec790',
  'beach/page/small': '8cddc3fe26a43871',
  'beach/story/full': '66867240d6661f73',
  'beach/story/goa': '66867240d6661f73',
  'beach/story/old': '66867240d6661f73',
  'beach/story/small': '4a876fcc43e3c772',
  'mountain/carousel/full': 'd3589dfdbf9b85b5',
  'mountain/carousel/goa': '5549c9f4293b296f',
  'mountain/carousel/old': 'eff7044094204d73',
  'mountain/carousel/small': 'e1c213bd0adc0235',
  'mountain/page/full': 'a4286e6487379a11',
  'mountain/page/goa': '4bbb5cc11c66915c',
  'mountain/page/old': 'af68e2b1d17b3ab4',
  'mountain/page/small': 'e72bf0640a53f868',
  'mountain/story/full': '88bbb9969079a3ad',
  'mountain/story/goa': '88bbb9969079a3ad',
  'mountain/story/old': '88bbb9969079a3ad',
  'mountain/story/small': '561afe1e1e3176f5',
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

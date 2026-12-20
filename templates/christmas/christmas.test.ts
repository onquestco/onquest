import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { TripData } from '@/lib/trip/types';
import { toQuestPages, type QuestPage } from '../shared/pages';
import { CoverPage } from './CoverPage';
import { CarouselFrames, StoryFrame } from './exportFrames';
import { big, mixed, noCaptions, onePlace, small } from './fixtures';
import { PhotoPage } from './PhotoPage';
import christmas from './index';
import { drift, fairyLights, pinePines, ridge, snowfall, stars, treeBaubles } from './scenery';

vi.mock('next/font/google', () => import('../shared/nextFontStub'));

const renderQuest = (trip: TripData) => renderToStaticMarkup(createElement(christmas.TripPage, { trip }));
const photoPages = (trip: TripData) =>
  toQuestPages(trip)
    .map((page, pageNumber) => ({ page, pageNumber }))
    .filter(
      (item): item is { page: Extract<QuestPage, { kind: 'photos' }>; pageNumber: number } =>
        item.page.kind === 'photos',
    );
const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0;
const scenes = (html: string) => [...html.matchAll(/data-scene="([a-z]+)"/g)].map((match) => match[1]);
// renderToStaticMarkup escapes text the same way.
const escaped = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/'/g, '&#x27;');

describe('Christmas: small trip (1 day / 3 photos / no text)', () => {
  const html = renderQuest(small);

  it('has a cover and one photo page, and no route page', () => {
    expect(count(html, /data-quest-page=/g)).toBe(2);
    expect(html).not.toContain('Sleigh route');
    expect(html).not.toContain('the way');
  });

  it('draws no stamp without a place and no date line without dates', () => {
    expect(html).not.toContain('<b>01</b>');
    expect(html).not.toContain('Noël');
    expect(html).not.toContain('<time');
  });

  it('shows the three photos on the page and the cover', () => {
    expect(count(html, /<img /g)).toBe(6);
  });
});

describe('Christmas: big trip (5 pages / 15 photos)', () => {
  const html = renderQuest(big);

  it('has the cover, five photo pages and the route page', () => {
    expect(count(html, /data-quest-page=/g)).toBe(7);
    expect(html).toContain('Sleigh route');
  });

  it('uses pine for the cover and route, and cycles market, hearth and eve on photo pages', () => {
    expect(scenes(html)).toEqual(['pine', 'market', 'hearth', 'eve', 'market', 'hearth', 'pine']);
  });

  it('server-renders every title, date, caption and place', () => {
    expect(html).toContain(escaped(big.title));
    expect(html).toContain(`@${big.traveler.handle}`);
    for (const day of big.days) {
      expect(html).toContain(escaped(day.title));
      expect(html).toContain(escaped(day.dateLabel ?? 'missing date'));
    }
    expect(html).toContain('Sunset at Palolem, again');
    for (const place of big.places) expect(html).toContain(escaped(place.name));
  });

  it('gives every page its own SVG ids, so pages never borrow each other’s textures', () => {
    const ids = [...html.matchAll(/id="(christmas[^"]*-sky)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(7);
    expect(new Set(ids).size).toBe(7);
  });

  it('uses the baked grain, never live turbulence, blur, filters or masks', () => {
    expect(html).toContain('/templates/christmas/paper.webp');
    expect(html).not.toMatch(/feTurbulence|feGaussianBlur|filter="url|mask="url/);
  });

  it('defines every gradient and texture it fills with', () => {
    for (const match of html.matchAll(/fill="url\(#([^)]+)\)"/g)) expect(html).toContain(`id="${match[1]}"`);
  });

  it('lets snow fall on every outdoor page, as one plain group, but not by the fire', () => {
    // 7 pages, two of them fireside (the 2nd and 5th photo pages).
    expect(count(html, /data-snowfall/g)).toBe(5);
  });

  it('hangs fairy lights on every page except Christmas Eve', () => {
    expect(count(html, /data-lights/g)).toBe(6);
  });
});

describe('Christmas: photo pages', () => {
  it('lays out 1, 2 and 3 photos, one page each', () => {
    const pages = photoPages(mixed);
    expect(pages.map(({ page }) => page.photos.length)).toEqual([1, 2, 3]);
    for (const { page, pageNumber } of pages) {
      const html = renderToStaticMarkup(createElement(PhotoPage, { trip: mixed, page, pageNumber }));
      expect(count(html, /<img /g)).toBe(page.photos.length);
    }
  });

  it('stamps the page number and its place when the page has one', () => {
    const [first] = photoPages(mixed);
    if (!first) throw new Error('mixed has photo pages');
    const html = renderToStaticMarkup(createElement(PhotoPage, { trip: mixed, ...first }));
    expect(html).toContain('<b>01</b>');
    expect(html).toContain(escaped(first.page.places.at(-1)?.name ?? 'missing place'));
  });

  it('draws no caption and no empty caption element when captions are missing', () => {
    for (const { page, pageNumber } of photoPages(noCaptions)) {
      const html = renderToStaticMarkup(createElement(PhotoPage, { trip: noCaptions, page, pageNumber }));
      expect(html).not.toMatch(/<i[ >]/);
      expect(html).not.toContain('read the day');
    }
  });

  it('has no route page with fewer than 2 places', () => {
    expect(renderQuest(onePlace)).not.toContain('Sleigh route');
  });
});

describe('Christmas: light text', () => {
  // Every page kind is `light` in the design: titles, kickers and meta are white or near-white.
  const css = readFileSync(join(import.meta.dirname, 'christmas.module.css'), 'utf8');
  const rule = (name: string) => css.match(new RegExp(`\\n\\.${name} \\{([^}]*)\\}`))?.[1] ?? '';

  it('draws the kicker in gold and the titles and meta in cream or white on every page', () => {
    expect(rule('kicker')).toContain('color: #f6d77a');
    for (const name of ['title', 'pageTitle']) expect(rule(name)).toContain('color: #fff8ec;');
    expect(rule('meta')).toContain('color: #fff;');
  });

  it('has no dark-text variant', () => {
    expect(css).not.toMatch(/\.light\b/);
  });
});

describe('Christmas: snowfall and twinkle motion', () => {
  const css = readFileSync(join(import.meta.dirname, 'christmas.module.css'), 'utf8');

  it('moves only by transform, in the player only, and stops under reduced motion', () => {
    expect(css).toMatch(/@keyframes fall \{\s*from \{\s*transform: translateY/);
    expect(css).toContain(':global([data-quest-page]) .fall {');
    expect(css).toMatch(/@keyframes twinkle \{\s*from \{\s*opacity/);
    expect(css).toContain(':global([data-quest-page]) .twinkle {');
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.fall,\s*\.twinkle \{\s*animation: none/);
  });

  it('is not animated in the Instagram export (no player around the page)', () => {
    const story = renderToStaticMarkup(createElement(StoryFrame, { trip: big }));
    expect(story).toContain('data-snowfall');
    expect(story).not.toContain('data-quest-page');
  });
});

describe('Christmas: readable chrome', () => {
  // The player's hint and dots and the export link are ink on paper (shared styles), so the paper
  // must be light enough for dark ink to read on it.
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r ?? 0) + 0.7152 * lin(g ?? 0) + 0.0722 * lin(b ?? 0);
  };

  it('draws ink on paper at 4.5:1 or more', () => {
    const { paper, ink } = christmas.theme.colors;
    const [light, dark] = [luminance(paper), luminance(ink)].sort((a, b) => b - a) as [number, number];
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps the cover and route pages pine green behind the scenery', () => {
    const cover = renderToStaticMarkup(createElement(CoverPage, { trip: big }));
    expect(cover).toContain(`background:${christmas.theme.colors.sky}`);
  });
});

describe('Christmas: cover', () => {
  it('welcomes to the destination and stamps it with Noël', () => {
    const html = renderToStaticMarkup(createElement(CoverPage, { trip: big }));
    expect(html).toContain('Welcome to Goa');
    expect(html).toContain('Noël');
  });

  it('escapes the traveler’s text', () => {
    const html = renderToStaticMarkup(createElement(CoverPage, { trip: { ...small, title: '<b>Hi</b>' } }));
    expect(html).toContain('&lt;b&gt;Hi&lt;/b&gt;');
  });
});

describe('Christmas: scenery', () => {
  it('draws the same hills, pines, lights, baubles, stars and snow every time', () => {
    expect(ridge(500, 170, 2, true)).toEqual(ridge(500, 170, 2, true));
    expect(pinePines(3)).toEqual(pinePines(3));
    expect(fairyLights(16, 12, 1, 3)).toEqual(fairyLights(16, 12, 1, 3));
    expect(treeBaubles(4)).toEqual(treeBaubles(4));
    expect(stars(60, 5, 360)).toEqual(stars(60, 5, 360));
    expect(snowfall(46, 1, 0.8)).toEqual(snowfall(46, 1, 0.8));
    expect(snowfall(46, 1, 0.8)).not.toEqual(snowfall(46, 2, 0.8));
  });

  it('matches the design’s snowfall() numbers', () => {
    // The design's rng(seed*5+9) for seed 1, first flake: cx, cy, r, opacity at .8.
    let state = 14;
    const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
    const [x, y, radius, opacity] = [next(), next(), next(), next()];
    expect(snowfall(1, 1, 0.8)[0]).toEqual({
      x: Math.round(x * 390),
      y: Math.round(y * 640),
      radius: Math.round((1.2 + radius * 2.4) * 10) / 10,
      opacity: Math.round(0.8 * (0.4 + opacity * 0.6) * 100) / 100,
    });
  });

  it('keeps the pines along the bottom, the lights at the top and the stars in the sky', () => {
    for (const pine of pinePines(4)) expect(pine.y).toBeGreaterThanOrEqual(600);
    const lights = fairyLights(16, 12, 1, 3);
    expect(lights.bulbs).toHaveLength(21);
    for (const bulb of lights.bulbs) expect(bulb.y).toBeLessThanOrEqual(16 + 12 * 2);
    for (const star of stars(70, 5, 330)) expect(star.y).toBeLessThanOrEqual(330);
  });

  it('hangs top drifts from the top edge and piles bottom drifts on the bottom edge', () => {
    expect(drift(52, 34, 'top')).toBe('M-10 -10H400V52Q300 86 200 52T-10 52Z');
    expect(drift(622, 34, 'bottom')).toBe('M-10 660H400V622Q300 588 200 622T-10 622Z');
  });
});

describe('Christmas: Instagram export', () => {
  it('makes a story and one carousel slide per page but the route, with the OnQuest icon', () => {
    const story = renderToStaticMarkup(createElement(StoryFrame, { trip: big }));
    expect(story).toContain('data-onquest-icon');
    expect(story).not.toContain(big.url.replace(/^https?:\/\//, ''));
    const slides = CarouselFrames({ trip: big });
    expect(slides).toHaveLength(6);
    const carousel = renderToStaticMarkup(createElement(Fragment, null, ...slides));
    expect(carousel).toContain(escaped(big.days[4]?.title ?? 'missing day'));
    expect(carousel.match(/data-onquest-icon/g)).toHaveLength(slides.length);
  });
});

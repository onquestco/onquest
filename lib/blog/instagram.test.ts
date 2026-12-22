import { describe, expect, it } from 'vitest';
import { instagramEmbedUrl, splitReels } from './instagram';
import { parseBlogBody } from './markdown';

const REEL = 'https://www.instagram.com/reel/DWWsT-7D4qX/';
const EMBED = 'https://www.instagram.com/reel/DWWsT-7D4qX/embed/';

function split(body: string) {
  const [block] = parseBlogBody(body);
  if (block?.kind !== 'paragraph') throw new Error('expected a paragraph');
  return splitReels(block.lines);
}

describe('instagramEmbedUrl', () => {
  it.each([
    [REEL, EMBED],
    ['https://instagram.com/reels/DWWsT-7D4qX', EMBED],
    ['https://www.instagram.com/onquest.in/reel/DWWsT-7D4qX/?igsh=abc&x=1#top', EMBED],
    ['https://m.instagram.com/p/DWWsT-7D4qX/', 'https://www.instagram.com/p/DWWsT-7D4qX/embed/'],
  ])('%s', (href, embed) => {
    expect(instagramEmbedUrl(href)).toBe(embed);
  });

  it.each([
    'https://www.instagram.com/onquest.in/',
    'https://www.instagram.com/explore/tags/goa/',
    'https://instagram.com.evil.example/reel/DWWsT-7D4qX/',
    'https://evil.example/www.instagram.com/reel/DWWsT-7D4qX/',
    'https://www.instagram.com@evil.example/reel/DWWsT-7D4qX/',
    'https://www.instagram.com:8443/reel/DWWsT-7D4qX/',
    'https://www.instagram.com/reel/DWWsT-7D4qX/../../accounts/login/',
    'https://www.instagram.com/reel/%22onload=alert(1)/',
    'http://www.instagram.com/reel/DWWsT-7D4qX/',
    'not a link',
  ])('%s is not a reel', (href) => {
    expect(instagramEmbedUrl(href)).toBeUndefined();
  });
});

describe('splitReels', () => {
  it('a link on its own line is a reel, named by its text', () => {
    expect(split(`[▶ Watch reel by @asha](${REEL})`)).toEqual([
      { kind: 'reels', reels: [{ href: REEL, embedUrl: EMBED, label: 'Watch reel by @asha' }] },
    ]);
    expect(split(REEL)).toEqual([
      { kind: 'reels', reels: [{ href: REEL, embedUrl: EMBED, label: 'Watch reel' }] },
    ]);
  });

  it('several on one line, separated by a dot', () => {
    const [part] = split(
      `[▶ Watch reel 1](${REEL}) · [▶ Watch reel 2](https://www.instagram.com/p/DNK2wbKym0V/)`,
    );
    expect(part?.kind === 'reels' && part.reels.map((reel) => reel.label)).toEqual([
      'Watch reel 1',
      'Watch reel 2',
    ]);
  });

  it('text around it stays text, in order', () => {
    expect(split(`Before\n[Reel](${REEL})\nAfter`).map((part) => part.kind)).toEqual([
      'text',
      'reels',
      'text',
    ]);
  });

  it.each([
    `We saw [this reel](${REEL}) first`,
    `[Reel](${REEL}) and [a map](https://goa.example.in/map)`,
    `>![Reel](${REEL})!<`,
    'No links at all',
  ])('%s stays text', (body) => {
    expect(split(body).map((part) => part.kind)).toEqual(['text']);
  });

  it("a spoiler in the link's text never shows in the label", () => {
    const [part] = split(`[The >!cave!<](${REEL})`);
    expect(part?.kind === 'reels' && part.reels[0]?.label).toBe('The');
  });
});

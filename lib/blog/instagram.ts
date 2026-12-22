import type { BlogInline, BlogLine } from './markdown';

// Instagram reels in a blog (decision 0008): a line that holds nothing but Instagram links becomes
// players. The same link inside a sentence stays a link, so writers choose by giving it its own line.

export type InstagramReel = { href: string; embedUrl: string; label: string };
export type ReelPart = { kind: 'text'; lines: BlogLine[] } | { kind: 'reels'; reels: InstagramReel[] };

const HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com']);
/** /reel/<code>, /p/<code> and the like, with the creator's name in front in newer share links. */
const POST_PATH = /^\/(?:[\w.]+\/)?(reel|reels|p|tv)\/([\w-]{5,40})\/?$/;
/** What may sit between two reels on one line: "[Reel 1](…) · [Reel 2](…)". */
const SEPARATOR = /^[\s·|,]*$/;

/** The player's address, built only from the post's code: nothing else a writer types reaches it. */
export function instagramEmbedUrl(href: string): string | undefined {
  if (!URL.canParse(href)) return undefined;
  const url = new URL(href);
  const post = POST_PATH.exec(url.pathname);
  if (url.protocol !== 'https:' || url.port !== '' || !HOSTS.has(url.hostname) || !post) return undefined;
  const kind = post[1] === 'reels' ? 'reel' : post[1];
  return `https://www.instagram.com/${kind}/${post[2]}/embed/`;
}

/** A paragraph's lines, with each run of reel-only lines split out from the text around it. */
export function splitReels(lines: BlogLine[]): ReelPart[] {
  const parts: ReelPart[] = [];
  for (const line of lines) {
    const reels = reelsInLine(line);
    const last = parts.at(-1);
    if (reels) {
      if (last?.kind === 'reels') last.reels.push(...reels);
      else parts.push({ kind: 'reels', reels });
    } else if (last?.kind === 'text') last.lines.push(line);
    else parts.push({ kind: 'text', lines: [line] });
  }
  return parts;
}

function reelsInLine(line: BlogLine): InstagramReel[] | undefined {
  const reels: InstagramReel[] = [];
  for (const node of line) {
    if (node.kind === 'text' && SEPARATOR.test(node.text)) continue;
    const embedUrl = node.kind === 'link' ? instagramEmbedUrl(node.href) : undefined;
    if (node.kind !== 'link' || !embedUrl) return undefined;
    reels.push({ href: node.href, embedUrl, label: reelLabel(node) });
  }
  return reels.length > 0 ? reels : undefined;
}

/** The link's own words, without a typed play sign (the player has one). A bare link gets a name. */
function reelLabel(link: Extract<BlogInline, { kind: 'link' }>): string {
  const words = plainText(link.children)
    .replace(/^[▶►\s\uFE0F]+/, '')
    .trim();
  return words === '' || words.startsWith('http') ? 'Watch reel' : words;
}

/** A spoiler's words stay hidden: a label can't be covered. */
function plainText(nodes: BlogInline[]): string {
  return nodes
    .map((node) => {
      if (node.kind === 'text' || node.kind === 'code') return node.text;
      return node.kind === 'spoiler' ? '' : plainText(node.children);
    })
    .join('');
}

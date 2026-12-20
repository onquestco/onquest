import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { serializeJsonLd } from '@/features/trip-page/jsonLd';
import { absoluteUrl } from '@/lib/site';
import { LANDING_DESCRIPTION, landingJsonLd, landingMetadata, landingRedirect } from './landing';
import { LandingView } from './LandingView';

// vi.mock is hoisted above the imports. Rendered outside Next.js, so links and the router are stand-ins.
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: () => undefined }),
}));
vi.mock('next/link', () => ({
  default: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) =>
    createElement('a', { href, className }, children),
}));
vi.mock('@/features/trip-page/actions', () => ({ setLike: vi.fn() }));
vi.mock('@/features/blogs/socialActions', () => ({ setBlogLike: vi.fn() }));
vi.mock('@/features/quests/actions', () => ({ loadQuestToManage: vi.fn() }));
vi.mock('@/features/editor/publishActions', () => ({
  deleteQuest: vi.fn(),
  setQuestComments: vi.fn(),
  setQuestVisibility: vi.fn(),
}));

describe('landingRedirect', () => {
  it('shows the landing page to signed-out visitors and crawlers', () => {
    expect(landingRedirect({ deleted: false, signedIn: false })).toBeNull();
  });

  it('sends signed-in people to Home, as before', () => {
    expect(landingRedirect({ deleted: false, signedIn: true })).toBe('/home');
  });

  it('sends ?deleted=1 to sign-in for its notice', () => {
    expect(landingRedirect({ deleted: true, signedIn: false })).toBe('/login?deleted=1');
    expect(landingRedirect({ deleted: true, signedIn: true })).toBe('/login?deleted=1');
  });
});

describe('landingMetadata', () => {
  const metadata = landingMetadata();

  it('is indexable, with the site title and a canonical of the root URL', () => {
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.title).toEqual({ absolute: 'OnQuest: a home for your trips' });
    expect(metadata.alternates?.canonical).toBe(absoluteUrl('/'));
    expect(absoluteUrl('/').endsWith('/')).toBe(true);
  });

  it('says what OnQuest is, short enough for a search result', () => {
    expect(metadata.description).toBe(LANDING_DESCRIPTION);
    for (const word of ['scrapbooks', 'Quests', 'blogs', 'Instagram']) expect(LANDING_DESCRIPTION).toContain(word);
    expect(LANDING_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });

  it('has Open Graph and Twitter tags', () => {
    expect(metadata.openGraph).toMatchObject({ type: 'website', siteName: 'OnQuest', url: absoluteUrl('/') });
    expect(metadata.twitter).toMatchObject({ card: 'summary', title: 'OnQuest: a home for your trips' });
  });
});

describe('landingJsonLd', () => {
  it('describes the WebSite and the Organization (docs/03 §C.3)', () => {
    const types = landingJsonLd()['@graph'].map((node) => node['@type']);
    expect(types).toEqual(['WebSite', 'Organization']);
  });

  it('is serialized with "<" escaped', () => {
    expect(serializeJsonLd(landingJsonLd())).not.toContain('<');
  });
});

describe('LandingView', () => {
  const html = renderToStaticMarkup(createElement(LandingView, { suggested: [] }));

  it('renders the signed-out Home screen with its h1, server-side', () => {
    expect(html).toContain('<h1');
    expect(html).toContain('Turn your last trip into a Quest');
    expect(html).not.toContain('Hi ');
  });

  it('adds a visually hidden intro, so phones look the same as /home', () => {
    expect(html).toMatch(/<p class="sr-only">OnQuest is a home on the web for your trips\./);
  });

  it('includes the JSON-LD with no raw "<" inside it', () => {
    const script = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1] ?? '';
    expect(JSON.parse(script)['@graph']).toHaveLength(2);
    expect(script).not.toContain('<');
  });
});

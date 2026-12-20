import { isValidElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RootPage, { generateMetadata } from '@/app/(app)/(tabs)/page';
import { getCurrentUser } from '@/features/account/getCurrentUser';
import { getHome } from '@/features/home/getHome';
import { LandingView } from './LandingView';

// The route itself (app/(app)/(tabs)/page.tsx): signed in vs signed out. vi.mock is hoisted above
// the imports; redirect() throws like Next.js's does, so nothing after it runs.
vi.mock('next/navigation', () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));
vi.mock('@/features/account/getCurrentUser', () => ({ getCurrentUser: vi.fn() }));
vi.mock('@/features/home/getHome', () => ({ getHome: vi.fn() }));
vi.mock('./LandingView', () => ({ LandingView: () => null }));

const params = (query: Record<string, string> = {}) => ({ searchParams: Promise.resolve(query) });
const suggested = [{ key: 'q1' }];

beforeEach(() => {
  vi.mocked(getCurrentUser).mockReset();
  vi.mocked(getHome).mockReset().mockResolvedValue({ feed: null, suggested } as never);
});

describe('onquest.in/', () => {
  it('signed out: renders the landing page with the signed-out Home suggestions', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const page = await RootPage(params());
    expect(isValidElement(page)).toBe(true);
    expect(isValidElement(page) && page.type).toBe(LandingView);
    expect(isValidElement(page) && page.props).toEqual({ suggested });
    expect(getHome).toHaveBeenCalledWith(false);
  });

  it('signed in: redirects to /home and loads nothing else', async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ id: 'u1' } as never);
    await expect(RootPage(params())).rejects.toThrow('redirect:/home');
    expect(getHome).not.toHaveBeenCalled();
  });

  it('?deleted=1: goes to sign-in without asking who is signed in', async () => {
    await expect(RootPage(params({ deleted: '1' }))).rejects.toThrow('redirect:/login?deleted=1');
    expect(getCurrentUser).not.toHaveBeenCalled();
  });

  it('has indexable metadata', async () => {
    expect((await generateMetadata()).robots).toEqual({ index: true, follow: true });
  });
});

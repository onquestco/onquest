import { expect, test, type Page } from '@playwright/test';

// Desktop layout check (desktop layout spec §11, AC1, AC2, AC9, AC10; issue #81). Opt-in and run
// by hand against Vercel previews, never in CI: CI doesn't install Playwright and never talks to
// a real Supabase project (see playwright.config.ts). Runs only in the `layout` project.
//
// 1. Mobile is pixel-identical (AC1). Back to back on the same Supabase preview project, so the
//    data is the same: capture the baseline from main's preview, then compare the PR's preview.
//      E2E_BASE_URL=https://<main preview> npx playwright test -c tests/e2e/playwright.config.ts \
//        --project=layout --update-snapshots
//      E2E_BASE_URL=https://<PR preview> npx playwright test -c tests/e2e/playwright.config.ts \
//        --project=layout
//    Baselines go to tests/e2e/.layout-baseline/ (git-ignored: they hold preview data).
// 2. Desktop (AC2, AC9, AC10): at 1024/1280/1440 no horizontal scroll, the top nav instead of the
//    bottom bar on the tab screens, and the sign-in popup is a centred dialog with Close. Full-page
//    screenshots are attached to the report for the PR.
//
// Optional environment: E2E_STORAGE_STATE (a signed-in session, see blogs.spec.ts) for Your
// Quests, Settings, Notifications, the Create chooser and the signed-in nav; E2E_QUEST_PATH,
// E2E_PROFILE_PATH and E2E_BLOG_PATH (e.g. /@riya/goa) for a public Quest, a profile and a blog.

const SIGNED_IN = process.env.E2E_STORAGE_STATE;
const MOBILE_WIDTHS = [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
];
const DESKTOP_WIDTHS = [
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

type Screen = { name: string; path: string | undefined; tab?: boolean };
const PUBLIC_SCREENS: Screen[] = [
  { name: 'home', path: '/home', tab: true },
  { name: 'explore', path: '/explore', tab: true },
  { name: 'quest', path: process.env.E2E_QUEST_PATH },
  { name: 'profile', path: process.env.E2E_PROFILE_PATH },
  { name: 'blog', path: process.env.E2E_BLOG_PATH },
];
const SIGNED_IN_SCREENS: Screen[] = [
  { name: 'home', path: '/home', tab: true },
  { name: 'explore', path: '/explore', tab: true },
  { name: 'your-quests', path: '/quests', tab: true },
  { name: 'settings', path: '/settings' },
  { name: 'notifications', path: '/notifications' },
  { name: 'create', path: '/create' },
  { name: 'profile', path: process.env.E2E_PROFILE_PATH },
];

const bottomBar = (page: Page) => page.locator('nav[aria-label="Main"].fixed');
const desktopNav = (page: Page) => page.locator('header nav[aria-label="Main"]');

test.skip(!process.env.E2E_BASE_URL, 'Set E2E_BASE_URL to a preview build (see the header).');

/** Loaded, images and fonts in, so two runs of the same page give the same pixels. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
}

/** Parts that change between two runs with the same data: relative times and the bell's count. */
const dynamicParts = (page: Page) => [page.locator('time'), page.locator('a[href="/notifications"]')];

function mobileCases(group: string, screens: Screen[]) {
  for (const viewport of MOBILE_WIDTHS) {
    test.describe(`${group} at ${viewport.width}`, () => {
      test.use({ viewport, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
      for (const screen of screens) {
        test(`${screen.name} is pixel-identical to main`, async ({ page }) => {
          test.skip(!screen.path, `Set the path for ${screen.name} (see the header).`);
          await open(page, screen.path ?? '');
          await expect(page).toHaveScreenshot(`${group}-${screen.name}-${viewport.width}.png`, {
            fullPage: true,
            mask: dynamicParts(page),
            threshold: 0,
            maxDiffPixels: 0,
          });
        });
      }
    });
  }
}

function desktopCases(group: string, screens: Screen[]) {
  for (const viewport of DESKTOP_WIDTHS) {
    test.describe(`${group} at ${viewport.width}`, () => {
      test.use({ viewport });
      for (const screen of screens) {
        test(`${screen.name}: no horizontal scroll${screen.tab ? ', top nav, no bottom bar' : ''}`, async ({
          page,
        }, testInfo) => {
          test.skip(!screen.path, `Set the path for ${screen.name} (see the header).`);
          await open(page, screen.path ?? '');
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow).toBeLessThanOrEqual(0);
          if (screen.tab) {
            await expect(bottomBar(page)).toBeHidden();
            await expect(desktopNav(page)).toBeVisible();
            for (const name of ['Home', 'Explore', 'Quests', 'Profile']) {
              await expect(desktopNav(page).getByRole('link', { name, exact: true })).toBeVisible();
            }
            await expect(desktopNav(page).getByRole('button', { name: 'Create' })).toBeVisible();
            const box = await page.locator('header > div').boundingBox();
            expect(box?.width ?? 0).toBeLessThanOrEqual(1152);
          }
          await testInfo.attach(`${group}-${screen.name}-${viewport.width}.png`, {
            body: await page.screenshot({ fullPage: true }),
            contentType: 'image/png',
          });
        });
      }
    });
  }
}

test.describe('signed out', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  mobileCases('signed-out', PUBLIC_SCREENS);
  desktopCases('signed-out', PUBLIC_SCREENS);

  test.describe('sign-in popup at 1280', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('is a centred dialog with Close and no drag handle (AC9)', async ({ page }) => {
      await open(page, '/explore');
      await desktopNav(page).getByRole('button', { name: 'Sign in' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.locator('span[aria-hidden="true"].rounded-pill').first()).toBeHidden();
      const box = await dialog.boundingBox();
      expect(Math.abs((box?.x ?? 0) + (box?.width ?? 0) / 2 - 640)).toBeLessThanOrEqual(1);
      await dialog.getByRole('button', { name: 'Close' }).click();
      await expect(dialog).toBeHidden();
    });

    test('Quests in the nav opens the sign-in popup (AC3)', async ({ page }) => {
      await open(page, '/explore');
      await desktopNav(page).getByRole('link', { name: 'Quests', exact: true }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await expect(page).toHaveURL(/\/explore$/);
    });
  });
});

test.describe('signed in', () => {
  test.skip(!SIGNED_IN, 'Set E2E_STORAGE_STATE (see the header).');
  test.use({ storageState: SIGNED_IN });
  mobileCases('signed-in', SIGNED_IN_SCREENS);
  desktopCases('signed-in', SIGNED_IN_SCREENS);

  test.describe('nav at 1280', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('/profile lands on your own profile', async ({ page }) => {
      await page.goto('/profile');
      await expect(page).toHaveURL(/\/@[^/]+$/);
    });
  });
});

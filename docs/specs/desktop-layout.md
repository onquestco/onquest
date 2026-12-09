# Spec: Desktop layout (OQ-5)

| | |
|---|---|
| PRD | None. QuestLog OQ-5 "Make it responsive for the desktop / website view", Alok's note: "can be better -- responsive wise". A first pass shipped in #16 (wider column at `md`, 2–3 column grids, Quest page sized to the window height). The acceptance criteria below stand in for a PRD and need the founder's answers in §14 before the CTO approves. |
| Status | Approved (CTO, 8 Dec 2026) |
| Build mode | Single builder (`frontend`), four PRs in order |
| Tracker IDs | OQ-5, tasks DL-01 to DL-04 |

Lean spec by request: sections with nothing to say are one line.

## 1. Summary

On a laptop the app still looks like a phone: a bottom tab bar with a floating Create button, everything in a 512–768 px column, Quest page turns that a mouse user can't see. This spec adds one desktop pattern at **≥ 1024 px (Tailwind `lg`)**: a top navigation bar instead of the bottom bar, a 1152 px shell (`max-w-6xl`) with two columns where it helps (Home, Profile), denser grids, and visible page-turn buttons on the Quest page. **Every change is `lg:`-prefixed, so phones and tablets (below 1024 px) stay pixel-identical.** No data, action, route-behaviour or cache change.

## 2. Acceptance criteria map

"Desktop" means 1024×768, 1280×800 and 1440×900. "Mobile" means 360×780, 390×844 and 768×1024.

| # | Criterion | Satisfied by | Proved by |
|---|---|---|---|
| AC1 | Mobile is pixel-identical: every screen touched by a task renders the same at 360, 390 and 768 px as on `main` | Only `lg:`/`xl:`-prefixed classes added; no unprefixed class removed or changed; new desktop-only elements are `hidden lg:flex` | `tests/e2e/layout.spec.ts` (DL-01): `toHaveScreenshot` against a baseline from `main`'s preview, 0 px diff at 360/390/768 |
| AC2 | At desktop widths the tab screens (Home, Explore, Quests) and Profile show a top navigation bar (logo, Home, Explore, Quests, Profile, Create button, bell or Sign in) and no bottom bar | `features/shell/DesktopNav.tsx`, `AppHeader`, `BottomBar` `lg:hidden` | layout spec at 1024/1280/1440; `DesktopNav.test.ts` (active link, signed-out links) |
| AC3 | Desktop nav behaves like the bottom bar: same destinations, signed out Create/Quests/Profile open the sign-in popup, `tab_click` sent with the same codes | `DesktopNav` reuses `tabForHref`, `tabClickProperties`, `askToSignIn`; `/profile` redirect | `DesktopNav.test.ts`; `tabEvents.test.ts` case for `/profile` |
| AC4 | Home at desktop: feed in a wide left column (2 cards per row), the Create a Quest banner in a right column that stays in view while scrolling | `HomeView` `lg:grid-cols-3` | layout spec 1024/1280/1440 |
| AC5 | Explore at desktop: 4 Quests per row, people/guides/blogs 3 per row, search field no wider than 576 px | `ExploreView`, `QuestGrid`, `PeopleList`, `GuideCards`, `BlogStoryRows` | layout spec |
| AC6 | Profile at desktop: header (avatar, name, bio, buttons, stats, places) in a left column that stays in view, Quests/Blogs grid on the right, 3 per row | `ProfileView`, `ProfileHeader` | layout spec (own and someone else's profile) |
| AC7 | Your Quests tab at desktop: 4 tiles per row | `YourQuestsView` | layout spec |
| AC8 | Quest page at desktop: ‹ › buttons beside the page turn it; the first-page hint reads for a mouse; buttons never appear in Instagram export frames or below 1024 px | `templates/shared/QuestPlayer.tsx` + `scrapbook.module.css` (`@media (min-width: 1024px)`) | `QuestPlayer.test.tsx` (buttons call turn with `via: 'tap'`); export test unchanged; layout spec |
| AC9 | Sheets at desktop (sign-in popup, Manage, Publish, confirm) are a centred dialog without the phone's drag handle and with a visible Close button | `design-system/components/Sheet.tsx` | `Sheet` unit test; layout spec opens the sign-in popup at 1280 |
| AC10 | No horizontal scroll and no content wider than the window at 1024, 1280, 1440 on every screen in §6 | all tasks | layout spec checks `scrollWidth <= innerWidth` |

## 3. Approach

**One breakpoint, one shell.** `lg` (1024 px) is the desktop switch. The existing `md` tweaks from #16 (768 px column, 2–3 column grids) stay for tablets. At `lg`, screens use one of two widths, both from Tailwind's built-in scale the app already uses:

| Width | Class | Used by |
|---|---|---|
| Shell, 1152 px | `lg:max-w-6xl` | header/nav, Home, Explore, Your Quests, Profile |
| Focus column, 512 px (unchanged) | `max-w-lg` | Quest page social, blog page, blog editor, create flow, settings, notifications, followers, sign-in, legal, guides |

Two columns use `lg:grid lg:grid-cols-3` with the main part `lg:col-span-2` (no arbitrary values, `noRawStyles` stays green). The side column is `lg:sticky lg:top-20` (header is `min-h-14`, plus `space-6`). DOM order never changes: a side column that comes first in the DOM (Home banner, Profile header) is placed with `lg:col-start-3 lg:row-start-1` or simply stays first, so phones, screen readers and tab order are unchanged.

**Navigation.** `DesktopNav` (client, `hidden lg:flex`) sits inside the existing sticky header: logo → `/home`, text links Home · Explore · Quests · Profile (`aria-current` on the active one, `text-brand-strong font-semibold`), a primary `Button` "Create", then `BellBadge` or Sign in. `BottomBar` gets `lg:hidden`; the tabs layout's `pb-24` becomes `pb-24 lg:pb-8`. The mobile header content (logo or tab title) gets `lg:hidden`, except the tab title `h1`, which becomes `lg:sr-only` so every page keeps one h1.

Profile is a cached public page that doesn't know the viewer on the server. Its `DesktopNav` therefore links Profile to a new `/profile` route that redirects a signed-in person to `/@handle` (signed out, `SignInSheet` catches it, like `/quests`), and picks bell or Sign in after mount with `looksSignedIn()`, keeping a fixed-size empty slot until then (no layout shift). The page's HTML stays viewer-independent, so caching is untouched.

**Quest page.** The Stage already fits the window height (`scrapbook.module.css` `.stage`, #16). What's missing is a visible way to turn pages with a mouse. `QuestPlayer` renders two buttons (‹ previous, › next, `aria-label`s) that CSS shows only at `min-width: 1024px` and never inside `.exportFit`; they call the existing `turn(direction, 'tap')`. The hint "Tap to turn the page →" gets a desktop twin ("Click or press → to turn the page", wording per Q5) swapped by the same media query. Both strings are server-rendered.

**Sheets.** `Sheet` is already a centred panel from `sm` (640 px). At `lg` the drag handle is hidden and a Close icon button (top right, `min-h-11`, calls `onClose`) appears. Escape and backdrop click keep working.

## 4. Contract

### 4.1 Data shapes

None. No stored shape changes.

### 4.2 Server actions

None.

### 4.3 Public reads

None.

### 4.4 Routes

| Route | Server/client | Loader | Metadata | Index / noindex | Sitemap |
|---|---|---|---|---|---|
| `/profile` (new, `app/(app)/(signed-in)/profile/page.tsx`) | Server | `getCurrentUser`, `getMyProfile` → `redirect('/@' + handle)`; no profile → `/onboarding` | inherits `(app)` noindex | noindex | No |

Component props (frontend contract between tasks):

```ts
// features/shell/DesktopNav.tsx
type Props = {
  /** `/@handle` when known on the server (tabs layout), `/profile` on cached public pages. */
  profileHref: string;
  /** true/false when the server knows (tabs layout); 'unknown' on cached pages: decided after mount. */
  signedIn: boolean | 'unknown';
};
```

`NEEDS_ACCOUNT` in `features/account/signInPrompt.ts` gains `/^\/profile$/`.

## 5. Database and storage

None. No table, function, policy, bucket or path changes; decision 0001 not touched.

## 6. Frontend: screen-by-screen audit

What happens today at 1024/1280/1440 (from the code on `main`), and the fix.

| Screen | Today on desktop | Fix | Task |
|---|---|---|---|
| Header + bottom bar (tabs) | Header: logo or tab title + bell in a 768 px row. Bottom bar: a phone tab bar fixed to the window bottom, its tabs in a 512 px strip, raised round Create button; 96 px bottom padding | `DesktopNav` in the header at 1152 px; bottom bar hidden; padding `lg:pb-8` | DL-01 |
| Sheets / sign-in popup | Centred 448 px panel (since `sm`) but still shows the phone drag handle; no visible close control (Escape/backdrop only) | Handle `lg:hidden`, Close button `hidden lg:flex` | DL-01 |
| Home / feed | One 768 px column: banner full width with the photo fan squeezed top-right, Your Quests 3 across, feed 2 across, then Suggested | `lg:max-w-6xl lg:grid-cols-3`: banner right (sticky), Your Quests + feed + Suggested left (`col-span-2`), feed stays 2 across | DL-03 |
| Explore / search | 768 px column; search band full width; Quests 3 across, people/guides/blogs 2 across | `lg:max-w-6xl`; Quests `lg:grid-cols-4`; people, guides, blog rows `lg:grid-cols-3`; search input `lg:max-w-xl` | DL-03 |
| Quest page (9:14 Stage) | Stage sized to window height (≈371 px wide at 1024×768, ≈456 px at 1440×900) on full-width paper, OK. Turning pages needs a click on an invisible zone or the arrow keys; hint says "Tap"; floating Back + ⋯ sit on the 512 px column edges; likes/comments in a 512 px column; sticky "Make your own" bar full width | ‹ › buttons beside the Stage at ≥1024; desktop hint. Rest unchanged (focus column is right for comments) | DL-02 |
| Profile | No bottom bar for visitors (own profile shows it after load). Cover band full width, header + Quest grid in one 768 px column, 3 across | Nav at `lg`; header left column (sticky), places + Quests/Blogs right `col-span-2`, 3 across | DL-04 |
| Your Quests tab | 768 px column, Quests · Blogs switch, tiles 3 across | `lg:max-w-6xl`, tiles `lg:grid-cols-4`, blog list stays `max-w-3xl` | DL-04 |
| Blog page | 512 px reading column, gallery 4:3 inside it, Back top bar | No change: 512 px is a good reading measure (≈70 characters). Nav per Q3 | — |
| Blog editor | 512 px writing column with its own top bar | No change (focused task) | — |
| Create flow (chooser, pick photos, arrange, review, template, preview, publish, share, export) | 512 px column on white, fixed full-width bottom action bar with a 512 px button row; preview renders the Quest like the Quest page | No change (focused task, Q6). Preview gains the ‹ › buttons for free from DL-02 | — |
| Settings, notifications, followers | 512 px column under a Back top bar | No change (forms and lists read best narrow). Nav per Q3 | — |
| Sign-in page `/login` | 384 px centred column on the contour background | No change | — |

Template rules (DL-02): `QuestPlayer` stays pure (no fetching, no global state); buttons are plain `<button>`s styled in the template CSS, not from `design-system/`. Missing data: a one-page Quest renders no buttons.

## 7. Security and privacy

| Rule | Applies? | How the design meets it |
|---|---|---|
| Public pages read only via `get_*` functions; no anonymous `select` | No change | No new reads |
| Cached public pages are viewer-independent | Yes (Profile nav) | Nav markup is the same for everyone; signed-in state decided in the browser after mount; server checks on `/profile` |
| No `dangerouslySetInnerHTML` with user text | Yes | None added |
| `getUser()` on the server | Yes (`/profile`) | Uses `getCurrentUser()` |
| Logging user text / URLs | No | `tab_click` properties unchanged |

## 8. Backward compatibility

| Area | Impact | How it stays compatible | Test |
|---|---|---|---|
| Stored `trips.content` | None | — | — |
| Drafts in progress | None | — | — |
| Migrations | None | — | — |
| Archived rows | None | — | — |
| Public functions and zod schemas | None | — | — |
| Public URLs, slugs, handles, OG | `/profile` added, nothing changed | New path only; `/@profile` unaffected (handles live under `/@`) | redirect unit/route check |
| Existing trip rendering | Quest page gains desktop-only buttons + hint; jitter, defaults and layouts untouched | Media query `min-width: 1024px`; hidden in `.exportFit` | export snapshot unchanged; layout spec 390 px identical |
| Storage paths and variants | None | — | — |
| Server actions, cache tags, env vars, analytics | `tab_click` now also from the desktop nav | Same event, same codes; desktop vs phone split by PostHog's screen width | `tabEvents.test.ts` |

Deploy order: any; each task ships alone. Rollback: reverting a task restores the previous layout with no data effect.

## 9. Performance and cost

No new service or storage. Desktop nav is a small client component; Home/Profile sticky columns are CSS only. Card covers use the 400 px `thumb` variant; at the planned widths cards are ≤ ~380 CSS px, sharp at 1×, slightly soft on 2× screens (same as today at `md`); see §15.

## 10. Analytics

No new events or properties. `tab_click` is sent from `DesktopNav` with the same `tab` codes and `from_screen`. Update the comment in `tabEvents.ts` ("a bottom-bar tab" → "a tab in the bottom bar or desktop nav").

## 11. Test plan

- Unit (Vitest): `DesktopNav.test.ts` (links, active state, signed-out Create calls `askToSignIn`, `/profile` maps to `profile`); `signInPrompt.test.ts` (`/profile` needs an account); `Sheet` close button calls `onClose`; `QuestPlayer` buttons turn pages with `via: 'tap'` and none render for a one-page Quest.
- Database access: none.
- Backward compatibility: export frame snapshot/test unchanged (DL-02).
- Playwright (`tests/e2e/layout.spec.ts`, added in DL-01, run by hand against Vercel previews like `blogs.spec.ts`): for Home, Explore, a public Quest, a profile (signed out; own via `E2E_STORAGE_STATE`), Your Quests, a blog, Settings, Notifications, Create chooser: (1) at 360/390/768 compare to a baseline captured from `main`'s preview just before (0 px diff; dynamic parts like "3h" and the bell count masked); (2) at 1024/1280/1440 assert no horizontal overflow, bottom bar hidden, nav visible, and attach screenshots to the PR.
- Human UX test (preview, laptop + phone): click through all tabs with mouse and keyboard; turn a Quest's pages with ‹ › and arrow keys; open and close the sign-in popup; check own and someone else's profile; check the same screens on a phone look unchanged.

## 12. Tasks

Priority: the shell first (every tab screen and the test harness), then the Quest page (where shared links land, the most-visited page for people without the app), then Home/Explore, then Profile/Your Quests. All `frontend`. DL-02 can be built in parallel with DL-01 but merges after it (it uses the layout spec).

| ID | Owner | Task | Touches | Covers | Depends on | Done when |
|---|---|---|---|---|---|---|
| DL-01 | frontend | Desktop nav replaces the bottom bar; desktop sheets; layout check | new `features/shell/DesktopNav.tsx` + test; `features/shell/{AppHeader,tabEvents}.ts(x)`; `design-system/components/{BottomBar,Sheet}.tsx`; `app/(app)/(tabs)/layout.tsx`; new `app/(app)/(signed-in)/profile/page.tsx`; `features/account/signInPrompt.ts` + test; new `tests/e2e/layout.spec.ts` | AC1–AC3, AC9, AC10 (shell) | Spec approved; Q1 answered | At 1024/1280/1440 Home, Explore, Your Quests show the top nav (logo, 4 links, Create, bell/Sign in) at 1152 px max and no bottom bar; signed out, Quests/Profile/Create open the sign-in popup; `/profile` lands on `/@handle`; sheets show Close and no handle at ≥1024. At 360/390/768 the layout spec shows 0 px diff vs `main` |
| DL-02 | frontend | Quest page: page-turn buttons and desktop hint | `templates/shared/{QuestPlayer.tsx,scrapbook.module.css}` + `QuestPlayer` test | AC1, AC8, AC10 | DL-01 (layout spec) to merge; Q5 answered | At 1024/1280/1440 ‹ › sit outside the Stage's left and right edges, are keyboard-focusable, turn pages and send `quest_page_turn` with `via` tap; the hint uses the desktop wording; one-page Quests show no buttons; in fullscreen they stay visible; at 360/390/768 the Quest page and an export frame are pixel-identical to `main` |
| DL-03 | frontend | Home and Explore desktop layout | `features/home/{HomeView,HomeFeed,YourQuestsRow}.tsx`; `features/explore/{ExploreView,QuestGrid,PeopleList,GuideCards,BlogStoryRows}.tsx`; layout spec cases | AC1, AC4, AC5, AC10 | DL-01; Q2, Q4 answered | At 1024/1280/1440 Home shows feed (2 cards per row) in the left two-thirds and the banner on the right staying in view while scrolling, signed in and signed out; Explore shows 4 Quests per row, 3 people/guides/blogs per row, search field ≤ 576 px; Guides' own `QuestGrid` use still renders correctly; at 360/390/768 0 px diff |
| DL-04 | frontend | Profile and Your Quests desktop layout | `features/profile/{ProfileView,ProfileHeader,ProfileCover,ProfileViewerContext,ProfileSections,ProfileQuestGrid}.tsx`; `features/quests/{YourQuestsView,YourQuestsView.test}.tsx`; layout spec cases | AC1, AC2, AC6, AC7, AC10 | DL-01; Q3 answered | At 1024/1280/1440 Profile (own and others', signed in and out) shows the desktop nav, cover band full width, header column on the left staying in view, Quests/Blogs 3 per row on the right; Your Quests shows 4 tiles per row; own profile shows no bottom bar at ≥1024; at 360/390/768 0 px diff |

GitHub issues (labels `spec:desktop-layout`, `frontend`): DL-01 #81, DL-02 #82, DL-03 #83, DL-04 #84.

## 13. Decisions

| Decision | Options considered | Choice | Reason | Needs CTO sign-off? |
|---|---|---|---|---|
| Desktop breakpoint | `md` 768 / `lg` 1024 / custom | `lg` | Tablets keep the phone layout that already works there; 1024 is where a top nav and two columns fit | Yes |
| Container widths | New named tokens / Tailwind's built-in `max-w-*` | Built-in `max-w-6xl` and `max-w-lg` | The app already uses `max-w-lg`/`max-w-3xl`; widths aren't in `tokens.ts` today. See Q7 | Yes |
| Nav on cached public pages | Server-read viewer (breaks caching) / new `/api/me` / static links + `/profile` redirect | Static links + `/profile` redirect | Keeps the page cached and viewer-independent; no new API | Yes |
| Mobile-identical proof | Review only / class-prefix lint / screenshot diff | Screenshot diff at 360/390/768 + review that new classes are `lg:`-prefixed | Only screenshots prove pixels; Playwright already runs by hand on previews | No |
| Page-turn buttons | In `features/trip-page` / in `QuestPlayer` | `QuestPlayer` | They must work in fullscreen and in the create-flow preview; stays pure CSS + existing `turn()` | No |

## 14. Risks and open questions

- Technical (for the CTO):
  - Screenshot diffs against a live preview can flicker with changing data (new feed items, "3h"). Mitigation: baseline and PR runs back to back on the same preview project, dynamic text masked. If still flaky, fall back to the 360/390 runs plus review.
  - DL-04 moves `ProfileCover` out of `ProfileHeader` to let the header sit in a grid column; the mobile DOM output must stay the same (checked by the screenshot diff).
- Product (Questions for the founder), each answerable in one line; the spec builds the recommended option unless told otherwise:
  1. Desktop navigation: a top bar with text links (recommended) or a left side rail with icons?
  2. Home on desktop: "Create a Quest" banner in a right column that stays in view (recommended), or full width on top as on the phone?
  3. Should Quest, blog, settings and notification pages also show the desktop nav, or keep only ‹ Back (recommended for now: nav on the tab screens and Profile only)?
  4. Grids at ≥1024: 4 Quest cards per row on Explore and Your Quests (recommended) or 3 bigger ones?
  5. Quest page on desktop: show ‹ › buttons beside the page and change the hint to "Click or press → to turn the page" (recommended yes)?
  6. Create flow and blog editor stay a single focused 512 px column on desktop (recommended), or should they also widen?
  7. Design system: do desktop widths (1152 px shell, 512 px focus column) need to be named in the design system page and `tokens.ts`, or is Tailwind's built-in scale fine (recommended)?

## 15. Later

- Sharper card covers on 2× desktop screens: a `srcset` with the `display` variant needs `coverDisplay` in the card shape (`lib/trip/cards.ts`, `lib/social/cardRows.ts`): a backend change.
- Drag-and-drop photos onto the create flow on desktop.
- A wider, two-column blog page (text + gallery) and desktop nav on Quest/blog pages if Q3 says so.
- Hover states for cards and nav beyond focus styles.

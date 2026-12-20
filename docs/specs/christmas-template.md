# Spec: Christmas template

| | |
|---|---|
| PRD | `docs/prds/christmas-template.md` (**Draft, founder approval pending**) |
| Design | `docs/reference/templates/christmas.html` (visual source of truth) |
| Status | Approved by the CTO (Swati) in chat on 20 Dec 2026, shipping the same day after an AI code review; human UX test still to do |
| Build mode | Single builder (`frontend`), one PR |
| Tracker IDs | FE-5 |

Lean spec: a new template folder by the porting recipe in `docs/specs/templates.md` §6, nothing else.

## 1. Summary

`templates/christmas/`, a copy of `templates/winter` (same shared player and layouts) with its own theme, fonts, scenery, stickers and stamp. Registered as `live`; listed first in the picker with an "Xmas special" badge. No data, database, URL or storage change.

## 2. What changes

| Area | Change |
|---|---|
| `templates/christmas/**` | New template: `CoverPage`, `PhotoPage`, `RoutePage`, `background.tsx` (scenes `pine`, `market`, `hearth`, `eve`), `scenery.ts` (pure, seeded: ridge, stars, snowfall, drift, fairy lights, tree baubles, pines), `decor.tsx` (star, candy cane, bauble, gingerbread, gift; stamp), `christmas.module.css`, `fixtures.ts`, `christmas.test.ts` |
| `templates/registry.ts` | `christmas` added after `desert` |
| `templates/types.ts`, `features/editor/ChooseTemplate.tsx` | Optional `Template.highlight` label; the picker lists highlighted templates first and shows the label as a badge on the card. Christmas sets `highlight: 'Xmas special'`. No stored data; default stays Coastal |
| `lib/analytics/codes.ts`, `docs/analytics/v2/codes.csv` | `TEMPLATE_CODE.christmas = 8` (new row; the "OnQuest Taxonomy v2" sheet needs the same row) |
| `app/(public)/demo/page.tsx` | `?template=christmas&size=small|big|mixed|noCaptions|onePlace` |
| `templates/shared/nextFontStub.ts` | `Mountains_of_Christmas` stand-in for tests |
| `public/templates/christmas/paper.webp` | Same baked grain tile as Winter (templates spec D3) |
| Tests | `registry.test.ts`, `chooseTemplate.test.ts`, `finalDesignRound.test.ts` (shared CSS rules), `codes.test.ts` |

## 3. Rules kept

- Pure template: `TripData` in, markup out; jitter keys prefixed `christmas:`; no `Math.random()`.
- No live SVG filters (grain baked; the design's turbulence not ported). Background calmed with the shared CSS filter (final design round).
- Motion: snowfall by `transform`, fairy-light twinkle by `opacity` on plain groups; only inside `[data-quest-page]`, off under `prefers-reduced-motion`, so exports are still.
- Every page is light text (gold kicker, cream titles). Fireside pages have no snowfall; Christmas Eve has no fairy lights.
- Design is 9:15; layouts reuse Winter's 9:14 re-fit (templates spec D1).

## 4. Backward compatibility

None affected: new id only. Rollback: Quests saved as `christmas` fall back to Beach in the previous release via `getTemplate` and render as Christmas again after re-deploy.

## 5. Test plan

`npm test` (template unit tests: small/big/mixed/noCaptions/onePlace, scenes order, unique SVG ids, baked grain only, reduced motion, export frames), then the PRD's human UX test on the Vercel preview, then human code review.

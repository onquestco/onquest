# Christmas scrapbook template

Dec 20, 2026 · **Draft.** Asked for by Swati (CTO) in chat on 20 Dec 2026 so it can be offered before 25 Dec, and shipped that day on her call after an AI code review. **Founder approval pending; human UX test still to do.** Build Tracker row FE-5.

## What

A seventh scrapbook look, **Christmas**, in the same design language as the six templates from 25 Nov (cover, day pages, route page, taped polaroids, calmer backgrounds so photos stand out).

| | |
| --- | --- |
| Design (claude.ai artifact) | https://claude.ai/artifact/5w525R3VB5QGB6dt4vFLBT |
| Repo copy | `docs/reference/templates/christmas.html` |

- **Cover:** pine-green night with a fairy-light garland, snowy hills, a decorated tree; gold "a Quest by @handle" kicker, cream title; stamp reads "Noël" with the destination.
- **Day pages** cycle three scenes: Christmas market at night, fireside (stockings, tree, garland), Christmas Eve under a big star over a snowy village with a church.
- **Route page:** "Sleigh route" over the pine scene, cranberry dashes and pins.
- **Stickers:** star, candy cane, bauble, gingerbread man, gift.
- **Motion:** gentle snowfall and twinkling fairy lights, in the Quest player only; none with reduced motion and none in the Instagram export.
- Defaults for a new Quest in this look: title "Merry & Bright", closing line "See you next Christmas."
- Fonts: Mountains of Christmas (titles), Caveat (captions), Nunito (labels).

The sample trip and drawings in the design are stand-ins; real Quests use the writer's own photos, text, dates, places and route (as in `docs/prds/templates.md` decision 4).

## Must

- Picker in the create flow offers Christmas as a live template, listed **first** with an **"Xmas special"** badge (Swati, 20 Dec). Coastal stays the preselected default; nothing about existing Quests or other templates changes.
- Every page works with 1, 2 or 3 photos, missing captions, no place (no stamp) and no route (fewer than 2 places, no route page). Nothing missing is drawn.
- Text server-rendered; fonts self-hosted via next/font; motion off under reduced motion and in exports.
- Small trip (1 day / 3 photos) and big trip (5 pages / 15 photos) look right on a phone and on desktop.
- Instagram story and carousel export use the Christmas pages with the small link.

## Out of scope

Hiding Christmas after the season (the badge and first place are removed by deleting one line); switching an existing Quest to Christmas; other seasonal templates.

## UX test plan (human, on the Vercel preview)

1. Open `/demo?template=christmas&size=small`, `size=big`, `size=mixed`, `size=noCaptions`, `size=onePlace` on a phone and a laptop. Pass: matches the design's feel, photos stand out, no empty boxes, titles readable on every scene.
2. Open the template page in the create flow. Pass: Christmas is first, with the "Xmas special" badge; Coastal is still preselected. Pick Christmas, publish, open it logged out. Pass: same look as the demo.
3. Export a story and a carousel from it. Pass: Christmas backgrounds and the link appear; nothing animated or cut off.
4. Turn on reduced motion. Pass: no snowfall or twinkle.

## Questions for the founder

- After the season: keep Christmas in the picker (without the badge), or take it out? (Built as always available; the badge and first place stay until the `highlight` line in `templates/christmas/index.ts` is removed.)

## Questions for the Tech Lead

- None new: built with the porting recipe in `docs/specs/templates.md` §6 (see `docs/specs/christmas-template.md`).

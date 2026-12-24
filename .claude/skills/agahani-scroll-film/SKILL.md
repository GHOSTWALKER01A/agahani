---
name: agahani-scroll-film
description: Build, animate, render, export or review the Agahani scroll film, the 792-frame scroll-scrubbed story on agahani.in (apps/web). Use for the ScrollFilm component, its overlays, journey rail, animatic, Blender shots, frame export, chapter joins, the illustrated Mithila edition, or film QA and compliance. Read this before any other animation, GSAP or Blender skill when the work is for this film.
---

# Agahani scroll film

The production guide is the source of truth: [references/guide.txt](references/guide.txt), text extracted from the PDF of 11 Dec 2026. Search it for the chapter you are working on. Tables wrap and some code lines are interleaved at page breaks, so rebuild code from its intent and check it; never paste it. When another skill disagrees with the guide, the guide wins.

## Fixed numbers

792 frames (0000-0791). Scroll length is the "roomier" pacing, 3,250 vh plus 100 vh for the sticky screen, chosen by the user on 23 Dec 2026 over the guide's 2,500 vh. Frame numbers are unchanged; both tables are in `scrollFilm.config.ts`. The vh column below is the guide's original.

| Ch | Frames | vh | Content | Made with |
|---|---|---|---|---|
| 0 | 0-71 | 200 | Tap Buy Now, dive through the screen | 3D |
| 1 | 72-203 | 400 | Three fields, three farmers | Live action |
| 2 | 204-287 | 250 | Weighbridge, road, map | Live action, 2.5D |
| 3 | 288-419 | 400 | Mill, seven katoris (hold 376-405) | Live action |
| 4 | 420-515 | 300 | Lab | Live action, 3D tubes |
| 5 | 516-587 | 200 | Tube to pouch | 3D simulation |
| 6 | 588-707 | 400 | Pouch 360 degrees, pins at 600 and 645 | 3D |
| 7 | 708-791 | 250 | Delivery, door | Live action, 3D light |
| 8 | holds 791 | 100 | End slate | HTML only |

- Always load key frames 0, 71, 203, 287, 419, 515, 587, 600, 645, 707, 791.
- Desktop 1600x900 WebP q72, all frames. Mobile 720x1280 WebP q68, even frames plus key frames. Holds (376-405, 600, 645, 791) at q82.
- Main subject moves about 16 px or less between neighbouring frames at 1600 px wide.
- Every overlay is timed in frame numbers in one `scrollFilm.config.ts`.

## Illustrated edition (chosen first, 23 Dec 2026)

The film is being made in the guide's Route B look: painted Mithila panels, drawn in code on the canvas, with no frames to download. The "Made with" column above is Route A.

- `art/mithila.ts` is the hand (double contour, kachni, motifs, `painted`), `art/figures.ts` the people, `art/scenery.ts` the props. Reuse these; do not draw a second style.
- Scenes change by ink first, then colour spreading (`painted`), not by fast camera moves.
- Large still parts go through `still`, which paints them once. Only people, animals, vehicles and grain are drawn every frame.
- Figures are types, not portraits, until a named person has signed consent.
- Real, not painted (user's decision, 24 Dec 2026): machines, scales, instruments, glassware, sacks and all raw material. No Mithila patterns on them. People, walls, borders, trees, vehicles and the packs stay painted.
- The real things are Blender renders. Models: `apps/web/scripts/film-models/` (`grains.py`, `machines.py`, `lab.py`; `post.py` packs them into sheets and writes `art/real-map.ts`). Sheets: `apps/web/public/film/*.webp`, each with an `-ink` version for scenes that start as line drawings. Draw them with `real()` in `art/real.ts`; grain with `bit`, `heap`, `pile`, `column` and `stream` in `art/grains.ts`.
- Any cached picture that contains a render needs `sheetTag()` in its key, or it keeps the plain stand-in.
- Do not credit or imply a Mithila artist until one has made or approved the art.
- All chapters (0-791) are painted. The pack front in `art/pouch.ts` is a stand-in until the real pack picture has loaded.
- `art/index.ts` holds `SCENE_FRAMES`, the frames that between them use every cached still picture. Add one when a scene gains a new `still`, `stamp` or `plate`.
- Words must be drawn live or in a `stamp`, never in a `still`: stills are not redrawn when the fonts arrive.

## Rules that generic skills get wrong here

- Draw an image sequence to a canvas. Never scrub `video.currentTime`.
- Do not resample to fewer frames or crossfade neighbours. Holds and joins must land on exact frames.
- Phones get the film too, from a separate 9:16 render that is not a centre crop.
- No hard cuts. Each chapter's last frame leads into the next chapter's first; match camera speed as well as position.
- Prices, ratings, lab values and captions are HTML over the canvas in English and Hindi, never baked into frames.
- `prefers-reduced-motion` gets nine stacked stills with their HTML. Keep a "Skip the film" link.
- AI-generated video or people are for the animatic and mood tests only, never the published film.

## Which skill for which job

| Job | Skill |
|---|---|
| Scroll engine, scrub, refresh | `gsap-scrolltrigger`, `gsap-react`, `scroll-scrubbed-visual-sequence` |
| Overlay motion | `gsap-core`, `gsap-timeline` |
| Illustrated Mithila edition (SVG lines, morphs, paths) | `gsap-plugins`, `gsap-timeline` |
| Any Blender job: start here | `blender-core`, `blender-scene-setup` |
| Phone and pouch models | `blender-hardsurface-modeling`, `blender-pbr-materials` |
| Grain fall | `blender-simulation`, `blender-geometry-nodes` |
| Pouch turn (4 degrees a frame), door light | `blender-lighting-lookdev`, `blender-camera-framing` |
| Match live plates | `blender-video-editing` (camera tracking), `blender-compositing` |
| Render and check | `blender-rendering`, `blender-asset-qa` |
| Load speed, frame rate, access | `core-web-vitals`, `performance`, `gsap-performance`, `accessibility` |

The turntable tool orbits the camera by default. The guide wants a locked camera and a turning pouch, so parent the pouch to its own pivot.

## Data already in apps/web

- Page data: `getHomePageData()` in `src/core/api/public-api.ts`.
- Pouch pins: `PACK_CALLOUTS` in `src/features/packaging/packaging.data.ts`, 16 entries with side, x/y and EN/HI text. Recheck x/y against the rendered hold frames.
- Map: `src/features/service-areas/BiharJharkhandMap.tsx`. Lab: `src/features/lab-reports/BatchReportView.tsx`.
- Languages: `useLocale()` in `src/core/i18n/locale-provider.tsx`. Colours and fonts: theme tokens in `src/app/globals.css`.
- GI gate: `GI_AUTHORISED` in `src/core/config/site.ts`.

Gaps to close before wiring overlays:

- `getHomePageData()` silently returns `FALLBACK_*` data when the API is empty or down. The film must hide an overlay rather than present fallback reviews, counts or lab values as live.
- `PublicFarmerStory` has no consent field, but person cards must disappear when consent is withdrawn.
- `PublicProductItem` has no review count, but stars need 20 or more real reviews per product.

## Check before calling a chapter done

1. Scrub slowly through its joins in both directions, then flick fast; the canvas must never go blank.
2. Test 360 px wide in English and Hindi, desktop, reduced motion, and a mid-range Android phone or its closest available stand-in. Say which devices were not tested.
3. Measure decoded memory. One 1600x900 frame is about 5.8 MB decoded, so a 132-frame chapter can reach about 760 MB. The guide's sample code frees old chapters only on phones and Save-Data; confirm desktop needs no limit.
4. Targets: first frame within 2.5 s on 4G, steady 60 fps scrubbing.
5. Run the guide's "Compliance and QA checklist", including banned words, GI wording, consent and lab values that match published reports.

# PROJECT_STATE

Live status of play.ionrook.com. Update after every phase.

## Done

### Phase 1: foundation + ARRIVAL
- Vite + plain JS modules. Deps: matter-js, gsap. Dev dep: vite.
- `src/core`: env flags (reel, reduced motion, touch, breakpoints, body caps), one rAF loop that sleeps when idle, font loader (Anybody preloaded, every other face fetched by the FontFace API when its chapter is near), unified pointer input (velocity, multi-touch, shake, device motion/tilt behind iOS permission), Web Audio synth (thud, tick, click, pop, squeak, boing, inflate, pluck via Karplus-Strong, whoosh, hum, melt, crack, synthesised glass), springs, letter type system (split, phone fit with canvas measureText + one DOM correction, home measurement, throttled transform + font-variation writes), chapter manager (lazy-loads chapter code, runs only the most visible chapter, colour wipe once per chapter, deep links), fixed UI (counter, mute, chapter counter, skip link, toast), custom cursor, reel ripple.
- `src/fx`: shared overlay canvas (draws only while something is alive), particles, ink drop, ghost-letter trail, scramble.
- ARRIVAL: fragments assemble with a 000 to 100 counter; touch a letter to knock it askew (counts as broken), fixes itself after 2.6s with "fixed it. again."; "tap to enter" unlocks sound and scrolls to GRAVITY.
- Fonts self-hosted, Latin subset, every requested axis confirmed through the Google Fonts API (Anybody wdth/wght, Shantell BNCE/INFM, Bricolage opsz/wdth/wght, Climate Crisis YEAR, Fraunces SOFT/WONK).

### Phase 2: strongest reels
- `src/core/physics.js`: shared matter-js rig. Letters are home / loose / returning; 120Hz substeps; cursor is a static circle walked along the pointer path each substep so it really shoves; grab + flick via constraint; impact squash (scale + real variable axis) with thuds pitched by size; auto rebuild after 3.4s of quiet with "fixed it. again."; body cap (60 phone / 140 laptop); "keepBody" letters for dominoes.
- GRAVITY (2, 3, 4, 10, 14 all done): proximity drop, cursor push, squash on impact (Anybody wdth), grab and flick, domino row of I's on the floor.
- RUBBER (7, 8, 11, 13 all done): drag stretch with volume preserved and rubbery resistance, wobbly snap-back, BNCE/INFM axes follow tension, tap to inflate then pop into particles and regrow, jelly wobble on hover/tap, pluckable ruled line (Karplus-Strong note picked by where you pull; mouse can strum it).
- DON'T PRESS: Voronoi cracks spread in signal red from the press point with a short shake, then shards (pre-rendered per shard) fall with matter-js, released outward from the impact; counter adds one per shard; page swaps to the ending behind the glass.
- ENDING: serif line, IONROOK mark, Start a project / Play again (resets every chapter, back to top), credits.

### Phase 3: MAGNET
- MAGNET (5, 6, 9, 17 all done): springs, no physics engine. Letters lean in and nearly stick when close, spring home when the pointer leaves; Shift / right-click / two fingers push them away; fish-eye on real axes (wght up at the lens, wdth + opsz squeezed in the ring) plus scale; hold the mouse still 340ms (phone: one finger still 480ms) for a black hole that drifts after the pointer, spirals the word in (counts each swallowed letter) and spits it back out on release.
- Phone gesture note: the brief maps both repel and black hole to "two fingers". They can not share a gesture, so on touch: two fingers = repel, one finger held still = black hole (mirrors "hold the mouse button" on desktop).
- Fix: input events now wake the sleeping frame loop on touch devices too.

### Phase 4: CHAOS + WORLD
- CHAOS (15, 16, 20, 21, 22 all done): double click / double tap explodes from the tap point, slow regather (soft return springs); long-press melts through the real YEAR axis 1979 to 2048 plus the goo filter and a sag, refreezes on release; mouse shake or device shake scatters; keyboard (phone: "type" button + hidden input) drops letters into the pile, capped and cleared on rebuild; scroll warp skews and stretches every headline with scroll speed (gsap ScrollTrigger velocity, elastic spring back).
- WORLD (12, 18, 19, 27 all done): each letter is a matter-js pendulum on its own SVG string, staggered lengths; moon flips gravity; mouse x (phone: tilt) leans gravity; drag empty space to spin the stage, gravity stays screen-down so letters re-find down; Fraunces SOFT / WONK follow swing speed; letters collide and clack; after a quiet spell gravity, spin and moon reset with "fixed it. again."
- iOS-only "enable shake" / "enable tilt" buttons (Chrome exposes the same API but needs no prompt, so it is hidden there).
- Fixes: [hidden] beats author display rules; fallen letters never block buttons.

### Phase 5: accessibility, reduced motion, performance, QA
- Keyboard play: Tab reaches each chapter's word (visible focus ring in the text colour, 3:1 on both grounds); Enter or Space breaks it the way that chapter does (arrival knocks a letter, gravity drops the word, rubber inflates, magnet opens a black hole and spits, chaos explodes, world flings). Described by a hidden line for screen readers.
- Buttons all carry labels; counter no longer announces every break (too noisy for screen readers).
- Reduced motion: no assembly, no wipe, no shake or scroll warp, springs settle instantly, glass skips straight to the ending. Fixed a real bug found here: the old blanket 1ms transition made font-size transition too, so every headline was measured at the wrong size. Transitions are now off under reduced motion.
- Fixed: re-layout (phone URL bar resize) measured against widths locked by the previous pass.
- Shantell Sans trimmed from 174 KB to 92.5 KB (SPAC pinned, weight 400 to 800, BNCE and INFM kept). Contextual alternates were dropped in the trim.
- Lighthouse mobile on the production build: performance 94 to 98 across three clean runs, accessibility 100, best practices 100, SEO 100 after adding robots.txt (was 92 without it). LCP 2.5s, CLS 0.04, TBT 150ms. Entry bundle 55 KB gzip; matter-js loads only with the physics chapters (26 KB gzip).
- Responsive QA at 390x844, 768x1024, 1440x900 and 1920x1080: no horizontal overflow, no console errors, every chapter reviewed by screenshot. Hints now wrap without orphans.

### Phase 6: deploy setup
- vercel.json: Vite build to dist, long cache on hashed assets, 30-day cache on fonts, basic security headers.
- README: how to run, how to test on a phone, reel links, step-by-step deploy to play.ionrook.com on Vercel.
- public/og.png: a real 1200x630 placeholder share card set in the site's own type, so links don't preview broken before the final image exists.

## Next
- All six phases are done. Open items are Mahi's: final OG image, IONROOK favicon, push to GitHub, connect Vercel, add the play CNAME, test on a real phone (see README).

## Known issues / decisions
- Accent contrast: Tomato on Bone (2.7:1) and Copper on Ink/Bone (4.1 / 3.7:1) fail AA for small text, so hint text stays Ink/Bone in ARRIVAL, GRAVITY, WORLD, ENDING with the accent as an underline. Touched headline letters still turn accent (large, transient).
- OG image (public/og.png) and favicon (public/favicon.svg) are placeholders to replace.
- Glass break is synthesised with Web Audio; no CC0 sample was downloaded.
- Phone gestures: two fingers = repel, one finger held still = black hole (the brief gave both to two fingers).

## QA tooling
- Screenshots via puppeteer-core driving local Chrome (kept outside the repo).

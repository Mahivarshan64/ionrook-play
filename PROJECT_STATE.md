# PROJECT_STATE

Live status of play.ionrook.com. Update after every phase.

## Done

### Phase 1: foundation + ARRIVAL
- Vite + plain JS modules. Deps: matter-js, gsap. Dev dep: vite.
- `src/core`: env flags (reel, reduced motion, touch, breakpoints, body caps), one rAF loop that sleeps when idle, font loader (Anybody preloaded, every other face fetched by the FontFace API when its chapter is near), unified pointer input (velocity, multi-touch, shake, device motion/tilt behind iOS permission), Web Audio synth (thud, tick, click, pop, squeak, boing, inflate, pluck via Karplus-Strong, whoosh, hum, melt, crack, synthesised glass), springs, letter type system (split, phone fit with canvas measureText + one DOM correction, home measurement, throttled transform + font-variation writes), chapter manager (lazy-loads chapter code, runs only the most visible chapter, colour wipe once per chapter, deep links), fixed UI (counter, mute, chapter counter, skip link, toast), custom cursor, reel ripple.
- `src/fx`: shared overlay canvas (draws only while something is alive), particles, ink drop, ghost-letter trail, scramble.
- ARRIVAL: fragments assemble with a 000 to 100 counter; touch a letter to knock it askew (counts as broken), fixes itself after 2.6s with "fixed it. again."; "tap to enter" unlocks sound and scrolls to GRAVITY.
- Fonts self-hosted, Latin subset, every requested axis confirmed through the Google Fonts API (Anybody wdth/wght, Shantell BNCE/INFM, Bricolage opsz/wdth/wght, Climate Crisis YEAR, Fraunces SOFT/WONK).

## Next
- Phase 2: gravity drop + cursor push, rubber stretch + inflate/pop, don't press + shatter, ending.

## Known issues / decisions
- Accent contrast: Tomato on Bone (2.7:1) and Copper on Ink/Bone (4.1 / 3.7:1) fail AA for small text, so hint text stays Ink/Bone in ARRIVAL, GRAVITY, WORLD, ENDING with the accent as an underline. Touched headline letters still turn accent (large, transient).
- Shantell Sans file is 174 KB (all four axes). Candidate for axis-trimming in the performance pass.
- OG image and favicon are placeholders.

## QA tooling
- Screenshots via puppeteer-core driving local Chrome (kept outside the repo).

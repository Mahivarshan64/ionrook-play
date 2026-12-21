# play.ionrook.com — permanent brief

This file is the permanent brief for this repo. Read it, then read PROJECT_STATE.md for where the build stands.

## After the build (read first)

All six phases in Step 9 are done and committed (2026-12-18). Do not rebuild or re-scaffold anything. Step 1 (folder, git, installs) and the phase-by-phase instructions are history. New work starts from section 7 of PROJECT_STATE.md.

Where the build deliberately differs from the brief below (full reasons in PROJECT_STATE.md, section 4):
- **Phone gestures (Step 2, MAGNET):** two fingers = repel; one finger held still = black hole. The brief gave both to two fingers.
- **Hint text colour (Step 3):** in ARRIVAL, GRAVITY, WORLD and ENDING, hints use the text colour with the accent as an underline. Tomato and Copper fail WCAG AA for small text.
- **Shantell Sans (Step 4):** trimmed to weight 400 to 800 with SPAC pinned. Keep the descriptor in src/core/fonts.js in step with the file.
- **Glass (Step 6):** synthesised with Web Audio; no sample file.
- **Tilt and shake buttons (Step 5):** shown only on iOS touch devices, the only place a permission prompt is needed.
- **Reduced motion:** uses `transition: none`, never a blanket duration (that breaks headline measuring).

Toy-box pass (2026-12-18), also done and committed:
- Audit of the 28, with fixes: frame-loop doubling, scramble on touch, long-press hardening.
- 40 finds with toasts, a found counter, rotating hints and an ending verdict.
- Two new chapters, SATISFYING (29 to 32) and BAD WEBSITE (33 to 37).
- Secrets 38 to 40.
- Per-toy deep links.

See PROJECT_STATE.md sections 1b to 1e. The interaction list below now runs 1 to 40.

Object layer + scroll story (2026-12-19, done and committed): a travelling rook, real-object props per chapter (`src/objects/`), a scroll-story scene in every gap between chapters with the next chapter's objects floating in it (`src/scroll/`), and 13 new finds (41 to 53, so the total is 53). Images: masters in `art/objects/` (git-ignored), `npm run objects` builds `public/objects/*.webp|png` and `src/objects/shapes.json`. Status and decisions: PROJECT_STATE.md section 1f.

v3 polish pass (2026-12-20, in progress: parts 1 to 7 done, part 8 next; one commit per part): bugs, animation polish, a form that answers back, squishy toys, unlocks, a share card, copy, final QA. Rules it added:
- HUD safe zones (each HUD element's box plus 21px, `src/core/safe.js`): nothing rests over them.
- Toasts stack at top centre, at most 2.
- The rebuild line rotates (`rebuilt()` in `src/core/ui.js`).
- Only the visitor's own throws knock letters out of a word. The dominoes stay frozen until the visitor's hand arrives.
- Toys for GRAVITY, RUBBER and CHAOS live in a `.tray` right after the chapter (`src/core/trays.js`), never inside it. Canvas toys share `src/toys/kit.js`; their canvases are `touch-action: pan-y` and only a press the toy takes stops the scroll.
- Finds now total 72 (Part 4 added 57 to 71, Part 6 added 72 `share`). The slime's settings live in localStorage `ionrook-play-slime`.
- Unlocks (`src/core/unlocks.js`): 10 finds chaos mode, 25 the golden rook, 40 the room (`?ch=room`), all: copper pulse + letter confetti. The chaos toggle is a HUD element (in `safe.js`).
- The share card (`src/fx/mess.js`, lazy, from the ending's "Save my mess") is drawn on the visitor's screen and never uploaded.
- Copy: find names are dry sentences about what you just did; hints keep the instruction first, joke second. The brief's own lines never change.
- Status, the bug table and deviations: PROJECT_STATE.md section 1g.

The commit author email is already set in this repo's git config. Never push; Mahi pushes.

---

You are building play.ionrook.com, a playable typography site for IONROOK, a premium web design and automation studio ("We build systems that sell"). The site exists to go viral as Instagram reels: one reel per interaction, viewers comment PLAY, get the link by DM, play with it, then see IONROOK's offer at the end. It must be funny, satisfying to touch, and look studio-made. Nothing about it can look like a template.

========================================
STEP 0 — SKILLS (do this before anything else)
========================================
List every skill available to you. Load and follow all that apply to this job, at minimum:
- honesty
- developer
- frontend-design
- design-taste-frontend
- design-motion-principles
- ui-ux-pro-max (if installed)
- frontend-anti-slop-design-engine (if installed)
- ionrook-brand-voice (for every word of copy on the site)
- any other skill whose description covers web build, motion, performance, accessibility or copy.
If a skill in this list is not installed, say so in one line and carry on.
Where a skill's default stack (React, Tailwind, Framer Motion) conflicts with this brief, THIS BRIEF WINS: the stack below is fixed. Keep the skills' design, motion, accessibility and anti-slop rules.

========================================
STEP 1 — PROJECT SETUP
========================================
- Create a NEW folder: C:\Users\mahiv\Desktop\MY WEB\ionrook-play. Never touch the existing "IONROOK DEPLOY" folder or ionrook.com.
- Stack: Vite + plain HTML, CSS and JavaScript (ES modules). No framework. Libraries: matter-js (physics), gsap + ScrollTrigger (timelines, scroll). Check package.json, install what's missing, and tell me the command you ran.
- git init. Set the commit author email for this repo to 220054724+Mahivarshan64@users.noreply.github.com. Commit after every phase with messages like "phase 1: gravity + rubber". Do NOT push; I push myself.
- Copy this entire prompt into ionrook-play/CLAUDE.md as the permanent brief, so every future chat reads it automatically.
- Create ionrook-play/PROJECT_STATE.md and keep it updated after every phase (what's done, what's next, known issues).
- Structure (modules, no giant files):
  /src/core      -> physics world, input (mouse + touch + pointer), sound engine, fonts loader, chapter manager, reduced-motion, reel mode
  /src/chapters  -> one file per chapter
  /src/fx        -> particles, ink, trail, shatter, scramble, goo filter
  /src/styles    -> tokens.css (colours, type scale, spacing), base.css, chapters.css
  vercel.json for deploy (static Vite build, output "dist").

========================================
STEP 2 — THE CONCEPT
========================================
Name: DON'T TOUCH ANYTHING.
One continuous scroll in chapters. Every chapter has one giant headline word made of real, individual letters you can break. Whatever you break rebuilds itself after a few seconds, so the page is always playable. A counter at the top counts "things you broke".

Chapters and interactions (numbers match my build plan):
1. ARRIVAL (1): "DON'T TOUCH ANYTHING" assembles from flying letter fragments, counter ticks 000 to 100. Hint: "tap to enter" (this also turns sound on).
2. GRAVITY (2, 3, 4, 10, 14): letters fall loose when the cursor/finger comes near, bounce, pile up, squash on impact; the cursor is a solid body that shoves them; grab and flick to throw; a domino row topples.
3. RUBBER (7, 8, 11, 13): drag a letter and it stretches like rubber then snaps back with a wobble; tap repeatedly to inflate it until it pops into particles; jelly wobble on hover/tap; pluck a ruled line that twangs with a matching note.
4. MAGNET (5, 6, 9, 17): letters cling to the cursor and spring home; hold Shift/right-click (phone: two-finger hold) to repel; fish-eye bulge under the cursor; hold the button (phone: hold two fingers) for a black hole that swallows letters and spits them back.
5. CHAOS (15, 16, 20, 21, 22): double-click/tap to explode a word that slowly regathers; long-press to melt it; shake the mouse (phone: shake the device) to scatter; type on the keyboard (phone: on-screen "type" button) and your letters rain into the pile; scroll fast and text stretches and skews with speed.
6. WORLD (12, 18, 19, 27): words hang on strings and swing; a moon button flips gravity; mouse position (phone: tilt) tilts gravity; drag the background to spin the whole stage.
7. SATISFYING (29, 30, 31, 32), added in the toy-box pass: bubble wrap of IONROOK letters (pop, drag to pop a row, refills); a word that dissolves into cellular sand and reassembles; a slime blob (spring mesh) to poke, squish and pull; a word hanging from three ropes you swipe to cut, which crashes and squashes. Hint: "you've earned this."
8. BAD WEBSITE (33, 34, 35, 36, 37), added in the toy-box pass: a cookie banner whose Accept runs away ("fine. accepted."); SUBSCRIBE / 50% OFF popup whack-a-mole with a kill counter; a loader you spin by hand until the page "loads"; a modal whose X shrinks on every miss and explodes when hit; an endless form you blast through with Enter. Ends on "we build the opposite." (Instrument Serif italic). Hint: "every website you hate, in one place."
9. DON'T PRESS (28): one red button alone on the page. Pressing it cracks the screen from that point, then it shatters into falling glass (Voronoi shards with physics).
10. BEHIND THE GLASS: "We build websites people can't stop touching." IONROOK, "We build systems that sell." Buttons: "Start a project" -> https://ionrook.com/contact and "Play again". Small credits.
Across all chapters: colour wipe on chapter change (23), ink drop on empty space (24), scramble on menu words (25), echo trail of ghost letters behind the cursor (26).
Secrets (toy-box pass): Konami code, or tapping the IONROOK name 7 times on phone, turns every letter into a bouncing ball for 10 seconds (38); 20 seconds idle and the letters fall asleep, droop and snore, and any move wakes them with a jolt (39); three hard shakes in a row trigger earthquake mode: the page shakes and everything falls (40).
Finds (toy-box pass): every interaction 1 to 40 is a "find". "found N of 40" sits next to the broken counter, a toast names each new find, each chapter rotates a hint for one unfound interaction, and the ending reads the count (under 10 "you barely touched it.", 10 to 30 "not bad.", all "you touched everything. we should talk.").

========================================
STEP 3 — COLOUR (strict)
========================================
Base, always: Ink #16130F (warm off-black, never pure #000) and Bone #EDE8DF.
Each chapter gets ONE accent. Never show two accents on screen at the same time. This keeps it bold and toy-like, not a rainbow.
| Chapter     | Background | Text | Accent                |
| ARRIVAL     | Ink        | Bone | Copper  #B5603A        |
| GRAVITY     | Bone       | Ink  | Tomato  #FF4A2B        |
| RUBBER      | Ink        | Bone | Bubblegum #FF7EB6      |
| MAGNET      | Bone       | Ink  | Cobalt  #2D4BFF        |
| CHAOS       | Ink        | Bone | Butter  #FFD02E        |
| WORLD       | Bone       | Ink  | Tomato  #FF4A2B        |
| SATISFYING  | Ink        | Bone | Butter  #FFD02E        |
| BAD WEBSITE | Bone       | Ink  | Tomato  #FF4A2B        |
| DON'T PRESS | Ink        | Bone | Signal red #FF2E1F (the button and the crack only) |
| ENDING      | Bone       | Ink  | Copper  #B5603A (back to the IONROOK brand) |
Rules: no gradients, no glows, no neon, no purple. Accent goes on the letter being touched, the cursor ring, hints, and particles. All tokens live in tokens.css as CSS variables and switch per chapter. Check text contrast (WCAG AA) for every pairing.

========================================
STEP 4 — TYPE (each chapter gets a face that matches its physics)
========================================
All free Google Fonts. Self-host the woff2 files (subset to Latin), preload only the arrival font, lazy-load the rest per chapter, font-display: swap. Before using a variable axis, confirm the font actually ships it; if not, tell me and pick the nearest alternative.
| Use                         | Font                        | Why / axes to use |
| ARRIVAL + GRAVITY letters   | Anybody (variable)          | wdth 50–150, wght 100–900: squash on impact, heavy blocks that fall |
| RUBBER letters              | Shantell Sans (variable)    | BNCE (bounce) and INFM axes animate the jelly and rubber; it's naturally funny |
| MAGNET letters              | Bricolage Grotesque (variable) | wdth, wght, opsz drive the fish-eye bulge |
| CHAOS letters               | Climate Crisis (variable)   | YEAR axis literally melts the letters: use it for the melt interaction |
| WORLD letters               | Fraunces (variable)         | SOFT and WONK axes make hanging words wobbly and silly |
| DON'T PRESS + ending line   | Instrument Serif italic + Anybody | same serif as ionrook.com so the ending reads as IONROOK |
| Hints, counter, small copy  | Shantell Sans, 14–16px, sentence case | handwritten and cheeky; never all-caps labels |

Type scale (fluid, use clamp):
- Chapter headline word: laptop clamp(6rem, 17vw, 22rem); phone: one word per line, sized so the longest word fills 92% of the screen width (measure with canvas measureText and set font-size per word, recalculated on resize).
- Ending line: clamp(2.25rem, 6vw, 5.5rem), Instrument Serif italic.
- Hints: 14px phone, 16px laptop. Body copy max 60 characters per line.
Big type is the whole design. No images, no icons except the moon and the mute toggle (inline SVG), no emojis anywhere.

========================================
STEP 5 — RESPONSIVE PLAN (design each size on purpose)
========================================
Breakpoints: phone < 640px, tablet 640–1023px, laptop 1024–1439px, large >= 1440px.
- PHONE is the main target because reels are screen-recorded on a phone. Design phone first.
  - Full-height chapters use min-height: 100dvh (never 100vh).
  - Reel safe area: keep every interaction and headline inside the middle area; nothing important in the top 12% or bottom 20% (Instagram covers those).
  - Touch targets at least 48px. Every mouse interaction has a touch version (see Step 2). Ask for motion/orientation permission on iOS with a small "enable tilt" button only in WORLD and CHAOS.
  - Physics caps: max 60 letter bodies on phone, 140 on laptop. devicePixelRatio capped at 2.
- TABLET: phone layout with larger type; two-finger gestures supported.
- LAPTOP and LARGE: headline words can run edge to edge and bleed off one side on purpose (asymmetric, not centred every time). Custom cursor: small accent dot that grows into a ring over anything playable (this is part of the brand, keep it), hidden on touch devices.
- Test at 390x844, 768x1024, 1440x900 and 1920x1080. If you can take screenshots, review them and fix anything off; if you can't, give me a checklist of what to look at.

========================================
STEP 6 — MOTION AND SOUND
========================================
- Physics must feel heavy and real (mass, friction, restitution tuned per chapter). No floaty default easing; springs everywhere a thing returns home.
- Only the active chapter's physics world runs. Pause offscreen chapters with IntersectionObserver. Animate transform and opacity only. Target a steady 60fps on a mid-range Android phone.
- prefers-reduced-motion: no auto motion, letters still react to touch but settle instantly; no shake or scroll warp.
- Sound: off until the first tap (browser rule), mute toggle top-right, remembered in localStorage (wrapped in try/catch). Generate pops, thuds, twangs, plucks and clicks with the Web Audio API; pitch follows size (big letters thud low, small ones tick high). One CC0 glass-break sample for the shatter; if you can't download it, synthesise a glass sound and tell me.

========================================
STEP 7 — COPY (load ionrook-brand-voice; dry and funny, never hype)
========================================
Use these lines (sentence case):
- Arrival hint: "you're going to touch it, aren't you."
- GRAVITY: "it was fine until you showed up."
- RUBBER: "pull. harder."
- MAGNET: "it likes you."
- CHAOS: "go on. make a mess."
- WORLD: "tilt your phone. we dare you."
- DON'T PRESS: "seriously. don't."
- After it rebuilds: "fixed it. again."
- Counter: "things you broke: 0"
- Ending: "We build websites people can't stop touching." then "IONROOK. We build systems that sell."
No exclamation marks. No emojis.

========================================
STEP 8 — REEL TOOLS (important for content)
========================================
- Deep links to jump straight to a chapter for recording: ?ch=gravity, ?ch=rubber, ?ch=magnet, ?ch=chaos, ?ch=world, ?ch=satisfying, ?ch=bad, ?ch=press, ?ch=end. Add &fresh=1 to start from zero finds.
- Reel mode: ?reel=1 hides the counter, chapter number and skip link, and shows a soft visible ripple wherever a finger touches, so viewers can see the taps in the recording.
- A thin chapter counter bottom-left and a "skip to the button" link bottom-right (hidden in reel mode).
- Meta tags: title "Don't touch anything | IONROOK", description, Open Graph image placeholder (1200x630, tell me to replace it), favicon from the IONROOK logo if I give it to you, otherwise a placeholder.

========================================
STEP 9 — BUILD ORDER (work phase by phase)
========================================
Phase 1: setup, tokens, fonts, type system, input system, sound engine, chapter manager, reel tools, ARRIVAL.
Phase 2: the strongest reels first: Gravity drop (2), Cursor push (3), Rubber stretch (7), Inflate and pop (8), Don't press + shatter (28) and the ending.
Phase 3: the rest of GRAVITY, RUBBER, MAGNET.
Phase 4: CHAOS and WORLD.
Phase 5: cross-chapter effects (23–26), reduced motion, accessibility (keyboard focus visible, aria labels on buttons), performance pass, Lighthouse check (aim 90+ performance on mobile), responsive QA at all four sizes.
Phase 6: vercel.json, README with "how to run" and "how to deploy to play.ionrook.com on Vercel" in plain steps.

After EACH phase: run it locally (npm run dev), fix errors, commit, update PROJECT_STATE.md, then continue to the next phase without waiting for me.
If you are running low on context at any point: stop at a clean spot, commit, update PROJECT_STATE.md with exactly where you stopped and what's next, and tell me.
When everything is done: tell me in short bullets what works, what to test on my phone, anything you couldn't do, and the exact command to run it.

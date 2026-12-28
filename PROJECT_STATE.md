# PROJECT_STATE

Handoff file for play.ionrook.com ("Don't touch anything"). It is enough to continue with no other context. CLAUDE.md is the original brief. This file says what was actually built, and where and why the build differs from the brief.

Last updated: 2026-12-21. All six build phases, the toy-box pass and the object layer + scroll story are done and committed. The v3 polish pass (section 1g) is in progress: parts 1 to 7 are done, and part 8 (final QA) is next. Finds total: 89 (v4.1). Nothing has been pushed; Mahi pushes.

---

## 0. v4 (2026-12-28, done outside Claude Code, read this first)

Built and tested in a headless browser at 390, 1280 to 1920 wide. Not yet tried on a real phone. Not pushed by the builder; Mahi pushes.

- **Two new 3D chapters**, now 12 in total. `YOURS` (`src/chapters/yours.js`, after RUBBER): any word as inflated balloons on strings. `THE BOARD` (`src/chapters/board.js`, after BAD WEBSITE): chess played as bowling, cannon-es physics.
- `src/gl/`: `gl.js` = the one shared WebGL renderer (moves between hosts, lowers its resolution on slow phones), `inflate.js` = glyph outline to balloon mesh, `pieces.js` = lathe chess pieces, `endrook.js` = the big rook on the last page (laptop only), `glyphs.json` made by `scripts/glyphs.py`.
- **Name link:** `?word=mahi` opens on the balloons with that word (max 14, A to Z and 0 to 9). Add `&reel=1` to film it without the form.
- **Lines to play in the gaps** (`src/scroll/lines.js`): harp, needles, orbits, curtain. Gaps are 84svh, 74svh on phone.
- **The path** (`src/core/path.js`): cord on the right edge, a bead per chapter, tap to jump. The label bottom-left now says what is next.
- **Slime:** the rook is gone from it. It has googly eyes; find `rescue` became `eye`. In SATISFYING the rook stands under the headline.
- **Fixed:** toasts (one at a time, bottom of the screen on phone, none in reel mode; `?toasts=1` brings them back), filming one toy hides its neighbours, dragging never selects text, HUD labels have their own ground, the domino row stays frozen until the visitor comes near it, GRAVITY and MAGNET no longer cut off on laptop, deep links re-land while toys above them load.
- **Ending:** WhatsApp button first, then ionrook.com, @ionrook, play again, save my mess. Real favicon.
- Finds total: 83. All v4 styles are in `src/styles/v4.css`.
- **v4.1, the same night:** every flat canvas toy redrawn with light and depth (`src/toys/gloss.js`: jelly with the rook set in it, dough on a tray, stress ball, slinky and stairs, slingshot, rainbow pop-it, slime, HEAVY). Bubble wrap is real bubble wrap over a word (`src/toys/bubbles.js`). Two new toys in BAD WEBSITE: `volume.js` (see-saw volume, sets the real volume, resets to 80% when you scroll away) and `captcha.js`. Site-wide pranks in `src/fx/pranks.js`: the fly, the free-scroll limit, the peeking rook, the tab title. All can be dismissed, none run in reel mode or with reduced motion. To film or test one: `?fly=1`, `?limit=1`, `?peek=1`. Finds total: 89.
- Sections 1 onward describe v1 to v3; where they disagree with this section, this section wins.

---

## 1. Status at a glance

| Phase | State |
| --- | --- |
| 1 Setup, core systems, ARRIVAL | done |
| 2 Gravity drop, cursor push, rubber stretch, inflate/pop, don't press + shatter, ending | done |
| 3 Rest of GRAVITY, RUBBER, MAGNET | done |
| 4 CHAOS, WORLD | done |
| 5 Cross-chapter fx, reduced motion, a11y, performance, Lighthouse, responsive QA | done |
| 6 vercel.json, README | done |
| Toy box 1: audit of the 28 + fixes | done (2026-12-18) |
| Toy box 2: finds, counter, toasts, rotating hints, ending verdict | done |
| Toy box 3: SATISFYING + BAD WEBSITE (29 to 37) | done |
| Toy box 4: secrets (38 to 40) | done |
| Toy box 5: reel tools (new deep links, per-toy links, toasts in reel mode) | done |

Measured results:
- After the toy-box pass: Lighthouse mobile, production build:
  - Performance 100, accessibility 100, best practices 100, SEO 100.
  - LCP 1.5s, TBT 10ms, CLS 0.007.
  - Entry is 60 KB gzip. SATISFYING is a 5.9 KB lazy chunk, BAD WEBSITE 3.3 KB.
- Before the toy-box pass: Lighthouse on mobile, production build:
  - Performance 94 to 98 over three clean runs. One run that overlapped a build scored 60, which was noise.
  - Accessibility 100, best practices 100, SEO 100.
  - LCP about 2.1 to 2.5s, CLS 0.04, TBT 30 to 150ms.
- Bundle: the entry is 55 KB gzip and includes gsap + ScrollTrigger. matter-js is a separate lazy chunk of 26 KB gzip that loads only with the physics chapters.
- Screenshots at 390x844, 768x1024, 1440x900 and 1920x1080 show no horizontal overflow and no console errors in any chapter.

---

## 1g. v3 polish pass (2026-12-20, in progress)

The v3 brief has eight parts, done in order with one commit each: 1 bugs, 2 animation polish, 3 a form that answers back, 4 squishy toys, 5 unlocks, 6 a share card, 7 copy, 8 final QA. Each part is checked at 390x844, 768x1024 and 1440x900 before it is committed.

### Part 1: bugs (done)

| # | Bug | Status | Fix |
| --- | --- | --- | --- |
| 1 | Props, rook, letters and toys resting over the HUD | fixed | `src/core/safe.js`: each zone is the element's box plus 21px. Bottom zones are static blocks in every props stage; a block that only grazes the floor is skipped, because it acted as a step. Top zones push slow bodies down instead of blocking, because solid blocks caught everything dropping in. WORLD pushes its letters out in screen space. Prop homes and the rook's spot are pushed out of the zones. SATISFYING's top bubble row, RUBBER's ducks and balloon, CHAOS's corner letters, WORLD's rotated word and HEAVY's label are all clear. |
| 2 | Toasts | fixed | A stack at top centre (on phone, under the counter), at most 2, sliding in and out; `ui.announce(title, note)` is ready for unlocks. |
| 3 | Props falling into the next chapter, duplicate props | fixed | The floaters in each gap now show only in the middle of the gap (p 0.3 to 0.7) and no longer drop into the next chapter. Duplicates are removed; the three paperclips in MAGNET are the only intentional duplicate, labelled in `registry.js` and `scenes.js`. |
| 4 | GRAVITY to RUBBER zig-zag streaks | fixed | The whole GRAVITY chapter stretches like a rubber sheet on a spring, snaps, and RUBBER bounces in (`rubberStretch` in `src/scroll/scenes.js`). |
| 5 | HEAVY looked like icicles | rebuilt | `src/toys/rope.js`: a beam, three pegs, cream ropes with sag and sway, a solid word. Swipe to cut, with a snip mark; the third cut drops the word with a squash, then the ropes regrow. A demo swipe shows the gesture until the first cut. |
| 6 | Empty stretches in SATISFYING and BAD WEBSITE | fixed | Toys sit in rows: on laptop two per row at 61.8/38.2, alternating sides; no toy is taller than 0.75 of a screen. SATISFYING is about 2.5 screens, BAD WEBSITE about 3. |
| 7 | ARRIVAL fit; the rook on a letter | fixed | Each line is fitted to 92% of the width on every size. The rook stands on the O of DON'T (see the deviation below). |
| 8 | Phone layout | fixed | `--safe-top: max(12dvh, 84px)`, `--safe-bottom: max(20dvh, 84px)`. Chapters spread their content over the full height inside that area. |
| 9 | Finds audit | done, 53 of 53 | A driven browser at 1440x900 triggered every find: each fires once, with its toast and the counter. Flick and strike pass about two runs in three in the harness, because the script aims at a letter or ball that landed at random; by hand both work every time. The audit found the real bugs below. |

Real bugs the audit turned up, all fixed:
- **GRAVITY was wrecked on load.** Props and the rook dropping in fell through the word, and the loose letters toppled the dominoes before the visitor did anything. Now only throws by the visitor knock letters out (`src/objects/chapters/gravity.js`), and the dominoes are frozen until the visitor's hand first enters the chapter (`handIn` in `src/core/physics.js`).
- **The cursor passed through settled letters and props.** Matter never tests a static body against a sleeping one, and the rig's cursor is static. Anything that had settled for a second or two ignored the cursor, including the fallen letters the GRAVITY hint tells you to push. `wakeAlong` now wakes whatever the cursor sweeps each frame.
- **CHAOS** had the same problem as GRAVITY: the arriving rook knocked the word apart. Only the visitor's throws knock now.
- **Bowling-ball strike** was nearly impossible. Carrying the ball over the word dropped the letters by cursor proximity first. While a prop is held, only the prop knocks.
- **The balloon** floated off the top of RUBBER: it now stops under the HUD ceiling.
- **The loader** took about 10 seconds of hard spinning to load; a strong spin now takes 4 to 5.
- **The rubber stretch find** asked for nearly 3 letter-widths of pull, more than the screen allows for a big letter on laptop. It now asks for about 2.2.
- **The domino row** ended inside the skip link's zone; it now ends clear of it from 640px up. The rook's and the feather's spots are measured from the row, not guessed.
- **BAD WEBSITE props stood on the hint copy** on phone and tablet. Below 1024px the toys' head keeps a band for them under the copy.

QA tooling (not in the repo): puppeteer scripts in the session scratchpad drove every find. They are throwaway; the method is in this section.

### Part 2: animation polish (done)

- **Landing squash.** A prop squashes to about 1.1 x 0.9 on a hard landing and springs back in about 150ms, using the prop's existing squash spring (`src/objects/stage.js`). The impact sound was already scaled by impact.
- **Idle life.**
  - Props at rest breathe (about 1.4%, each out of step with the others) and sway very slightly.
  - After 5 seconds without a move or touch, the rook tilts one way, turns round, then tilts the other way. It stops the moment the visitor moves.
  - Only the active chapter animates, and none of it runs under reduced motion.
- **Chapter entrances** (`src/fx/entrance.js`), played the first time each chapter becomes active:

  | Chapter | Entrance |
  | --- | --- |
  | GRAVITY | the letters drop in, squash and thud |
  | RUBBER | the word stretches tall and bounces |
  | MAGNET | the letters fly in from whichever side the cursor is on |
  | CHAOS | the letters scramble |
  | WORLD | the word swings in from above |
  | SATISFYING | the letters pop like bubbles |
  | BAD WEBSITE | a fake progress bar stalls at 99%, then the page pops in |
  | DON'T PRESS | a slow, silent fade |

  The entrances use the individual translate, scale and rotate properties, so they don't clash with the physics transforms, and measuring is offset-based. The first touch in a chapter finishes its entrance. A letter knocked loose mid-flight jumps straight to its physics. None of them run under reduced motion.
- **Cursor states** (`src/core/cursor.js`):
  - a hand over any prop, which closes when you hold it;
  - scissors over HEAVY's ropes;
  - a squashed ring over squishy toys (`[data-cursor="squeeze"]`, the slime).

  Fine pointers only, as before.
- **Odometer counters** (`src/fx/odometer.js`): both numbers roll digit by digit. A screen reader gets the plain number; the strips are hidden from it.
- **Measured:** 60fps at idle on phone size in GRAVITY, RUBBER and SATISFYING, worst frame 17ms. No console errors in any chapter at 390x844 or 1440x900.

### Part 3: the form that answers back (done)

- **The brain** (`src/toys/formBrain.js`): rules only, front end, nothing kept past the visit and nothing sent anywhere.
  - Each answer is checked in this order: empty, keyboard mash, rude, digits, 40+ characters, a question or why/what/no, emoji, a repeat, a copy of the question, yes/ok, a real name, then generic. There are 12 generic replies, never the same one twice in a row.
  - A name is remembered and used later ("confirm {name}.", "{name}, are you sure you’re {name}?", "rate {name} out of 10", "is {name} a robot").
  - Two keyboard mashes switch it to a typing test ("i am a human"). Three "no"s make it give up and skip to the terms.
  - 10 to 14 questions, with a hard stop at 14.
- **The toy** (`src/toys/form.js`):
  - Replies appear in a typing bubble above the card: dots for 400ms, then the line.
  - At the end, a "submitted" recap reads back the name, honesty, typing speed and manners, with a "submit again" button.
- **New finds** (54 to 56; the total is now 56): `named` (the form knows your name now.), `mash` (keyboard smash. very human.), `gaveup` (the form gave up first.). Beating the form is the existing `form` find (37), renamed "form survivor. it’s been submitted."
- **Tested:** a driven run at 390x844 and 1440x900 went through the name, two mashes, the typing test, three "no"s and the recap. All four finds fired, with no console errors.

### Part 4: squishy toys (done)

Eight canvas toys and a slime upgrade, 15 new finds (57 to 71), so the total is **71**. Each toy uses only its chapter's accent, Ink and Bone, rebuilds itself, works with mouse and touch, has a keyboard path and a reduced-motion version, and runs only while on screen.

**Where they live: trays.** GRAVITY, RUBBER and CHAOS are physics chapters with HUD zones, a floor and loose letters, so their toys don't go inside them. Each gets a **tray**: a `.tray` element straight after the chapter, wearing its colours through `data-chapter`. `src/core/trays.js` loads a tray's toys when near (dynamic import) and runs them while visible. Scroll-story gaps now come after a chapter's tray (`src/scroll/gaps.js` stores `prev`, used by `scenes.js`). SATISFYING and BAD WEBSITE are toy chapters already; their new toys join `toyChapter`.

**Shared kit** (`src/toys/kit.js`): a canvas sized to its box at DPR up to 2, the palette read from CSS, a pointer helper with velocity, a particle cap (300 phone, 700 laptop), and try/catch storage.

**Touch and scrolling.** Tray canvases are nearly full width on phone, so they use `touch-action: pan-y`. A press the toy takes (on the slinky, the rook, the ball, the dough, the rook-shaped pop-it, the jelly) cancels the touch's scroll in `touchstart`; a press on empty canvas scrolls the page. Tested with emulated touch: an empty-canvas swipe scrolled 179px, a swipe on the dough scrolled 0.

| Toy | Where | How it works | Finds |
| --- | --- | --- | --- |
| slinky (`slinky.js`) | GRAVITY tray | Two ends and an arch of coils. Tap it (or drag it past the step) and it walks down four stairs end over end, waits, climbs back. Pull the top and let go fast for a boing. | 57 `slinky`, 58 `slinkyflick` |
| slingshot (`sling.js`) | RUBBER tray | Pull the rook back (dots show the path), release, it flies at the target. A three-quarter pull at 45 degrees lands on it at every size. The rook art gets a Bone outline, baked once, so it reads on Ink. | 61 `launch`, 62 `bullseye` |
| stress ball (`stress.js`) | RUBBER tray | A ring of points with shape matching. A press squashes it down onto the floor and dents it under the finger; it squints and grimaces. Ten squeezes in six seconds: "please." | 59 `squeeze`, 60 `please` |
| play-dough (`dough.js`) | CHAOS tray | Plastic, not springy: press on it to pull and smear, press beside it to dent; the outline is re-spaced, smoothed and pushed out to keep its area. "bake it" browns it, cracks it and hardens it (an oven hum while it bakes); "squash it", or 8s after baking, squashes it back to a lump. | 63 `sculpt`, 64 `bake` |
| pop-it (`popit.js`) | SATISFYING | A pop-it shaped like the rook, hex-packed bubbles. Tap or drag across to pop. Popping them all flips it by itself; "flip it" flips it any time and turns every bubble inside out. | 65 `popall`, 66 `flipit` (the button) |
| jelly (`jelly.js`) | SATISFYING | A lattice of points with side and diagonal springs, its bottom row on the plate. Grab and pull (limited, it's jelly), it wobbles back. A fast swipe cuts it at the column gap nearest the swipe (two cuts at most, never a one-column sliver); after 5s the halves slide back and heal. | 67 `jiggle`, 68 `slice` |
| slime upgrade (`slime.js`) | SATISFYING | Colour (butter, bone, ink: the chapter's three, keeping one accent), glitter specks that ride the blob, and a name (16 characters) floating above it. Kept in localStorage `ionrook-play-slime` as `{colour, glitter, name}`; Part 6 reads it for the share card. | 69 `slimename`, 70 `glitter` |
| "rate us" stars (`stars.js`) | BAD WEBSITE | DOM buttons. Stars 1 to 4 run up or down out of the row when the pointer comes near (or the moment a finger lands), inside their own band. Five stays put; it thanks you "for your honest review", then resets after 4s. | 71 `review` |

**Deep links:** `?ch=slinky`, `?ch=sling` (or `slingshot`), `?ch=stress` (or `stressball`), `?ch=dough` (or `playdough`), `?ch=popit` (or `pop-it`), `?ch=jelly`, `?ch=stars` (or `rate`), `?ch=slime`.

**Checked:**
- Every new find fired in a driven browser at 390x844 and 1440x900, and again under reduced motion at 390x844.
- Screenshots at 390, 768 and 1440 for every toy; no console errors.
- 60fps on phone size with each new toy on screen, worst frame 17ms.
- The old finds audit is still 53 of 53, the rook rescue from the slime included.
- Production build OK; the entry is 65 KB gzip (was 62). The toys are lazy chunks.

Fixed while building it:
- The slingshot fell short on phone.
- The stress ball squashed diagonally and floated above its shadow.
- The rook sat on top of the slime's new controls. The kit moved under the blob, and the slime now publishes its blob position (`data-blob`), which the rook's landing spot reads.
- Tracking the rook for the slime's name cost 60 to 130ms frames. The name now floats at a fixed height above the rook's room.

### Part 5: unlocks (done)

`src/core/unlocks.js`. Progress is the finds count itself. localStorage `ionrook-play-unlocks` (try/catch, cleared by `&fresh=1`) remembers which unlocks were already announced, so a returning visitor isn't told twice, and whether chaos mode is on. Four ticks after "found N of 71" fill with the accent, one per unlock; a screen reader hears ", N of 4 unlocks".

| At | Unlock | Toast |
| --- | --- | --- |
| 10 finds | **Chaos mode toggle** (`.ui-chaos`, a HUD safe zone). On laptop and tablet it sits under the sound button; on phone it sits under the counter, and the toasts and the chapter content (`--safe-top`) move down to clear it. While on, every props stage with its own engine tilts gravity up to about 50 degrees, to a new angle every 2.6 to 5s, and every prop's bounce goes up to at least 0.72. Under reduced motion only the bounce applies. Shared flag: `src/core/chaosmode.js`. | chaos mode unlocked. you did this. |
| 25 finds | **The golden rook** (a CSS filter on its image), with a spark trail of accent squares when it moves fast, in a chapter and between chapters. No sparks under reduced motion. | the rook respects you now. |
| 40 finds | **The room we don't talk about** (`src/fx/room.js`, lazy). A link in the ending's button row opens a dark room over the page; every prop on the site except the rook and the red button falls in at once. Grab and throw them; nothing goes home. "leave quietly" or Escape closes it, and focus returns to the link. `?ch=room` opens it directly, for recording. | there’s a room we don’t talk about. it’s on the last page. |
| all 71 | The ending already reads "you touched everything. we should talk."; now the primary button turns copper and pulses, and confetti of tiny letters (IONROOK, WE BUILD SYSTEMS THAT SELL) falls once a visit when the ending opens. No pulse and no confetti under reduced motion. | none: the ending says it |

**Checked** at 390x844 and 1440x900, and under reduced motion at 390x844. For each threshold, the test seeded finds one short of it, then fired one real find. Each time: the toast, the ticks, the toggle or the golden rook, the room (21 props in, closes on Escape), and the confetti with the pulsing copper button. No console errors. Build OK: the entry is 66.6 KB gzip, the room a 0.8 KB chunk.

### Part 6: the "MY MESS" share card (done)

`src/fx/mess.js`, lazy: the ending's "Save my mess" button loads it on first click. It draws a 1080x1920 PNG on a canvas, top to bottom:
- "I BROKE / {n} / THINGS" in Anybody 900, the number in the accent. {n} is this visit's broken counter.
- "found x of 72." and the ending's verdict for that count.
- The slime in its saved colour (and glitter), with its name above (or "unnamed slime"). The rook stands in it, gold once 25 finds are in; the plain rook gets a Bone outline so it reads on Ink.
- The three newest finds as tilted stickers with their numbers ("hm. nothing yet. suspicious." with none).
- "IONROOK." / "We build systems that sell." (Instrument Serif italic) / "play.ionrook.com" underlined.

One accent: butter when the slime is butter, otherwise the brand's copper. The sheet shows the picture with "save it" (a download link to the blob, `my-mess-ionrook.png`), "share it" (only where `navigator.canShare({files})` says yes: the Web Share sheet with the PNG) and "close". Escape closes; focus is trapped and returns to the button. Nothing is uploaded, and the sheet says so. Saving or a finished share is find **72 `share`**, so the total is **72**.

**Checked** at 390x844, 768x1024 and 1440x900: cards with 0, 12, 30 and 71 finds, each slime colour, with and without glitter. Nothing overlaps; the share find fires; Escape closes and focus returns; no console errors.

### Part 7: copy (done)

Every find name and hint is now in one voice: dry, short, sentence case, no exclamation marks. The brief's own lines stay exactly as they are (the chapter hints, "fixed it. again.", the counter and the ending): they were the floor, and they already hold it. Names that read like badges ("bulldozer", "domino theory") became sentences about what you just did. Bare instructions ("double click.") kept the instruction and gained a dry tail, so they still tell you what to do. Toy notes, the unlock toasts, the form's lines and the rotating rebuild line were already written in this voice in Parts 2 to 5, and stay. Toast and sticker widths hold: the longest name is still 39 characters.

**Find names changed (26).** A find's name is its toast, and its sticker on the share card.

| # | Before | After |
| --- | --- | --- |
| 2 | gravity’s enemy | it fell. you were standing right there. |
| 3 | bulldozer | pushing them while they’re down. |
| 4 | heavy landing | it hit the floor. the floor won. |
| 5 | it really does like you | it followed you. it’s attached now. |
| 6 | restraining order | pushed it away. it took it well. |
| 7 | rubber band menace | stretched it. it remembers. |
| 9 | looked closer | looked closer. it looked back. |
| 11 | jelly enthusiast | it wobbles. you checked. twice. |
| 12 | puppeteer | over the top. it’s dizzy now. |
| 13 | one-string orchestra | played the line. nobody clapped. |
| 14 | domino theory | knocked over every i. one push. |
| 15 | demolition expert | blew it up. it’s coming back slowly. |
| 17 | event horizon | made a black hole. they came back. |
| 19 | tilted | tilted the whole world. it noticed. |
| 22 | speed reader | scrolled so fast the words bent. |
| 23 | still scrolling | new chapter. same mess. |
| 24 | ink blot test | ink blot. we see a rook. |
| 25 | decoder ring | scrambled the small print. |
| 29 | professional popper | popped a whole row. no regrets. |
| 30 | sandcastle demolition | the word is sand now. thanks. |
| 32 | cut loose | cut all three ropes. it fell. |
| 33 | cookie catcher | caught the accept button. finally. |
| 34 | popup assassin | closed the popups. more are coming. |
| 36 | found the x. | hit the x. it didn’t survive. |
| 38 | cheat code | you know the code. of course you do. |
| 40 | seismic event | earthquake. you did that. |

**Hints changed (19).** The rotating line under each chapter's hint. Where two are given, it's mouse / touch.

| # | Before | After |
| --- | --- | --- |
| 2 | get close to a letter. / touch near a letter. | get close to a letter. closer. / put a finger near a letter. closer. |
| 3 | push the fallen ones around. / drag a finger through the pile. | push the pile around. it’s already down. / drag through the pile. it’s already down. |
| 5 | hover near the word. / rest a finger near the word. | hover near the word. let it follow you. / rest a finger near the word. let it follow. |
| 6 | hold shift. / use two fingers. | hold shift. it needs space. / two fingers. it needs space. |
| 8 | click one letter a lot. / tap one letter a lot. | click one letter. keep clicking. / tap one letter. keep tapping. |
| 9 | sweep across the whole word. / slide a finger across the whole word. | sweep across the whole word. slowly. / slide a finger across the whole word. slowly. |
| 10 | grab one and throw it. | grab one. throw it. we’ll wait. |
| 11 | hover over a few letters. / tap a few letters. | run the cursor over the letters. they wobble. / tap a few letters. they wobble. |
| 14 | knock over the row of i’s. | knock over the row of i’s. it’s asking for it. |
| 15 | double click. / double tap. | double click. it can take it. / double tap. it can take it. |
| 16 | try holding it. | hold it. long enough and it melts. |
| 18 | press the moon. | press the moon. see what happens. |
| 20 | shake the mouse. / shake your phone. | shake the mouse. like you mean it. / shake your phone. like you mean it. |
| 21 | type something. / press type. type something. | type something. anything. / press type. type anything. |
| 23 | keep scrolling. | keep scrolling. there’s more. |
| 24 | tap the empty space. | click the empty space. it won’t stay empty. / tap the empty space. it won’t stay empty. |
| 27 | drag the empty bits. | drag the empty bits. the whole thing turns. |
| 28 | there’s a button at the end. | there’s a button at the end. don’t. |
| 34 | smack the popups. | smack the popups. they deserve it. |

**Checked** at 390x844 and 1440x900 (GRAVITY, MAGNET, CHAOS, WORLD): the longer hints sit on one or two lines under the chapter hint and clear the props; no console errors.

### Where v3 stopped (2026-12-21), and exactly what's next

Parts 1 to 7 are committed (14123a7, 99e3196, 4329f4e, b31b808, 78204c6, 9a85308, then Part 7). Next is **Part 8**, checked at 390x844, 768x1024 and 1440x900 with screenshots, then committed, with this file and CLAUDE.md updated.

- **Part 8: final QA.**
  - Screenshot every chapter and every transition midpoint at 390x844 and 1440x900.
  - Trigger all finds.
  - Lighthouse mobile 85+, no console errors, 60fps.
  - Check the `?ch=heavy` and `?ch=slime` deep links (both already resolve through the TOYS map in `src/core/chapters.js`).
  - Mahi's final reply has three parts: the Part 1 bug table (above), the final finds total, and the 10 best reel moments with their `?ch=` links.

**QA method** (the scripts were throwaway, in the session scratchpad):
- puppeteer-core with the local Chrome, run against Mahi's own `npm run dev` on :5173.
- Wait about 4.5s after a deep link, because the rook lands around 3.3s.
- The broken and found counters are now odometers: read the number from `.n-found .sr-only`.
- A sweep across the dominoes must hit their upper third. Low pushes slide them; that's real physics.

### Deviations in v3, and why

- **The rook stands on the O of DON'T, not TOUCH.** TOUCH's O sits directly under DON'T's O: a rook dropped there lands on DON'T first, and standing on TOUCH's O would bury it inside DON'T.
- **Top HUD zones are soft, not solid.** On phone the top zones span nearly the full width, so solid blocks caught every prop and the rook dropping into a chapter. They push resting bodies down instead.
- **Floor-grazing bottom zones are skipped.** The floor already keeps things off the label; the block was a step that rolled the bowling ball into the dominoes.
- **The rook's GRAVITY landing no longer knocks letters out.** The gag cost the chapter its two best reels (the drop and the dominoes) before anyone touched it.
- **Part 4 toys for GRAVITY, RUBBER and CHAOS live in trays after those chapters, not inside them.** Inside, they would fight the headline's physics, the floor and the HUD zones.
- **The slime's colours are the chapter's three (butter, bone, ink), not a free palette.** One accent on screen at a time.
- **The pop-it is shaped like the rook,** not a plain hex board. Same hex grid, and it's ours.
- **Chaos mode tilts gravity only on stages with their own engine** (ARRIVAL, RUBBER, MAGNET, SATISFYING, BAD WEBSITE, DON'T PRESS, the ending, the room). GRAVITY, CHAOS and WORLD share their engine with the headline's letters and WORLD has its own gravity tools; there chaos mode only makes props bouncier.
- **The room link sits in the ending's button row,** not under it: below, it pushed the credits into the chapter label at 1440.
- **The share card's number is this visit's broken count,** as the counter shows it; nothing about breaking is stored between visits.
- **The flip find (`flipit`) is the button only.** The automatic flip after popping them all is part of `popall`, so the two finds stay different.

## 1f. Object layer + scroll story (2026-12-19, done)

Brief: real objects in every chapter, a rook that travels the whole site, and a transition in every gap between chapters. Work order Part 1 to Part 5.

Measured after Part 5 (production build, Lighthouse mobile, three runs): performance 90 (the cold first run), then 99 and 100. Accessibility, best practices and SEO 100. LCP 0.8 to 0.9s, CLS 0, TBT 0 to 110ms on the clean runs. The object layer and scenes load after the page's `load` event as their own chunks (objects 6.5 KB gzip, scenes 4.4 KB, plus about 2 to 6 KB per chapter's object setup), so the first paint is unchanged. Phone sweep at 390x844, every chapter and every gap at five progress points, plus a reduced-motion pass: no console errors.

**What each chapter got:**

| Chapter | Props (phone keeps the first two) | The rook | New finds |
| --- | --- | --- | --- |
| ARRIVAL | none | lands on the I of ANYTHING once the letters assemble | |
| GRAVITY | bowling ball, feather (flutters), apple | lands on the word and knocks letters loose (no credit to the visitor) | strike: the ball takes out four letters in 2.5s |
| RUBBER | rubber duck (squeaks), balloon (5 taps pops it), elastic band (flings harder) | bounces on the word like a trampoline, each bounce lower | duck, balloon |
| MAGNET | horseshoe magnet, paperclips (jump to the poles and stick) | leans toward your pointer | clips: drag the magnet into three clips |
| CHAOS | paint tube (tap: splats), rubber stamp (tap: MESS), mug (smashes) | typed letters aim at it | paint, stamp, buried (five typed letters on the rook) |
| WORLD | planet, paper plane (scroll fast: it takes off) | hangs from its own string | plane: catch it in the air |
| SATISFYING | slime jar, bubble-wrap roll (rolls in), sand timer (flips) | sinks into the slime | roll (tap it three times), rescue (pull the rook out) |
| BAD WEBSITE | cookie (two bites), popup stack, loading wheel | the cookie banner rises to swallow it; it hops clear | bite |
| DON'T PRESS | the button is now a real arcade button (image); the glass shows it pressed | stands beside the button, edges away when you come near | guilty: throw the rook at the button and it presses it |
| ENDING | none | stands on the IONROOK line (the line makes room for it) | |
| anywhere | | grab and throw it | rook: throw it hard |

13 new finds (41 to 53), so the counter reads "found N of 53". Toast names, in order: "the rook did nothing wrong.", "strike. on the word.", "it squeaks. that's the feature.", "popped the balloon. classic.", "office supplies, attracted.", "abstract period.", "officially a mess.", "buried the rook. it'll be fine.", "air traffic control.", "it was fine in there.", "bubble wrap, to go.", "you ate the cookie. the real one.", "it was the rook. obviously." The rotating hints pick them up like the other finds.

**Missing images:** none. All 24 files from the brief are in `art/objects/` and built into `public/objects/`. If one goes missing, `makeImage` in `src/objects/assets.js` draws a flat silhouette of the same hull, so physics is unchanged.

**Differences from the brief (and why):**
- The rook lands on the I of ANYTHING, not TOUCH: TOUCH has no I.
- The brief listed a SATISFYING to SLIME gap and a separate "to BAD WEBSITE" loading bar. There is one gap there, so it plays both: slime wipes the screen, then the loader sticks at 99%.
- No gap between DON'T PRESS and the ending: the shatter already hands over.
- "Frame time over 14ms" is read as 14ms of script work per frame, or frames slower than about 48fps, held for 1.5s. A 60Hz frame is 16.7ms, so the literal reading would fire on every phone. The cut never removes the rook, or a prop a find depends on while another can go.
- Body caps: letters stay under the existing 60 (phone) / 140 (laptop) loose-letter cap. Props add at most 2 or 4, plus the rook, so the total stays under the brief's 80 / 180.
- Floating objects fall out of the gap and fade as the chapter arrives, and the chapter's own props drop in from above when it starts. They are separate elements, not the same bodies carried over: the floaters live in a fixed layer and the props in the chapter's physics world.
- DON'T PRESS gets one floating button, not three to six, because that chapter is one button alone.
- Each image had a small generator sparkle in its bottom-right corner. The asset script removes it as a stray alpha island. The 2048px masters (about 170 MB in all) were moved out of `public/` to `art/objects/` so they never ship. Keep them there to rebuild.
- WORLD's swing (12) and GRAVITY's hard landing (4) now need the visitor's hand in the chapter in the last 4 to 5 seconds, so the rook and props can't earn them on a scroll-only visit.

| Part | State |
| --- | --- |
| 1 Object system: asset script, alpha-traced shapes, stage, grab/throw, placeholders | done |
| 2 The rook's journey (drops in, rides each gap, lands in the next chapter) | done |
| 3 Chapter-specific prop behaviours + 13 new finds (41 to 53) | done |
| 4 Scroll-story scenes per gap | done |
| 5 Floating objects, new finds, performance pass, phone QA | done |

How it works so far:
- **Assets.** Masters (2048px, ~7 MB each) live in `art/objects/`, which is git-ignored. `npm run objects` (Python 3 + Pillow) trims each image to its object, drops stray alpha islands (each master had a small sparkle mark in the bottom-right corner, which this removes), and writes `public/objects/<name>.webp` (12 to 57 KB) plus a PNG fallback at max 512px (rook 768px). It also writes `src/objects/shapes.json`: size plus a convex hull of at most 10 vertices. A big PNG dropped straight into `public/objects/` is moved to `art/objects/` as a new master on the next run.
- **Stage** (`src/objects/stage.js`). One per chapter. GRAVITY and CHAOS borrow the letter rig's engine; WORLD borrows its pendulum engine (in the rotating stage's space). The others run their own engine with the letters as static proxy bodies. Props are DOM images moved with transforms; `clip-path` on each prop matches its hull, so empty corners don't steal taps. Grab and flick like the letters. After 5.2s of quiet, anything moved hops back home. Anything thrown out of the world is dropped back in.
- **Credit.** A prop knocks letters loose by overlap (borrowed engines). Only a prop the visitor grabbed or threw in the last 4s counts toward "things you broke" and finds; the rook landing on its own breaks things quietly. Dominoes toppled without the visitor's hand in the chapter in the last 5s don't count either.
- **Rook** (`src/objects/rook.js`). Lives in the active chapter's stage. Between chapters it rides a fixed layer: gap progress 0.3 to 0.7 carries it from where it was to a drop point at the top of the next chapter (and back when scrolling up). A jump that skips a gap drops it in from above. ARRIVAL holds the first drop until the letters have assembled, then it lands on the I of ANYTHING (TOUCH has no I).
- **Gaps** (`src/scroll/gaps.js`). A 100svh gap between every pair of chapters (not between DON'T PRESS and the ending: the glass does that). The gap carries a fixed full-screen scene clipped by `clip-path: inset(0)`, so chapter A slides up off it and chapter B slides up over it. B's colour wipe (23) is now played by the gap and still counts toward "still scrolling".
- **Scenes** (`src/scroll/scenes.js`, a lazy chunk loaded after `load`). One per gap, scrubbed by gap progress p. While p < 0.5 only the bottom of the screen shows the gap; past 0.5 only the top. So each scene does its early work low and its late work high. Transforms, opacity and SVG only, ink and bone only (a gap sits between two accents, so it shows neither).
  | Gap | Scene |
  | --- | --- |
  | ARRIVAL to GRAVITY | the floor breaks into tiles that fall, bottom row first; ANYTHING's letters fall through |
  | GRAVITY to RUBBER | the page's bottom edge sags like rubber, then snaps up with a damped wobble |
  | RUBBER to MAGNET | letters swirl into the centre (the rook too), then let go as MAGNET's colour bursts out |
  | MAGNET to CHAOS | hairline cracks, then tiles flip over in a diagonal wave (3D, backface hidden) |
  | CHAOS to WORLD | zoom out until CHAOS is a tiny planet with a ring; the rook stands on it, then drops into WORLD |
  | WORLD to SATISFYING | the page peels off from the corner like a sticker (SVG fold, reflected flap) |
  | SATISFYING to BAD WEBSITE | slime drips down and wipes the screen; then a loader runs to 99%, sticks ("nearly. keep scrolling.") and only says "loaded." with more scrolling |
  | BAD WEBSITE to DON'T PRESS | seven popups slam shut one after another, the stack jolts, the lights go off |
  The brief listed "SATISFYING to SLIME" and "to BAD WEBSITE loading" separately; there is one gap there, so it plays both. Each scene may also steer the rook (`impl.rook(t, A, B, prop)`). Under reduced motion every gap is a colour fade and the rook skips across.
- **Floating objects.** Each gap floats the next chapter's objects at different depths: nearer ones slide faster with scroll, all lean with the mouse (phone: tilt), then fall into the chapter and fade as it arrives. Laptop 3 to 6, phone 2 to 3 at the screen's sides. DON'T PRESS gets one red button, since the chapter is one button alone. Images load only when their gap is on screen.
- **Hooks added to existing code.** `onChapterReady`, `onActiveChange`, `onResetAll`, `manager.markWiped` in `src/core/chapters.js`; chapters expose `letters` (and `rig` / `engine`); section pointerdown handlers skip `e.propGrab`; `rig.loosen({ quiet })`; `loopStats.work` in `src/core/loop.js`.
- **Frame budget** (`src/objects/index.js`). More than 14ms of script work per frame, or frames slower than about 48fps, held for 1.5s: one prop is removed (never the rook, never below one). The literal "frame time over 14ms" would fire on every 60Hz phone, since a 60Hz frame is 16.7ms.

---

## 1b. Interaction audit (2026-12-18, toy-box pass, Part 1)

Each interaction was driven in headless Chrome with real mouse input (1440x900) and CDP touch input (390x844, 2x), checking a visible DOM effect (counter, transforms, axes, classes, canvas pixels). The harness lives in the session scratchpad (`audit.mjs`, puppeteer-core), not in the repo.

| # | Interaction | Laptop | Phone | First-time visitor finds it? |
| --- | --- | --- | --- | --- |
| 1 | Arrival assembles, counter 000 to 100 | works | works | yes, it plays by itself |
| 2 | Gravity drop near pointer | works | works | yes |
| 3 | Cursor shoves letters | works | works (finger down only) | laptop yes, phone maybe |
| 4 | Squash on impact | works | works | yes, passive |
| 10 | Grab and flick | works | works | yes, the old howto said so |
| 14 | Domino row | works | works | maybe; it sits at the floor |
| 7 | Rubber stretch | works | works | yes |
| 8 | Inflate and pop | works | works | maybe, needs 5 taps |
| 11 | Jelly wobble | works | works | yes |
| 13 | Pluck the line | works | works | yes |
| 5 | Cling | works | works | yes, passive |
| 6 | Repel (shift / two fingers) | works | works | rarely; nobody holds shift |
| 9 | Fish-eye | works | works | yes, passive |
| 17 | Black hole | works | works | rarely |
| 15 | Double tap explode | works | works | maybe |
| 16 | Long-press melt | works | works | rarely |
| 20 | Shake to scatter | works | works (Android; iOS behind "enable shake") | rarely |
| 21 | Type to drop letters | works | works (type button) | maybe |
| 22 | Scroll warp | works | works | by accident only |
| 12 | Hanging strings + swing | **was broken, fixed** | works | yes |
| 18 | Moon flips gravity | works | works | yes, visible button |
| 19 | Mouse x / tilt leans gravity | works | works (synthetic orientation) | laptop yes, phone rarely |
| 27 | Drag background spins stage | works | works | rarely |
| 28 | Red button shatters | works | works | yes |
| 23 | Colour wipe | works | works | passive |
| 24 | Ink drop | works | works | rarely, never mentioned |
| 25 | Scramble | works | **was missing on touch, fixed** | laptop yes, phone now on tap |
| 26 | Ghost trail | works | works on finger drag | laptop yes |

Fixed in this pass:
- **Frame loop doubling (the big one).** `src/core/loop.js` queued a second requestAnimationFrame whenever a subscriber called `wake()` during a frame. The callback chain doubled every frame: 35,000 layouts in 0.7s, long tasks growing 280ms, 820ms, 1.7s. WORLD's grab calls `wake()` every frame, so grabbing a hanging letter froze the page within a second. Now at most one callback is queued: 43 layouts per 0.7s. This also removes hidden extra work in every chapter that wakes mid-frame.
- Scramble (25) now runs on tap for touch, since touch has no hover.
- A long press on a headline no longer opens the browser's menu or callout (`contextmenu` prevented on `.headline`, `-webkit-touch-callout: none`). Headless Chrome did not reproduce Android's long-press menu, so this is hardening, not a reproduced bug.

---

## 2. What's built, by chapter and interaction number

**1. ARRIVAL** (`src/chapters/arrival.js`)
- (1) Each glyph splits into 3 clip-path fragments that fly in (gsap, expo.out, 1.05s plus a 0.7s random stagger) while a counter ticks 000 to 100.
- Touching a letter knocks it askew. That counts as broken, and it fixes itself 2.6s after the last touch with "fixed it. again."
- The letters flinch on hover.
- "tap to enter" unlocks sound and scrolls to GRAVITY.

**2. GRAVITY** (`src/chapters/gravity.js`, built on the physics rig)
- (2) Letters drop loose when the pointer is within `max(w,h)*0.5 + 54px` (48px on touch).
- (3) The cursor is a solid static circle: radius 26 on mouse, 34 on touch. It is walked along the pointer path every substep, so it really shoves letters.
- (4) Squash on impact uses the real `wdth` axis plus a scale squash, with a thud pitched by letter size.
- (10) Grab with pointer capture and flick to throw.
- (14) A row of 12 "I" dominoes stands on the floor; each one that topples counts.

**3. RUBBER** (`src/chapters/rubber.js`, springs only, no physics engine)
- (7) Drag stretches a letter. Volume is preserved, with rubbery resistance, and it snaps back with a wobble.
- (8) Each tap inflates by 0.2. The 5th tap pops the letter into particles, and it regrows after 2.2s.
- (11) Jelly wobble on hover and tap. The BNCE and INFM axes follow the tension.
- (13) A pluckable ruled line. Karplus-Strong note, G pentatonic from left to right; the mouse can strum it.

**4. MAGNET** (`src/chapters/magnet.js`, springs only)
- (5) Letters cling to the cursor and spring home.
- (6) Repel with Shift, right-click, or two fingers on touch.
- (9) Fish-eye on real axes: `wght` rises at the lens, `wdth` and `opsz` squeeze in the ring, plus scale.
- (17) Black hole: hold the mouse still 340ms (one finger still 480ms on touch).
  - It drifts after the pointer and spirals the letters in, counting each one swallowed.
  - It spits them out on release.

**5. CHAOS** (`src/chapters/chaos.js`, physics rig)
- (15) Double click or double tap explodes the word from that point. It regathers slowly (return spring k 55, d 10).
- (16) Long-press, 520ms, melts the word through the real `YEAR` axis (1979 to 2048), plus the goo filter and a sag. It refreezes on release.
- (20) A mouse shake or a device shake scatters the letters.
- (21) Typing drops your letters into the pile. On phone there is a "type" button with a hidden input. Typed letters are capped and cleared on rebuild.
- (22) Fast scrolling skews and stretches every headline (`src/fx/warp.js`, ScrollTrigger velocity, elastic return).

**6. WORLD** (`src/chapters/world.js`, matter-js pendulums)
- (12) Each letter hangs on its own SVG string, with staggered lengths.
- (18) The moon button flips gravity.
- (19) Mouse x leans gravity; on phone, tilt does.
- (27) Dragging empty space spins the stage (angle spring k 14, d 5.5). Gravity stays screen-down, so letters re-find down.
- The Fraunces SOFT and WONK axes follow swing speed.
- After 4.2s of quiet, everything resets.

**7. DON'T PRESS** (`src/chapters/press.js` + `src/fx/shatter.js`)
- (28) Pressing the red button sends Voronoi cracks out from the press point in signal red, with a short shake.
- The screen then breaks into shards that fall with matter-js. Each shard adds one to the counter.
- The page swaps to the ending behind the glass.

**8. ENDING** (`src/chapters/ending.js`)
- The serif line, the IONROOK mark and tagline, "Start a project" (https://ionrook.com/contact) and "Play again".
- Play again resets every chapter and goes back to the top.
- Credits.

**Cross-chapter effects**
- (23) Colour wipe on chapter change, once per chapter at 70% visibility (`src/core/chapters.js`).
- (24) Ink drop on empty space (`src/fx/ink.js`, wired in `src/main.js`).
- (25) Scramble on menu words with `data-scramble` (`src/fx/scramble.js`).
- (26) A ghost-letter echo trail behind the cursor (`src/fx/trail.js`).

**Everywhere**
- The counter "things you broke: N" and the "fixed it. again." toast.
- Mute toggle, remembered in localStorage inside try/catch.
- Custom cursor on fine pointers only.
- Keyboard play: Tab reaches each word, and Enter or Space breaks it the chapter's way.
- Reduced motion is honoured.
- Deep links and reel mode.

---

## 3. Not done, unverified, or placeholder

| Item | Where | State |
| --- | --- | --- |
| Share image is a placeholder (a real 1200x630 card in the site's type, but not final art) | `public/og.png` | replace, same name and size |
| Favicon is a placeholder (ink square, bone "I", copper dot) | `public/favicon.svg`, linked in `index.html` | replace with the IONROOK mark |
| Glass break is synthesised, not a CC0 sample | `glass()` in `src/core/sound.js` | works; swap in a sample if wanted |
| iOS tilt and shake never tested on a real iPhone (needs HTTPS) | `motion` in `src/core/input.js`; the buttons live in `index.html` (WORLD, CHAOS) | test after deploy |
| Frame rate on a real mid-range Android never measured; the shatter is the heaviest moment | `src/fx/shatter.js`, `src/core/physics.js` | test after deploy |
| Reel safe area (top 12%, bottom 20%) checked by screenshot only, not in a real Instagram recording | layout padding in `src/styles/base.css` (`.chapter`) | check in a real recording |
| Shantell Sans lost its contextual alternates when trimmed | `public/fonts/shantell.woff2` | accepted |
| The WORLD hint "tilt your phone. we dare you." also shows on desktop (fixed copy from the brief) | `index.html` | fine; desktop howto says to move the mouse |
| No analytics (not in the brief) | none | add if Mahi wants reel-to-visit tracking |
| Object layer frame rate on a real mid-range Android never measured (props run their own engine in RUBBER, MAGNET, SATISFYING, BAD, PRESS, END) | `src/objects/stage.js`, frame budget in `src/objects/index.js` | test after deploy; the budget drops props if frames stay slow |
| Object image masters are not in git (about 170 MB) | `art/objects/` | keep a backup; `npm run objects` needs them to rebuild |
| `public/objects/` is 6.8 MB, mostly the PNG fallbacks; browsers load the 12 to 57 KB WebPs | `public/objects/` | fine; drop the PNGs if every target browser has WebP |

No known broken behaviour.

---

## 4. Decisions not in CLAUDE.md, or changed from the brief

**Gestures**
- The brief gave both repel and the black hole to "two fingers" on phone. One gesture can't do both, so: **two fingers = repel, one finger held still = black hole.** This mirrors "hold the mouse button" on desktop.
- The "enable tilt" and "enable shake" buttons appear only on iOS touch devices. Android Chrome needs no permission prompt, so they stay hidden there.
- The physics cap is 60 bodies on phone and 140 on laptop (`env.bodyCap`). DPR is capped at 2.

**Colour and contrast**
- Contrast on the backgrounds:

  | Pairing | Ratio | Small text? |
  | --- | --- | --- |
  | Tomato on Bone | 2.75 | fails AA |
  | Copper on Ink | 4.14 | fails AA |
  | Copper on Bone | 3.66 | fails AA |
  | Bone on Ink | 15.17 | passes |
  | Butter on Ink | 12.62 | passes |
  | Bubblegum on Ink | 7.86 | passes |
  | Signal red on Ink | 4.99 | passes |
  | Cobalt on Bone | 4.83 | passes |

- So hint text in ARRIVAL, GRAVITY, WORLD and the ENDING uses the text colour with the accent as an underline. RUBBER, MAGNET and CHAOS hints use the accent itself.
- Touched headline letters still turn the accent, since they are large and only briefly coloured.
- A chapter that isn't active sets its accent to its text colour, so two accents are never on screen during a scroll.
- The keyboard focus ring uses the text colour, not the accent: Tomato fails 3:1 on Bone.
- The wipe colour is the chapter's text colour.
- The press chapter uses signal red `#FF2E1F` on the button and the cracks, with `#8F1A10` for the button's base.

**Fonts**
- All are self-hosted in `public/fonts`, Latin subset. Anybody is preloaded; the rest load through the FontFace API when a chapter comes within 120% of the viewport.
- Every axis the brief asked for was confirmed to exist.
- Shantell Sans was trimmed from 174 KB to 92.5 KB: SPAC pinned at 0, weight 400 to 800, BNCE and INFM kept, kerning only. Its descriptor in `src/core/fonts.js` is `'400 800'`.
- "seriously. don't." on the press chapter is in Instrument Serif italic.

**Type sizing**
- On phone and tablet, `fit()` in `src/core/letters.js` sizes each word with canvas `measureText`, then makes one DOM correction:
  - phone: 92% of the width
  - tablet: 86%
  - capped by `maxVh` (ARRIVAL uses 0.2)
- On laptop and up, the CSS clamp from the brief applies.
- `layout()` unlocks letter widths before fitting. Without this, a resize (such as the phone's address bar collapsing) would measure stale widths.

**Reduced motion**
- `transition: none` under reduced motion, not a 1ms duration. Because `transition-property` defaults to `all`, a 1ms duration made font-size transition too and broke every headline measurement.
- No assembly, no wipe, no shake, no scroll warp.
- Springs snap.
- The press button goes straight to the ending.
- Physics still reacts to touch.

**Physics values**
- Shared rig (`src/core/physics.js`):
  - 120Hz substeps
  - frictionAir 0.012
  - default return spring k 150, d 15
  - squash spring k 520, d 16
- GRAVITY: gravity 2.4, restitution 0.08, friction 0.75, density 0.005, rebuild after 3.6s of quiet. The floor is 80% of the section height on phone and 93% on laptop.
- CHAOS: gravity 2.2, restitution 0.22, friction 0.5, density 0.004, rebuild after 4.2s.
- WORLD: gravity 1.7, string stiffness 0.9, damping 0.02, grab constraint stiffness 0.2, reset after 4.2s of quiet.
- Spring values (k / d):

  | Chapter | Part | k | d |
  | --- | --- | --- | --- |
  | RUBBER | stretch | 260 | 7 |
  | RUBBER | jelly | 340 | 9 |
  | RUBBER | inflation | 180 | 11 |
  | MAGNET | offset | 120 | 11 |
  | MAGNET | scale | 240 | 15 |
  | MAGNET | rotation | 90 | 9 |
  | ARRIVAL | rotation | 160 | 9 |
  | ARRIVAL | drop | 200 | 13 |
  | ARRIVAL | squash | 420 | 14 |

**What counts as broken**
- Each knocked arrival letter, each fallen gravity letter, each toppled domino, each rubber pop, each letter a black hole swallows, each letter scattered in chaos.
- In WORLD, each letter swung past horizontal, and every letter on a moon flip.
- Each glass shard.

**Everything else**
- The toast sits under the counter at top-left. In reel mode, where the counter is hidden, it takes the counter's place.
- The counter is not an aria-live region; announcing every break was too noisy. The toast is `role=status`.
- Keyboard play is described by a hidden line, `#kbd-help`, in `index.html`.
- `public/robots.txt` allows everything.
- `vercel.json`:
  - hashed `/assets` cached for one year, immutable
  - `/fonts` cached for 30 days
  - nosniff, referrer-policy and permissions-policy headers

---

## 5. File map

```
index.html                 all markup, meta/OG tags, every chapter section, fixed UI, hidden kbd help
vercel.json                Vercel build (vite, dist) + cache and security headers
README.md                  run, phone test, reel links, deploy steps for Mahi
CLAUDE.md                  the original brief (permanent), plus an "after the build" note at the top
PROJECT_STATE.md           this file

src/main.js                entry: imports styles, boots fx/ui/cursor/reel/scramble/chapters/warp, ink drop on empty space

src/core/env.js            flags: reel, start chapter, reduced motion, touch, breakpoints, compact, body cap, dpr; onEnvChange
src/core/loop.js           one shared rAF loop that sleeps when idle (addTick, wake)
src/core/fonts.js          font registry + lazy FontFace loading
src/core/input.js          pointer/touch/mouse state, velocity, multi-touch, shake, device motion + iOS permission
src/core/sound.js          Web Audio synth: thud, tick, click, pop, squeak, boing, inflate, pluck, whoosh, hum, melt, crack, glass; mute
src/core/spring.js         Spring class (under-damped, snaps under reduced motion)
src/core/letters.js        split words into letters, phone fit, measure homes, paint transforms, throttled axis writes
src/core/physics.js        shared matter-js rig: loose/return states, cursor body, grab/flick, squash, auto rebuild, extras
src/core/chapters.js       chapter list, lazy load, active chapter (IntersectionObserver), wipe, deep links, keyboard play, goTo/resetAll
src/core/ui.js             counter, toast, chapter label, mute button
src/core/cursor.js         custom dot/ring cursor (fine pointers only)
src/core/reel.js           ?reel=1 touch ripples
src/core/finds.js          the 53 finds: registry, localStorage, onFind, hints, ending verdict
src/core/hints.js          rotating hint line per chapter (unfound interactions)
src/core/toybox.js         toy chapter frame: squash headline + run only on-screen toys
src/core/secrets.js        38 cheat-code balls, 39 asleep, 40 earthquake

src/toys/*.js              one file per toy: bubbles, sand, slime, rope, cookie, popups, loader, closex, form

src/chapters/arrival.js    1
src/chapters/gravity.js    2, 3, 4, 10, 14
src/chapters/rubber.js     7, 8, 11, 13
src/chapters/magnet.js     5, 6, 9, 17
src/chapters/chaos.js      15, 16, 20, 21 (+22 via fx/warp.js)
src/chapters/world.js      12, 18, 19, 27
src/chapters/satisfying.js 29-32 (toy chapter: bubbles, sand, slime, rope)
src/chapters/bad.js        33-37 (toy chapter: cookie, popups, loader, closex, form)
src/chapters/press.js      28 (snapshot + hand-off to fx/shatter.js)
src/chapters/ending.js     play again, focus

src/fx/canvas.js           shared overlay canvas + theme colours
src/fx/particles.js        bursts
src/fx/ink.js              24 ink drop
src/fx/trail.js            26 ghost-letter trail
src/fx/scramble.js         25 scramble
src/fx/shatter.js          Voronoi cracks + falling glass shards
src/fx/goo.js              SVG goo filter (chaos melt)
src/fx/warp.js             22 scroll-speed skew/stretch

src/objects/registry.js    object list: size, shape, material, physics per object; props per chapter; size unit; caps
src/objects/assets.js      shapes.json lookup, preload, image with WebP > PNG > silhouette fallback
src/objects/stage.js       per-chapter object world: props, grab/throw, homing, squash, proxies, impact sounds
src/objects/kit.js         chapter kit: places props, drops them in, letter stand-ins, shelves, reset/resize
src/objects/index.js       loads each chapter's kit with the chapter, runs the active one, frame budget
src/objects/rook.js        the rook: lives in the active chapter, rides the gaps, drops in on jumps
src/objects/marks.js       CHAOS paint splats and MESS stamps on the background
src/objects/chapters/*.js  one kit per chapter (props' behaviours, the rook's role, the new finds)
src/objects/shapes.json    generated by npm run objects: size + hull per image
src/scroll/gaps.js         the gaps between chapters: ScrollTrigger per gap, progress, plain fade fallback
src/scroll/scenes.js       the eight scroll-story scenes + floating objects

scripts/objects.py         npm run objects: art/objects masters -> public/objects webp/png + shapes.json
art/objects/               2048px masters (git-ignored)
public/objects/            built images (WebP + PNG fallback)

src/styles/tokens.css      colours, per-chapter theme vars, type scale, spacing, z-layers, Anybody @font-face
src/styles/base.css        reset, chapter frame and safe areas, letters, fixed UI, cursor, focus, reduced motion
src/styles/chapters.css    per-chapter layout and type
src/styles/objects.css     props, rook layer, gaps and scene styles, marks

public/fonts/*.woff2       anybody, shantell, bricolage, climate, fraunces, instrument-italic
public/og.png              placeholder share card
public/favicon.svg         placeholder favicon
public/robots.txt          allow all
```

---

## 6. Run, test, deploy

**Run:** `npm install`, then `npm run dev`, then open http://localhost:5173.

**Phone on the same wifi:** run `npm run dev -- --host` and open the Network address it prints. iOS tilt and shake need HTTPS, so they only work on the deployed site.

Do not use VS Code "Open with Live Server". The site needs Vite to resolve the npm imports.

**Production check:** `npm run build`, then `npm run preview`.

**Deep links:**

| Link | Opens |
| --- | --- |
| `?ch=gravity` | GRAVITY |
| `?ch=rubber` | RUBBER |
| `?ch=magnet` | MAGNET |
| `?ch=chaos` | CHAOS |
| `?ch=world` | WORLD |
| `?ch=satisfying` | SATISFYING |
| `?ch=bad` | BAD WEBSITE |
| `?ch=bubbles`, `?ch=sand`, `?ch=slime`, `?ch=rope`, `?ch=cookie`, `?ch=popups`, `?ch=loader`, `?ch=close`, `?ch=form` | that single toy, centred on screen |
| `?ch=press` | the red button |
| `?ch=end` | the ending |

**Reel mode:** `?reel=1` hides the counters (broken and found), chapter number and skip link, and shows touch ripples. Find toasts still show, placed just under Instagram's covered top strip (12.9% down on a 390x844 phone). `?fresh=1` forgets saved finds. Combine them, e.g. `/?ch=sand&reel=1&fresh=1`.

**Test checklist:**
- Every chapter on a phone (touch versions of every interaction).
- Keyboard: Tab to each word, then Enter.
- Reduced motion turned on in OS settings.
- The mute toggle survives a reload.
- Play again resets everything.

**Deploy:** full steps are in README.md.
1. Push to GitHub.
2. Import the repo in Vercel. Settings are auto-detected from `vercel.json`.
3. Add the domain `play.ionrook.com` in Vercel.
4. Add the CNAME record `play` pointing to `cname.vercel-dns.com` (or exactly what Vercel shows) at ionrook.com's DNS host.

ionrook.com itself is never touched.

**QA tooling:** puppeteer-core scripts drove local Chrome. They lived in the session scratchpad, not the repo. Recreate them if needed: viewport screenshots per chapter, plus `emulateMediaFeatures` for reduced motion. Lighthouse ran via `npx lighthouse --form-factor=mobile` against `npm run preview`.

---

## 7. Next 3 things, in order

(Updated after the object layer. Real-device checks now also cover:
- the rook and props on a phone: grab and throw, the gap scenes while scrolling with a thumb, frame rate in RUBBER and SATISFYING (own engines plus the toys);
- the paper plane (scroll fast in WORLD) and the floating objects leaning with tilt.

Earlier, after the toy-box pass:
- the new toys on a phone, especially sand frame rate on mid-range Android and the slime and loader drags;
- three device shakes for the earthquake;
- the 20s sleep, which needs the phone left alone with the screen on.)

1. **Deploy.**
   - Mahi pushes to GitHub, imports the repo in Vercel and adds `play.ionrook.com` with its CNAME.
   - Then swap in the final `public/og.png` and the IONROOK favicon (`public/favicon.svg`, plus a PNG/ICO fallback if wanted) and redeploy.
2. **Real-device pass on the live HTTPS site.**
   - iPhone: tilt and shake permission buttons, sound unlock, the two-finger and one-finger-hold gestures in MAGNET.
   - Mid-range Android: frame rate during GRAVITY and the shatter.
   - Record one test reel per chapter with `?reel=1` and check nothing important sits in Instagram's top 12% or bottom 20%.
   - Fix what turns up; likely tuning in `src/core/physics.js` (body cap, substeps) or `src/fx/shatter.js` (shard count).
3. **Reel production and the funnel.**
   - Decide the reel order (strongest first: gravity drop, rubber pop, don't press).
   - Optionally add privacy-friendly analytics (e.g. Plausible) to see reel-to-visit-to-"Start a project" clicks. Add it to `index.html`; the CSP-free setup in `vercel.json` needs no change.

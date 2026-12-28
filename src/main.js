import './styles/tokens.css';
import './styles/base.css';
import './styles/chapters.css';
import './styles/objects.css';

import './core/env.js';
import { loadFont } from './core/fonts.js';
import { initUI } from './core/ui.js';
import { initCursor } from './core/cursor.js';
import './styles/v4.css';
import { initReel } from './core/reel.js';
import { on } from './core/input.js';
import { sound } from './core/sound.js';
import { wake } from './core/loop.js';
import { initChapters, manager } from './core/chapters.js';
import { initFx } from './fx/canvas.js';
import { initScramble } from './fx/scramble.js';
import { inkDrop } from './fx/ink.js';
import { initWarp } from './fx/warp.js';
import './fx/trail.js';
import { find } from './core/finds.js';
import { initSecrets } from './core/secrets.js';
import { initGaps, startGaps } from './scroll/gaps.js';
import { initEntrances } from './fx/entrance.js';
import { initTrays } from './core/trays.js';
import { initUnlocks } from './core/unlocks.js';

// hints and counter use Shantell Sans; fetch it right after the arrival font
loadFont('hand');

// the frame loop sleeps when idle; any touch, click or move wakes it
on('down', wake);
on('move', wake);
on('up', wake);

initFx();
initUI();
initCursor();
initReel();
initScramble();
initGaps(); // before chapters: deep links must land with the gaps in place
initEntrances();
initChapters();
initTrays();
initUnlocks();
startGaps();
initWarp();
initSecrets();
// the annoying bits: after the page has settled
setTimeout(() => import('./fx/pranks.js').then((m) => m.initPranks()), 1200);

// Ink drop (24): a tap on empty space inside a chapter. Chapters that used the
// tap for something else mark the event with playClaimed.
const NOT_EMPTY = '.ltr, .prop, .yours-stage, .board-stage, .end-stage, button, a, input, label, .pluck, .big-red, [data-noink], [data-toy]';
on('down', (e) => {
  if (e.playClaimed || e.button > 0) return;
  const t = e.target;
  if (!(t instanceof Element) || t.closest(NOT_EMPTY) || !t.closest('.chapter')) return;
  if (t.closest('#press')) return; // the glass page stays clean
  inkDrop(e.clientX, e.clientY);
  find('ink');
  sound.tick(18);
});

document.querySelector('.ui-skip').addEventListener('click', (e) => {
  e.preventDefault();
  manager.goTo('press');
});

// Object layer (the rook + props) and the scroll-story scenes: their own
// chunks, fetched once the first screen has painted.
function bootObjects() {
  import('./objects/index.js').then((m) => m.initObjects());
  import('./scroll/scenes.js').then((m) => m.initScenes()).catch((e) => import.meta.env.DEV && console.error(e));
}
if (document.readyState === 'complete') setTimeout(bootObjects, 0);
else addEventListener('load', () => setTimeout(bootObjects, 0), { once: true });

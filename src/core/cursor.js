// Custom cursor: small accent dot that grows into a ring over anything playable.
// Fine pointers only; CSS hides it on touch. Position is written in the shared loop.

import { on } from './input.js';
import { addTick, wake } from './loop.js';
import { env } from './env.js';

const PLAYABLE = '.ltr, .prop, button, a, [data-playable], input';
// what the ring turns into over special things: a hand over anything you can
// pick up, scissors over the ropes, a squashed ring over squishy toys
const MODES = [
  ['grab', '.prop'],
  ['cut', '.toy-rope'],
  ['squeeze', '[data-cursor="squeeze"], .slime-hit'],
];
const GLYPHS = `<svg class="cursor-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  <path class="g-grab" d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12m0-1V5a1.5 1.5 0 0 1 3 0v6m0 0V6a1.5 1.5 0 0 1 3 0v7c0 4-2.5 7-6 7s-5-2-6.5-4.5L3 12.5a1.5 1.5 0 0 1 2.5-1.6L8 14" />
  <g class="g-cut"><circle cx="6" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M8.2 8.2 20 20M8.2 15.8 20 4" /></g>
</svg>`;

export function initCursor() {
  if (env.touch && !matchMedia('(hover: hover)').matches) return;
  const el = document.createElement('div');
  el.className = 'cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="cursor-ring"></div><div class="cursor-dot"></div>' + GLYPHS;
  document.body.appendChild(el);
  document.documentElement.classList.add('has-cursor');

  let x = -100;
  let y = -100;
  let shownX = NaN;
  let shownY = NaN;
  let dirty = true;

  on('move', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX;
    y = e.clientY;
    dirty = true;
    el.classList.remove('is-hidden');
    const t = e.target;
    el.classList.toggle('is-play', !!(t && t.closest && t.closest(PLAYABLE)) || document.body.dataset.cursor === 'play');
    let mode = '';
    if (t && t.closest) for (const [m, sel] of MODES) if (t.closest(sel)) mode = m;
    if (el.dataset.mode !== mode) el.dataset.mode = mode;
  });
  on('down', (e) => e.pointerType === 'mouse' && el.classList.add('is-down'));
  on('up', () => el.classList.remove('is-down'));
  on('leave', () => el.classList.add('is-hidden'));

  addTick(() => {
    if (!dirty) return false;
    if (x !== shownX || y !== shownY) {
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      shownX = x;
      shownY = y;
    }
    dirty = false;
    return false;
  });

  // the loop sleeps when idle; nudge it on every move
  on('move', wake);
  return el;
}

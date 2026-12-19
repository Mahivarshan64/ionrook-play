// Custom cursor: small accent dot that grows into a ring over anything playable.
// Fine pointers only; CSS hides it on touch. Position is written in the shared loop.

import { on } from './input.js';
import { addTick, wake } from './loop.js';
import { env } from './env.js';

const PLAYABLE = '.ltr, .prop, button, a, [data-playable], input';

export function initCursor() {
  if (env.touch && !matchMedia('(hover: hover)').matches) return;
  const el = document.createElement('div');
  el.className = 'cursor';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="cursor-ring"></div><div class="cursor-dot"></div>';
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

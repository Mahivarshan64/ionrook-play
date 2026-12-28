// The path: a cord down the right edge with one bead per chapter and the rook
// riding it down to the red button. Tap a bead to jump. The cord bends away
// from the pointer.

import { env } from './env.js';
import { input } from './input.js';
import { addTick, wake } from './loop.js';
import { Spring } from './spring.js';

let nav = null;
let line = null;
let man = null;
let beads = [];
let H = 1;
const at = new Spring(0, { k: 90, d: 13 });
const bend = new Spring(0, { k: 260, d: 9 });
let bendY = 0.5;

function draw() {
  const y = bendY * H;
  const b = bend.x;
  line.setAttribute('d', `M14 0 C14 ${(y * 0.7).toFixed(1)} ${(14 + b).toFixed(1)} ${(y * 0.8).toFixed(1)} ${(14 + b).toFixed(1)} ${y.toFixed(1)} S14 ${(H - (H - y) * 0.7).toFixed(1)} 14 ${H.toFixed(1)}`);
  // how far the cord has moved at height t (0 to 1)
  const off = (t) => b * Math.max(0, 1 - Math.abs(t - bendY) / 0.5) ** 2;
  beads.forEach((e, i) => (e.style.translate = `${off(i / (beads.length - 1)).toFixed(1)}px 0`));
  man.style.transform = `translate(${off(at.x).toFixed(1)}px, ${(at.x * H).toFixed(1)}px) rotate(${(at.v * 26).toFixed(1)}deg)`;
}

export const path = {
  init(chapters, go) {
    if (env.reel) return;
    nav = document.createElement('nav');
    nav.className = 'ui ui-path';
    nav.setAttribute('aria-label', 'Chapters');
    nav.innerHTML = '<svg aria-hidden="true"><path /></svg><span class="path-man" aria-hidden="true"></span>';
    line = nav.querySelector('path');
    man = nav.querySelector('.path-man');
    beads = chapters.map((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'path-bead' + (c.id === 'press' ? ' is-red' : '');
      b.setAttribute('aria-label', c.name);
      b.style.top = (i / (chapters.length - 1)) * 100 + '%';
      b.dataset.name = c.name;
      b.addEventListener('click', () => go(c.id));
      nav.appendChild(b);
      return b;
    });
    document.body.appendChild(nav);
    const size = () => {
      H = nav.clientHeight || 1;
      draw();
    };
    size();
    addEventListener('resize', size);
    addTick((dt) => {
      const r = innerWidth - input.x;
      const near = !env.touch && input.present && r < 90;
      if (near) {
        const top = nav.getBoundingClientRect().top;
        bendY = Math.min(0.96, Math.max(0.04, (input.y - top) / H));
        bend.target = -(90 - r) * 0.22;
      } else bend.target = 0;
      at.step(dt);
      bend.step(dt);
      const idle = Math.abs(at.x - at.target) < 0.0004 && Math.abs(at.v) < 0.002 && bend.idle;
      draw();
      return !idle;
    });
  },
  set(i) {
    if (!nav) return;
    at.target = i / (beads.length - 1);
    beads.forEach((b, k) => {
      b.classList.toggle('is-done', k < i);
      if (k === i) b.setAttribute('aria-current', 'step');
      else b.removeAttribute('aria-current');
    });
    wake();
  },
};

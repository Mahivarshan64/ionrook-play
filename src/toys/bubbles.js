// 29. Bubble wrap: a sheet of letter-shaped bubbles spelling IONROOK.
// Press one and it pops with a snap and a little deflate. Keep the pointer
// down and drag across to pop a whole row. Pop them all and the sheet refills.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';

const WORD = 'IONROOK';

export default function bubbles(el) {
  const sheet = el.querySelector('.bubble-sheet');
  let cells = [];
  let popped = 0;
  let total = 0;
  let pops = 0;
  let refillAt = 0;
  let dragging = null; // pointer id

  function build() {
    const rows = env.breakpoint === 'phone' ? 4 : 3;
    sheet.textContent = '';
    cells = [];
    for (let r = 0; r < rows; r++) {
      for (const ch of WORD) {
        const b = document.createElement('span');
        b.className = 'bub';
        b.textContent = ch;
        sheet.appendChild(b);
        cells.push({ el: b, popped: false });
      }
    }
    total = cells.length;
    popped = 0;
  }

  function pop(c) {
    if (c.popped) return;
    c.popped = true;
    popped++;
    c.el.classList.add('is-popped');
    if (!env.reduced) {
      c.el.animate(
        [
          { transform: 'scale(1.12, 0.82)' },
          { transform: 'scale(0.9, 1.04)', offset: 0.45 },
          { transform: 'scale(0.94, 0.94)' },
        ],
        { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
    sound.bubble();
    if (++pops === 5) find('bubble');
    if (pops % 4 === 0) ui.broke(1);
    if (popped === total) refillAt = performance.now() + 900;
  }

  function refill() {
    refillAt = 0;
    popped = 0;
    cells.forEach((c, i) => {
      c.popped = false;
      c.el.classList.remove('is-popped');
      if (!env.reduced) {
        c.el.animate([{ transform: 'scale(0.4)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none' }], {
          duration: 420,
          delay: i * 22,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'backwards',
        });
      }
    });
    sound.whoosh(0.3, true);
    ui.toast('fixed it. again.');
  }

  const cellAt = (x, y) => {
    const t = document.elementFromPoint(x, y);
    return t?.classList.contains('bub') ? cells.find((c) => c.el === t) : null;
  };

  sheet.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.playClaimed = true;
    dragging = e.pointerId;
    const c = cellAt(e.clientX, e.clientY);
    if (c) pop(c);
  });
  // touch moves stay on the sheet (implicit capture), so look up what's under the finger
  sheet.addEventListener('pointermove', (e) => {
    if (dragging !== e.pointerId) return;
    const c = cellAt(e.clientX, e.clientY);
    if (c) pop(c);
  });
  const end = (e) => dragging === e.pointerId && (dragging = null);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);

  build();

  return {
    update(dt, now) {
      if (refillAt && now > refillAt) refill();
      return !!refillAt;
    },
    keyboard() {
      const row = cells.filter((c) => !c.popped).slice(0, WORD.length);
      row.forEach((c, i) => setTimeout(() => pop(c), i * 60));
    },
    resize(reason) {
      if (reason === 'resize') build();
    },
    reset() {
      if (popped) refill();
    },
  };
}

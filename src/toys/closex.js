// 36. Shrinking close button. A modal you want gone. Miss the X and it gets
// smaller and shuffles over a little. Hit it and the whole modal explodes.
// Another one turns up a few seconds later.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { burst } from '../fx/particles.js';

const BACK_MS = 4200;
const LINES = ['Wait. Before you go.', 'Wait. One more thing.', 'Still here? Good.'];

export default function closex(el) {
  const modal = el.querySelector('.modal');
  const x = el.querySelector('.modal-x');
  const title = el.querySelector('.modal-title');
  let scale = 1;
  let misses = 0;
  let gone = false;
  let backAt = 0;
  let round = 0;

  function setX() {
    x.style.setProperty('--x-scale', scale.toFixed(3));
    const j = misses ? 1 : 0;
    x.style.setProperty('--x-dx', (j * (Math.random() - 0.5) * 28).toFixed(0) + 'px');
    x.style.setProperty('--x-dy', (j * (Math.random() - 0.5) * 16).toFixed(0) + 'px');
  }

  // a tap anywhere on the modal that isn't the X is a miss
  modal.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    if (gone || e.target.closest('.modal-x')) return;
    misses++;
    // after a lot of misses it takes pity and grows back
    scale = misses >= 7 ? 1 : Math.max(0.22, scale * 0.72);
    if (misses >= 7) misses = 0;
    setX();
    sound.tick(70);
    if (!env.reduced) modal.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 160 });
  });

  x.addEventListener('click', () => {
    if (gone) return;
    gone = true;
    const r = modal.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, { count: 60, speed: 900, size: 9 });
    sound.pop(200);
    sound.thud(160, 0.8);
    ui.broke(1);
    find('close');
    modal.classList.add('is-gone');
    backAt = performance.now() + BACK_MS;
  });

  function back() {
    backAt = 0;
    gone = false;
    scale = 1;
    misses = 0;
    setX();
    title.textContent = LINES[++round % LINES.length];
    modal.classList.remove('is-gone');
    ui.toast('fixed it. again.');
  }

  setX();

  return {
    update(dt, now) {
      if (backAt && now > backAt) back();
      return !!backAt;
    },
    reset() {
      if (gone) back();
    },
  };
}

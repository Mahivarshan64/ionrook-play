// 34. Popup whack-a-mole. "SUBSCRIBE" and "50% OFF" keep appearing. Smack
// one and it squashes flat and bursts. A counter keeps score. They never
// stop coming, which is the point.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { burst } from '../fx/particles.js';

const KINDS = [
  { big: 'SUBSCRIBE', small: 'to our newsletter about newsletters' },
  { big: '50% OFF', small: 'today only. also tomorrow.' },
  { big: 'SUBSCRIBE', small: 'or we’ll ask again in 4 seconds' },
  { big: '50% OFF', small: 'of nothing you wanted' },
];

export default function popups(el) {
  const field = el.querySelector('.popup-field');
  const scoreEl = el.querySelector('.popup-score b');
  let kills = 0;
  let next = 0;
  let live = [];
  let on = false;

  const max = () => (env.breakpoint === 'phone' ? 4 : 6);

  function spawn() {
    const k = KINDS[(Math.random() * KINDS.length) | 0];
    const p = document.createElement('button');
    p.type = 'button';
    p.className = 'popup';
    p.innerHTML = `<b></b><span></span>`;
    p.querySelector('b').textContent = k.big;
    p.querySelector('span').textContent = k.small;
    p.setAttribute('aria-label', `Close the ${k.big.toLowerCase()} popup`);
    field.appendChild(p);
    const fw = field.clientWidth;
    const fh = field.clientHeight;
    const pw = p.offsetWidth;
    const ph = p.offsetHeight;
    // avoid landing right on top of another one
    let x = 0;
    let y = 0;
    for (let i = 0; i < 8; i++) {
      x = Math.random() * Math.max(1, fw - pw);
      y = Math.random() * Math.max(1, fh - ph);
      if (!live.some((o) => Math.abs(o.x - x) < pw * 0.7 && Math.abs(o.y - y) < ph * 0.7)) break;
    }
    p.style.left = x + 'px';
    p.style.top = y + 'px';
    p.style.rotate = (Math.random() - 0.5) * 8 + 'deg';
    if (!env.reduced) {
      p.animate([{ transform: 'scale(0.2)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none' }], {
        duration: 260,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      });
    }
    const o = { el: p, x, y };
    live.push(o);
    p.addEventListener('pointerdown', (e) => (e.playClaimed = true));
    p.addEventListener('click', () => smack(o));
    sound.tick(20);
  }

  function smack(o) {
    if (o.dead) return;
    o.dead = true;
    live = live.filter((x) => x !== o);
    kills++;
    scoreEl.textContent = kills;
    const r = o.el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, { count: 18, speed: 420, size: 6, shape: 'square' });
    sound.thud(90, 0.7);
    sound.pop(80);
    ui.broke(1);
    if (kills === 5) find('whack');
    o.el.disabled = true;
    const done = () => o.el.remove();
    if (env.reduced) done();
    else o.el.animate([{ transform: 'none' }, { transform: 'scale(1.35, 0.12)', opacity: 1 }, { transform: 'scale(1.5, 0)', opacity: 0 }], { duration: 200, easing: 'ease-in' }).onfinish = done;
  }

  function clear() {
    live.forEach((o) => o.el.remove());
    live = [];
  }

  return {
    activate() {
      on = true;
      next = performance.now() + 400;
    },
    deactivate() {
      on = false;
      clear();
    },
    update(dt, now) {
      if (!on) return false;
      if (now > next && live.length < max()) {
        spawn();
        // faster as you get better at it
        next = now + Math.max(420, 1300 - kills * 30) * (0.7 + Math.random() * 0.6);
      }
      return true;
    },
    reset() {
      clear();
      kills = 0;
      scoreEl.textContent = '0';
    },
  };
}

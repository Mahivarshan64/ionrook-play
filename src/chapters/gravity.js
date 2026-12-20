// 2. GRAVITY (2, 3, 4, 10, 14)
// Letters drop when the cursor or a finger gets close, land heavy and squash
// (Anybody wdth axis). The cursor is a solid body that shoves the pile. Grab a
// letter and flick it. A row of domino I's stands on the floor waiting.

import { headline, split, measure, axes } from '../core/letters.js';
import { createRig } from '../core/physics.js';
import { input } from '../core/input.js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { wake } from '../core/loop.js';
import { find } from '../core/finds.js';

export default function create(section) {
  const head = headline(section, { fill: 0.92, maxVh: 0.22 });
  let shoves = 0;
  const domEl = section.querySelector('.dominoes');
  const dominoes = split(domEl);
  const all = [...head.letters, ...dominoes];
  all.forEach((l, i) => (l.index = i));
  dominoes.forEach((d) => {
    d.keepBody = true;
    d.baseW = 50;
  });
  head.letters.forEach((l) => (l.baseW = 100));

  function measureAll() {
    head.layout();
    measure(dominoes, section);
  }
  measureAll();

  const rig = createRig(section, all, {
    gravity: 2.4,
    restitution: 0.08,
    friction: 0.75,
    density: 0.005,
    rebuildMs: 3600,
    onLoosen: (l) => !l.keepBody && find('drop'),
    // a real shove, not the brush of a letter dropping past the pointer
    onShove: (l, rel) => rel > 5 && ++shoves >= 6 && find('shove'),
    onHardImpact: () => find('squash'),
    onFlick: () => find('flick'),
    onTopple: (n) => n >= 4 && find('domino'),
    floor: () => section.clientHeight * (env.compact ? 0.8 : 0.93),
    // squash: wider on impact through the real wdth axis, plus a scale squash
    squash(l, q) {
      const w = Math.max(50, Math.min(150, l.baseW + q * 220));
      axes(l, { wdth: w, wght: l.baseW === 50 ? 800 : 900 });
    },
  });

  function standDominoes() {
    const floorY = rig.floorY;
    for (const d of dominoes) {
      d.rest = { x: d.hx, y: floorY - d.h * 0.45 - 0.5 };
      rig.loosen(d, { silent: true });
    }
  }
  standDominoes();

  let active = false;
  let grabbed = null;

  const local = () => {
    const r = section.getBoundingClientRect();
    return { x: input.x - r.left, y: input.y - r.top, inside: input.y >= r.top && input.y <= r.bottom };
  };

  // while a prop is in hand, the prop does the knocking, not the cursor
  let propHeld = false;
  section.addEventListener('pointerdown', (e) => {
    if (e.propGrab) propHeld = true;
    if (!active || e.button > 0 || e.propGrab) return;
    const r = section.getBoundingClientRect();
    const p = { x: e.clientX - r.left, y: e.clientY - r.top };
    const hit = rig.startGrab(p);
    if (hit) {
      grabbed = hit;
      e.playClaimed = true;
      try {
        section.setPointerCapture(e.pointerId);
      } catch {
        /* capture is a nicety */
      }
      sound.tick(hit.size || 40);
      wake();
    } else if (nearAny(p)) {
      e.playClaimed = true;
    }
  });

  const end = () => {
    propHeld = false;
    if (!grabbed) return;
    rig.release(input.vx, input.vy);
    grabbed = null;
  };
  section.addEventListener('pointerup', end);
  section.addEventListener('pointercancel', end);

  function nearAny(p) {
    return head.letters.some((l) => l.state === 'home' && Math.hypot(p.x - l.hx, p.y - l.hy) < reach(l));
  }
  const reach = (l) => Math.max(l.w, l.h) * 0.5 + (env.touch ? 48 : 54);

  // let go of anything near the pointer
  function proximity(p) {
    for (const l of head.letters) {
      if (l.state !== 'home') continue;
      const d = Math.hypot(p.x - l.hx, p.y - l.hy);
      if (d < reach(l)) {
        const dir = Math.sign(l.hx - p.x) || 1;
        rig.loosen(l, { vx: dir * (1 + Math.random() * 2), vy: -2 - Math.random() * 2, spin: dir * (0.02 + Math.random() * 0.05) });
      }
    }
  }

  return {
    rig,
    letters: head.letters,
    activate() {
      active = true;
      wake();
    },
    keyboard() {
      for (const l of head.letters) {
        rig.loosen(l, { vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 6, spin: (Math.random() - 0.5) * 0.2 });
      }
    },
    deactivate() {
      active = false;
      rig.setCursor(null, false);
      end();
    },
    update(dt) {
      const p = local();
      const pointerLive = env.touch ? input.down : input.present;
      if (!input.down) propHeld = false;
      const on = active && pointerLive && p.inside;
      rig.setCursor(p, on && !grabbed);
      if (on && !grabbed && !propHeld) proximity(p);
      if (grabbed) rig.moveGrab(p);
      return rig.step(dt);
    },
    resize(reason) {
      if (reason === 'viewport') return;
      measureAll();
      rig.resize();
      standDominoes();
    },
    reset() {
      rig.resize();
      standDominoes();
    },
  };
}

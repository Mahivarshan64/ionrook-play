// 1. ARRIVAL: "DON'T TOUCH ANYTHING" assembles from flying fragments while a
// counter ticks 000 to 100. Touch a letter and it gets knocked askew, then
// fixes itself. "tap to enter" turns sound on and moves to GRAVITY.

import gsap from 'gsap';
import { env } from '../core/env.js';
import { headline, paint } from '../core/letters.js';
import { Spring } from '../core/spring.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { wake } from '../core/loop.js';
import { manager } from '../core/chapters.js';
import { find } from '../core/finds.js';

const REBUILD_MS = 2600;
const rand = (a, b) => a + Math.random() * (b - a);

// Three pieces per glyph: a centre point joined to three points on a
// rectangle that is twice the glyph box (so overhanging ink is never clipped).
// Perimeter parameter t in [0,4): 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left.
const CORNERS = [[-50, -50], [150, -50], [150, 150], [-50, 150]];
function perimeter(t) {
  const k = Math.floor(t) % 4;
  const f = t - Math.floor(t);
  const [ax, ay] = CORNERS[k];
  const [bx, by] = CORNERS[(k + 1) % 4];
  return [ax + (bx - ax) * f, ay + (by - ay) * f];
}
function cuts() {
  const c = [rand(38, 62), rand(30, 70)];
  const start = rand(0, 4);
  const ts = [start, start + rand(1.1, 1.5), start + rand(2.5, 2.9), start + 4];
  const out = [];
  for (let i = 0; i < 3; i++) {
    const t0 = ts[i];
    const t1 = ts[i + 1];
    const pts = [c, perimeter(t0)];
    for (let k = Math.floor(t0) + 1; k < t1; k++) pts.push(CORNERS[k % 4]);
    pts.push(perimeter(t1));
    out.push(`polygon(${pts.map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`).join(',')})`);
  }
  return out;
}

export default function create(section) {
  // every line fits 92% of the width at every size; nothing runs off the edge
  const head = headline(section, { fill: 0.92, maxVh: 0.2, all: true, wideMaxVh: 0.24 });
  const { letters } = head;
  const countEl = section.querySelector('.arrival-count span');
  const enter = section.querySelector('.enter');
  let lastTouch = 0;
  let askew = 0;
  let assembled = false;

  for (const l of letters) {
    l.rot = new Spring(0, { k: 160, d: 9 });
    l.dy = new Spring(0, { k: 200, d: 13 });
    l.sy = new Spring(1, { k: 420, d: 14 });
    l.broken = false;
  }

  // ---------- assembly ----------
  function assemble() {
    const skip = env.reduced || (env.startChapter && env.startChapter !== 'arrival');
    if (skip) {
      countEl.textContent = '100';
      assembled = true;
      return;
    }
    const frags = [];
    for (const l of letters) {
      l.el.classList.add('has-frags');
      cuts().forEach((clip) => {
        const f = document.createElement('span');
        f.className = 'frag';
        f.textContent = l.ch;
        f.style.clipPath = clip;
        l.el.appendChild(f);
        frags.push(f);
      });
    }
    const counter = { v: 0 };
    const tl = gsap.timeline({
      onComplete() {
        for (const l of letters) {
          l.el.classList.remove('has-frags');
          l.el.querySelectorAll('.frag').forEach((f) => f.remove());
        }
        assembled = true;
        sound.thud(220, 0.8);
      },
    });
    tl.from(frags, {
      x: () => rand(-0.6, 0.6) * innerWidth,
      y: () => rand(-0.5, 0.5) * innerHeight,
      rotation: () => rand(-200, 200),
      opacity: 0,
      duration: 1.05,
      ease: 'expo.out',
      stagger: { amount: 0.7, from: 'random' },
    });
    tl.to(
      counter,
      {
        v: 100,
        duration: tl.duration(),
        ease: 'power2.inOut',
        onUpdate() {
          countEl.textContent = String(Math.round(counter.v)).padStart(3, '0');
        },
      },
      0
    );
  }

  // ---------- touch: knock a letter askew ----------
  function knock(l, dir) {
    if (!assembled) return;
    find('touch');
    lastTouch = performance.now();
    l.dy.v -= 260;
    l.sy.v -= 4;
    if (!l.broken) {
      l.broken = true;
      askew++;
      ui.broke(1);
      l.rot.target = dir * rand(0.18, 0.32);
      l.dy.target = l.h * 0.12;
      l.el.classList.add('is-hot');
    } else {
      l.rot.v += dir * 3;
    }
    sound.thud(l.size, 0.5);
    wake();
  }

  function letterAt(target) {
    return letters.find((l) => l.el === target || l.el.contains(target));
  }

  section.addEventListener('pointerdown', (e) => {
    const l = letterAt(e.target);
    if (!l) return;
    e.playClaimed = true;
    const r = l.el.getBoundingClientRect();
    knock(l, e.clientX < r.left + r.width / 2 ? 1 : -1);
  });

  // mouse: a flinch on hover, no break
  section.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !assembled) return;
    const l = letterAt(e.target);
    if (!l) return;
    l.sy.v -= 3;
    l.rot.v += (Math.random() - 0.5) * 2;
    sound.tick(l.size * 0.5);
    wake();
  });

  enter.addEventListener('click', () => {
    sound.unlock();
    sound.click();
    find('touch');
    manager.goTo('gravity');
  });

  function rebuild() {
    askew = 0;
    for (const l of letters) {
      if (!l.broken) continue;
      l.broken = false;
      l.rot.target = 0;
      l.dy.target = 0;
      l.el.classList.remove('is-hot');
    }
    sound.boing(200, 0.5);
    rebuilt();
  }

  assemble();

  return {
    letters: head.letters,
    activate() {},
    deactivate() {},
    keyboard() {
      const l = letters[(Math.random() * letters.length) | 0];
      knock(l, Math.random() < 0.5 ? 1 : -1);
    },
    update(dt, now) {
      if (askew && now - lastTouch > REBUILD_MS) rebuild();
      let busy = askew > 0;
      for (const l of letters) {
        l.rot.step(dt);
        l.dy.step(dt);
        l.sy.step(dt);
        const sy = l.sy.x;
        paint(l, 0, l.dy.x, l.rot.x, 2 - sy, sy);
        if (!(l.rot.idle && l.dy.idle && l.sy.idle)) busy = true;
      }
      return busy;
    },
    resize() {
      head.layout();
    },
    reset() {
      rebuild();
    },
  };
}

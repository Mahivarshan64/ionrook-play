// 32. HEAVY: a solid word hangs from a beam on three ropes. Swipe across a
// rope to cut it (finger drag, a pressed mouse, or a fast bare mouse pass):
// a snip mark shows where, the stub stays on the beam, the loose end hangs
// off the word, and the word swings on what's left. Cut the third and it
// crashes down and squashes. Then it is winched back up and the ropes grow
// back down to it. A small swipe demo plays across the ropes until the first cut.

import Matter from 'matter-js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { find } from '../core/finds.js';
import { input } from '../core/input.js';
import { wake } from '../core/loop.js';
import { Spring } from '../core/spring.js';
import { burst } from '../fx/particles.js';

const { Engine, Bodies, Body, Composite, Constraint, Events } = Matter;
const STEP = 1000 / 120;
const NS = 'http://www.w3.org/2000/svg';
const SLOTS = [-0.36, 0, 0.36]; // rope spots along the word, fraction of its width

function crosses(p1, p2, p3, p4) {
  const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
  if (Math.abs(d) < 1e-6) return null;
  const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
  const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : null;
}
const svg = (tag, parent, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e);
  return e;
};

export default function rope(el) {
  const root = el.querySelector('svg');
  const word = el.querySelector('.rope-word');
  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
  engine.gravity.y = 2;
  const world = engine.world;
  let W = 0;
  let H = 0;
  let body = null;
  let ropes = []; // { c, slot, anchor, local, len, cut, cutAt: 0..1, path, stub, tail }
  let beamY = 0;
  let floorY = 0;
  let acc = 0;
  let last = null;
  let state = 'hang'; // hang | down | lift | grow
  let downAt = 0;
  let lastCut = 0;
  let phase = 0; // lift / grow progress
  let liftFrom = null;
  let ow = 0;
  let oh = 0;
  let size = { w: 0, h: 0 };
  let t = 0; // sway clock
  let demo = null;
  let cutOnce = false;
  const sq = new Spring(0, { k: 420, d: 13 });
  let snips = []; // { g, life }

  // ---------- build ----------
  function fitWord() {
    word.style.fontSize = '';
    const base = parseFloat(getComputedStyle(word).fontSize);
    const w0 = word.offsetWidth || 1;
    // fully visible: at most 80% of the toy wide, and short enough to swing
    const fs = Math.min((base * W * 0.8) / w0, H * 0.26);
    word.style.fontSize = fs.toFixed(1) + 'px';
    ow = word.offsetWidth;
    oh = word.offsetHeight;
    size = { w: ow, h: oh * 0.74 };
  }

  function build() {
    W = el.clientWidth;
    H = el.clientHeight;
    if (!W) return;
    Composite.clear(world, false);
    root.setAttribute('viewBox', `0 0 ${W} ${H}`);
    root.textContent = '';
    word.style.transform = '';
    fitWord();
    beamY = Math.max(52, H * 0.1); // under the toy's title line
    floorY = H - Math.max(56, H * 0.1); // lands above the hint line
    Composite.add(world, [
      Bodies.rectangle(W / 2, floorY + 50, W * 3, 100, { isStatic: true, label: 'floor', friction: 0.9 }),
      Bodies.rectangle(-50, H / 2, 100, H * 3, { isStatic: true }),
      Bodies.rectangle(W + 50, H / 2, 100, H * 3, { isStatic: true }),
    ]);
    // the beam the ropes hang from, with a peg per rope
    const span = Math.min(W * 0.92, size.w * 1.25);
    svg('line', root, { class: 'rope-beam', x1: W / 2 - span / 2, y1: beamY, x2: W / 2 + span / 2, y2: beamY });
    for (const k of SLOTS) svg('circle', root, { class: 'rope-peg', cx: W / 2 + k * size.w * 1.1, cy: beamY, r: 4.5 });
    buildDemo();
    hang();
  }

  function home() {
    return { x: W / 2, y: beamY + Math.max(H * 0.22, 60) + size.h / 2 };
  }

  function makeRope(k, i) {
    const h = home();
    const anchor = { x: W / 2 + k * size.w * 1.1, y: beamY };
    const local = { x: k * size.w, y: -size.h / 2 };
    const len = Math.hypot(h.x + local.x - anchor.x, h.y + local.y - anchor.y);
    const g = svg('g', root, { class: 'rope' });
    const path = svg('path', g, { class: 'rope-line' });
    const stub = svg('path', g, { class: 'rope-line' });
    const tail = svg('path', g, { class: 'rope-line' });
    return { c: null, i, anchor, local, len, cut: false, cutAt: 0, path, stub, tail };
  }

  function attach(r) {
    r.c = Constraint.create({ pointA: r.anchor, bodyB: body, pointB: r.local, length: r.len, stiffness: 0.7, damping: 0.05 });
    Composite.add(world, r.c);
  }

  function hang() {
    if (body) Composite.remove(world, body);
    const h = home();
    body = Bodies.rectangle(h.x, h.y, size.w * 0.96, size.h, {
      density: 0.004,
      frictionAir: 0.014,
      restitution: 0.05,
      friction: 0.8,
      chamfer: { radius: 8 },
      label: 'word',
    });
    Composite.add(world, body);
    for (const r of ropes) {
      if (r.c) Composite.remove(world, r.c);
      r.path.parentNode?.remove();
    }
    ropes = SLOTS.map(makeRope);
    ropes.forEach(attach);
    state = 'hang';
  }

  // ---------- the swipe demo: a dot that slices across the ropes ----------
  function buildDemo() {
    demo = svg('g', root, { class: 'rope-demo' });
    const y = beamY + Math.max(H * 0.22, 60) * 0.55;
    const x0 = W / 2 - size.w * 0.7;
    const x1 = W / 2 + size.w * 0.7;
    demo.style.setProperty('--demo-dx', `${(x1 - x0).toFixed(0)}px`);
    svg('line', demo, { class: 'rope-demo-trail', x1: x0 - 46, y1: y + 6, x2: x0, y2: y });
    svg('circle', demo, { class: 'rope-demo-dot', cx: x0, cy: y, r: 7 });
    el.classList.toggle('is-cut-once', cutOnce);
  }

  function worldPoint(local) {
    const a = body.angle;
    return { x: body.position.x + local.x * Math.cos(a) - local.y * Math.sin(a), y: body.position.y + local.x * Math.sin(a) + local.y * Math.cos(a) };
  }

  // ---------- cutting ----------
  function snipMark(at) {
    const g = svg('g', root, { class: 'rope-snip', transform: `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)})` });
    svg('path', g, { d: 'M-9,-9 L9,9 M9,-9 L-9,9' });
    snips.push({ g, life: 0.9 });
  }

  function cut(r, u, at) {
    r.cut = true;
    r.cutAt = Math.max(0.12, Math.min(0.88, u));
    Composite.remove(world, r.c);
    r.c = null;
    r.path.setAttribute('d', '');
    lastCut = performance.now();
    if (!cutOnce) {
      cutOnce = true;
      el.classList.add('is-cut-once');
    }
    sound.snip();
    ui.broke(1);
    snipMark(at);
    const box = el.getBoundingClientRect();
    burst(box.left + at.x, box.top + at.y, { count: 6, speed: 200, size: 3, gravity: 900, shape: 'square' });
    // the word lurches toward the ropes it has left
    Body.setAngularVelocity(body, body.angularVelocity + (r.local.x > 0 ? -0.035 : r.local.x < 0 ? 0.035 : 0));
    if (ropes.every((q) => q.cut)) {
      state = 'down';
      find('rope');
      sound.whoosh(0.3, false);
    }
    wake();
  }

  function trySwipe(p) {
    if (state !== 'hang' || !last) return;
    for (const r of ropes) {
      if (r.cut) continue;
      const end = worldPoint(r.local);
      const u = crosses(last, p, r.anchor, end);
      if (u != null) cut(r, u, { x: r.anchor.x + (end.x - r.anchor.x) * u, y: r.anchor.y + (end.y - r.anchor.y) * u });
    }
  }

  const local = (x, y) => {
    const r = el.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };
  el.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    last = local(e.clientX, e.clientY);
  });
  el.addEventListener('pointermove', (e) => {
    const p = local(e.clientX, e.clientY);
    // a finger or a pressed mouse cuts; a bare mouse cuts only when it's fast
    if (input.down || input.speed > 650) trySwipe(p);
    last = p;
  });
  el.addEventListener('pointerleave', () => (last = null));

  Events.on(engine, 'collisionStart', (ev) => {
    for (const pair of ev.pairs) {
      const labels = pair.bodyA.label + pair.bodyB.label;
      if (!labels.includes('word') || !labels.includes('floor')) continue;
      const v = Math.abs(body.velocity.y);
      if (v < 3) continue;
      sq.v += Math.min(16, v * 1.0);
      sound.thud(220, Math.min(1, v / 18));
      if (state === 'down' && !downAt) {
        downAt = performance.now();
        ui.broke(2);
      }
    }
  });

  function rebuild() {
    // winch it back up, then the ropes grow down to it
    state = 'lift';
    phase = 0;
    liftFrom = { x: body.position.x, y: body.position.y, a: body.angle % (Math.PI * 2) };
    Body.setStatic(body, true);
    downAt = 0;
    sound.whoosh(0.35, true);
  }

  // ---------- drawing ----------
  // a rope from a to b with a little sag and a slow sway
  function ropeD(a, b, sag) {
    const mx = (a.x + b.x) / 2 + Math.sin(t * 1.4 + a.x * 0.01) * sag * 0.35;
    const my = (a.y + b.y) / 2 + sag;
    return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
  }
  // a loose end hanging straight down from a, length L, swaying
  function danglingD(a, L, k) {
    const sway = Math.sin(t * 2.1 + k) * L * 0.12;
    return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${(a.x + sway * 0.4).toFixed(1)},${(a.y + L * 0.55).toFixed(1)} ${(a.x + sway).toFixed(1)},${(a.y + L).toFixed(1)}`;
  }

  function render(grow = 1) {
    const sqz = sq.x;
    const lw = Math.max(0.7, 1 + sqz * 0.45);
    // squash from the bottom edge, the way a heavy thing lands
    word.style.transform = `translate(${(body.position.x - ow / 2).toFixed(1)}px, ${(body.position.y - oh / 2).toFixed(1)}px) rotate(${body.angle.toFixed(4)}rad) translateY(${(oh * 0.36 * (1 - 1 / lw)).toFixed(1)}px) scale(${lw.toFixed(3)}, ${(1 / lw).toFixed(3)})`;
    for (const r of ropes) {
      const end = worldPoint(r.local);
      if (!r.cut) {
        const dist = Math.hypot(end.x - r.anchor.x, end.y - r.anchor.y);
        const sag = 3 + Math.max(0, r.len - dist) * 0.6 + (env.reduced ? 0 : 1.5);
        const b = grow >= 1 ? end : { x: r.anchor.x + (end.x - r.anchor.x) * grow, y: r.anchor.y + (end.y - r.anchor.y) * grow };
        r.path.setAttribute('d', ropeD(r.anchor, b, sag * grow));
        r.stub.setAttribute('d', '');
        r.tail.setAttribute('d', '');
      } else {
        r.stub.setAttribute('d', danglingD(r.anchor, r.len * r.cutAt * (state === 'lift' ? 1 - phase : 1), r.i));
        r.tail.setAttribute('d', state === 'hang' || state === 'down' ? danglingD(end, r.len * (1 - r.cutAt) * 0.9, r.i + 2) : '');
      }
    }
  }

  return {
    activate() {
      if (!body || el.clientWidth !== W) build();
    },
    update(dt, now) {
      if (!body) return false;
      t += dt;
      sq.step(dt);
      let grow = 1;
      if (state === 'lift') {
        phase = Math.min(1, phase + dt / (env.reduced ? 0.01 : 0.85));
        const e = 1 - Math.pow(1 - phase, 3);
        const h = home();
        Body.setPosition(body, { x: liftFrom.x + (h.x - liftFrom.x) * e, y: liftFrom.y + (h.y - liftFrom.y) * e });
        Body.setAngle(body, liftFrom.a * (1 - e));
        if (phase >= 1) {
          state = 'grow';
          phase = 0;
          for (const r of ropes) r.cut = false;
        }
      } else if (state === 'grow') {
        phase = Math.min(1, phase + dt / (env.reduced ? 0.01 : 0.45));
        grow = 1 - Math.pow(1 - phase, 2);
        if (phase >= 1) {
          Body.setStatic(body, false);
          hang();
          rebuilt();
        }
      } else {
        acc += dt * 1000;
        let n = 0;
        while (acc >= STEP && n < 4) {
          Engine.update(engine, STEP);
          acc -= STEP;
          n++;
        }
        if (n >= 4) acc = 0;
        if (state === 'down' && downAt && now - downAt > 2600) rebuild();
        // a half-cut word gets re-tied after a quiet spell too
        if (state === 'hang' && ropes.some((r) => r.cut) && now - lastCut > 5200) rebuild();
      }
      for (let i = snips.length - 1; i >= 0; i--) {
        const s = snips[i];
        s.life -= dt;
        s.g.style.opacity = Math.max(0, Math.min(1, s.life / 0.5)).toFixed(2);
        if (s.life <= 0) {
          s.g.remove();
          snips.splice(i, 1);
        }
      }
      render(grow);
      const moving = Math.abs(body.velocity.x) + Math.abs(body.velocity.y) + Math.abs(body.angularVelocity) * 30 > 0.05;
      // the ropes sway while the toy is on screen (cheap: three paths)
      return !env.reduced || moving || state !== 'hang' || ropes.some((r) => r.cut) || snips.length > 0 || !sq.idle;
    },
    resize(reason) {
      if (reason === 'resize') build();
    },
    reset() {
      if (W) build();
    },
  };
}

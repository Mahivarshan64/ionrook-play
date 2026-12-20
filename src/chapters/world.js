// 6. WORLD (12, 18, 19, 27)
// Every letter hangs on its own string and swings. The moon flips gravity.
// Mouse position (phone: tilt) leans gravity. Drag the empty background to
// spin the whole stage; gravity stays true to the screen, so the letters
// swing to find "down" again. Fraunces SOFT / WONK follow how hard they swing.

import Matter from 'matter-js';
import { headline, paint, axes } from '../core/letters.js';
import { input, motion, requestMotion } from '../core/input.js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { wake } from '../core/loop.js';
import { Spring } from '../core/spring.js';
import { find } from '../core/finds.js';
import { hudRects, pushOut } from '../core/safe.js';

const { Engine, Bodies, Body, Composite, Constraint, Query, Events } = Matter;
const STEP = 1000 / 120;
const G = 1.7;
const QUIET_MS = 4200;

export default function create(section) {
  const stage = section.querySelector('.world-stage');
  const svg = stage.querySelector('.strings');
  const head = headline(section, { fill: 0.86, maxVh: 0.2 });
  const { letters } = head;
  const moonBtn = section.querySelector('.moon');
  const tiltBtn = section.querySelector('.tilt-btn');

  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
  const world = engine.world;
  let acc = 0;
  let active = false;
  let flipped = false;
  let lastPoke = 0;
  let messy = false;
  let grab = null;
  let spin = null; // {x, a0}
  const angle = new Spring(0, { k: 14, d: 5.5 }); // stage rotation, springs home slowly
  let angleVel = 0;
  let tiltT = 0;
  // when the visitor last had a hand in it: a swing the rook or a prop
  // caused on its own is not theirs to count
  let lastUser = -1e9;
  const cursor = Bodies.circle(-9999, -9999, 26, { isStatic: true });
  Composite.add(world, cursor);
  let lines = [];

  // ---------- build: one pendulum per letter ----------
  function build() {
    Composite.clear(world, false);
    Composite.add(world, cursor);
    // measure in stage space (the stage is what rotates)
    head.layout();
    const off = { x: stage.offsetLeft, y: stage.offsetTop };
    svg.innerHTML = '';
    lines = [];
    letters.forEach((l, i) => {
      l.sx0 = l.hx - off.x;
      l.sy0 = l.hy - off.y;
      const top = l.sy0 - l.h / 2;
      // staggered anchor heights: strings of different lengths swing out of step
      const len = Math.max(30, top * (0.45 + ((i * 37) % 50) / 100));
      l.anchor = { x: l.sx0, y: top - len };
      l.body = Bodies.rectangle(l.sx0, l.sy0, l.w * 0.86, l.h * 0.86, {
        density: 0.003,
        frictionAir: 0.018,
        restitution: 0.3,
        chamfer: { radius: 6 },
      });
      l.rope = Constraint.create({
        pointA: { ...l.anchor },
        bodyB: l.body,
        pointB: { x: 0, y: -l.h * 0.43 },
        length: len,
        stiffness: 0.9,
        damping: 0.02,
      });
      l.swung = false;
      Composite.add(world, [l.body, l.rope]);
      const ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      svg.appendChild(ln);
      lines.push(ln);
    });
  }
  build();

  function poke() {
    lastPoke = performance.now();
    messy = true;
    wake();
  }

  // clacks when letters knock together
  Events.on(engine, 'collisionStart', (ev) => {
    for (const p of ev.pairs) {
      const a = p.bodyA;
      const b = p.bodyB;
      const rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      if (rel > 3 && a !== cursor && b !== cursor) sound.tick(60 + rel * 4);
    }
  });

  // ---------- stage space helpers ----------
  function toStage(clientX, clientY) {
    const r = section.getBoundingClientRect();
    const px = clientX - r.left - stage.offsetLeft;
    const py = clientY - r.top - stage.offsetTop;
    const cx = stage.offsetWidth / 2;
    const cy = stage.offsetHeight / 2;
    const a = (-angle.x * Math.PI) / 180;
    const dx = px - cx;
    const dy = py - cy;
    return { x: cx + dx * Math.cos(a) - dy * Math.sin(a), y: cy + dx * Math.sin(a) + dy * Math.cos(a) };
  }

  // stage space -> screen
  function toScreen(x, y, r) {
    const cx = stage.offsetWidth / 2;
    const cy = stage.offsetHeight / 2;
    const a = (angle.x * Math.PI) / 180;
    const dx = x - cx;
    const dy = y - cy;
    return {
      x: r.left + stage.offsetLeft + cx + dx * Math.cos(a) - dy * Math.sin(a),
      y: r.top + stage.offsetTop + cy + dx * Math.sin(a) + dy * Math.cos(a),
    };
  }

  // The HUD stays readable: a letter that swings (or spins, or flips) onto
  // the counter, the sound toggle, the label or the skip link is pushed off
  // it, in the rotated stage's own frame.
  function keepOffHud(r) {
    if (r.bottom < 0 || r.top > innerHeight) return;
    const zones = hudRects();
    if (!zones.length) return;
    const a = (-angle.x * Math.PI) / 180;
    for (const l of letters) {
      if (grab?.c.bodyB === l.body) continue;
      const s = toScreen(l.body.position.x, l.body.position.y, r);
      const d = pushOut(s.x, s.y, l.w * 0.9, l.h * 0.9, zones);
      if (!d) continue;
      const k = 0.35; // part of the way each frame: a soft shove, not a teleport
      const lx = (d.dx * Math.cos(a) - d.dy * Math.sin(a)) * k;
      const ly = (d.dx * Math.sin(a) + d.dy * Math.cos(a)) * k;
      Body.translate(l.body, { x: lx, y: ly });
      Body.setVelocity(l.body, { x: l.body.velocity.x * 0.6 + lx * 0.2, y: l.body.velocity.y * 0.6 + ly * 0.2 });
    }
  }

  // ---------- pointer ----------
  section.addEventListener('pointerdown', (e) => {
    if (!active || e.button > 0 || e.propGrab || e.target.closest('button')) return;
    const p = toStage(e.clientX, e.clientY);
    const hit = Query.point(letters.map((l) => l.body), p)[0];
    if (hit) {
      e.playClaimed = true;
      const c = Constraint.create({
        pointA: { ...p },
        bodyB: hit,
        pointB: Matter.Vector.rotate({ x: p.x - hit.position.x, y: p.y - hit.position.y }, -hit.angle),
        stiffness: 0.2,
        damping: 0.08,
        length: 0,
      });
      Composite.add(world, c);
      grab = { c, id: e.pointerId };
      sound.tick(80);
    } else {
      // empty space: spin the world
      spin = { x: e.clientX, last: e.clientX, id: e.pointerId };
      e.playClaimed = true;
    }
    try {
      section.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    poke();
  });
  const end = () => {
    if (grab) {
      Composite.remove(world, grab.c);
      grab = null;
    }
    if (spin) {
      angle.v = angleVel; // keep the flick
      angle.target = 0;
      spin = null;
    }
  };
  section.addEventListener('pointerup', end);
  section.addEventListener('pointercancel', end);

  moonBtn.addEventListener('click', () => {
    flipped = !flipped;
    lastUser = performance.now();
    moonBtn.setAttribute('aria-pressed', String(flipped));
    sound.whoosh(0.5, flipped);
    if (flipped) {
      ui.broke(letters.length);
      find('moon');
    }
    for (const l of letters) Body.setAngularVelocity(l.body, (Math.random() - 0.5) * 0.2);
    poke();
  });

  if (motion.needsPermission && env.touch) {
    tiltBtn.hidden = false;
    tiltBtn.addEventListener('click', async () => {
      const ok = await requestMotion();
      tiltBtn.hidden = ok;
      if (ok) poke();
    });
  }

  // ---------- rebuild: after a quiet spell, put the world back ----------
  function settle() {
    messy = false;
    if (flipped) {
      flipped = false;
      moonBtn.setAttribute('aria-pressed', 'false');
    }
    angle.target = 0;
    for (const l of letters) l.swung = false;
    rebuilt();
  }

  return {
    engine,
    letters,
    cursor,
    stage,
    toStage,
    get flipped() {
      return flipped;
    },
    activate() {
      active = true;
      wake();
    },
    keyboard() {
      for (const l of letters) {
        Body.setVelocity(l.body, { x: (Math.random() - 0.5) * 34, y: -6 - Math.random() * 8 });
        Body.setAngularVelocity(l.body, (Math.random() - 0.5) * 0.4);
      }
      sound.whoosh(0.3, true);
      poke();
    },
    deactivate() {
      active = false;
      end();
    },
    update(dt) {
      // stage spin follows horizontal drag
      if (spin) {
        const dx = input.x - spin.last;
        spin.last = input.x;
        const deg = dx * 0.35;
        angle.x += deg;
        angle.target = angle.x;
        angleVel = (deg / Math.max(dt, 1 / 120)) * 0.6;
        if (Math.abs(angle.x) > 50) messy = true;
        if (Math.abs(angle.x) > 90) find('spin');
      } else {
        angle.step(dt);
      }
      if (!env.reduced || spin) stage.style.transform = Math.abs(angle.x) > 0.01 ? `rotate(${angle.x.toFixed(2)}deg)` : '';

      // gravity: screen-down, leaned by mouse x or phone tilt, flipped by the moon,
      // then rotated into the spun stage's frame
      const r = section.getBoundingClientRect();
      const inside = input.y >= r.top && input.y <= r.bottom;
      let gx = 0;
      if (motion.enabled && env.touch) gx = motion.tiltX * 1.3;
      else if (!env.touch && inside && input.present) gx = ((input.x - r.left) / r.width - 0.5) * 1.6;
      // a real lean, held for a second, counts as finding the tilt
      if (Math.abs(gx) > 0.55) {
        if ((tiltT += dt) > 1) find('tilt');
      } else tiltT = 0;
      const gy = flipped ? -G : G;
      const a = (-angle.x * Math.PI) / 180;
      engine.gravity.x = gx * Math.cos(a) - gy * Math.sin(a);
      engine.gravity.y = gx * Math.sin(a) + gy * Math.cos(a);

      // cursor is a solid body in stage space
      const live = active && inside && !grab && !spin && (env.touch ? input.down : input.present);
      if (live || grab || spin || Math.abs(gx) > 0.2) lastUser = performance.now();
      const cp = live ? toStage(input.x, input.y) : { x: -9999, y: -9999 };
      Body.setPosition(cursor, cp, live);
      if (grab) {
        const p = toStage(input.x, input.y);
        grab.c.pointA.x = p.x;
        grab.c.pointA.y = p.y;
        poke();
      }

      acc += dt * 1000;
      let n = 0;
      while (acc >= STEP && n < 4) {
        Engine.update(engine, STEP);
        acc -= STEP;
        n++;
      }
      if (n >= 4) acc = 0;
      keepOffHud(r);

      // draw letters, strings, and wobble axes by swing speed
      let moving = false;
      letters.forEach((l, i) => {
        const b = l.body;
        paint(l, b.position.x - l.sx0, b.position.y - l.sy0, b.angle);
        const sp = Math.hypot(b.velocity.x, b.velocity.y) + Math.abs(b.angularVelocity) * 40;
        if (sp > 0.15) moving = true;
        axes(l, { wght: 800, opsz: 144, SOFT: Math.min(100, sp * 14), WONK: sp > 2.5 ? 1 : 0 });
        l.el.classList.toggle('is-hot', sp > 2.5 || flipped);
        // count a letter as broken when it swings past horizontal
        const tip = Math.atan2(b.position.x - l.anchor.x, b.position.y - l.anchor.y);
        if (!l.swung && Math.abs(tip) > Math.PI / 2.2 && performance.now() - lastUser < 4000) {
          l.swung = true;
          ui.broke(1);
          find('swing');
          poke();
        }
        const ax = b.position.x + (-Math.sin(b.angle) * -l.h * 0.43);
        const ay = b.position.y + Math.cos(b.angle) * -l.h * 0.43;
        const ln = lines[i];
        ln.setAttribute('x1', l.anchor.x.toFixed(1));
        ln.setAttribute('y1', l.anchor.y.toFixed(1));
        ln.setAttribute('x2', ax.toFixed(1));
        ln.setAttribute('y2', ay.toFixed(1));
      });
      if (moving || grab || spin) lastPoke = Math.max(lastPoke, performance.now() - QUIET_MS + 1500);
      if (messy && !grab && !spin && performance.now() - lastPoke > QUIET_MS) settle();

      return active && (moving || !!grab || !!spin || !angle.idle || live || messy || Math.abs(gx) > 0.01);
    },
    resize(reason) {
      if (reason === 'viewport') return;
      build();
    },
    reset() {
      flipped = false;
      moonBtn.setAttribute('aria-pressed', 'false');
      angle.set(0);
      stage.style.transform = '';
      build();
    },
  };
}

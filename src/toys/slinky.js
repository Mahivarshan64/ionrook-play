// GRAVITY tray: a slinky on a staircase. Tip it off the top step (tap it, or
// drag its top end over the edge) and it walks down every step, end over
// end, the way slinkies do. Pull its top end and let go fast and it springs
// back and wobbles. At the bottom it waits, then climbs back up.
//
// The slinky is two ends and an arch between them; the coils are drawn along
// a curve from end to end. Walking flips the back end over the front one.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { find } from '../core/finds.js';
import { Spring } from '../core/spring.js';
import { stageCanvas, palette, gesture, clamp, ease } from './kit.js';

const COILS = 26;
const FLIP_S = 0.5; // one end-over-end flip
const STEPS = 4;

export default function slinky(el) {
  const canvas = el.querySelector('canvas');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  let stairs = []; // [{x, y, w}] top surfaces, left (high) to right (low)
  let tall = 80; // standing height
  let width = 60; // coil diameter
  // ends: a = the end on the stair, b = the other end
  const ends = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } };
  let state = 'stand'; // stand | flip | wait | climb
  let at = 0; // stair index of the standing slinky
  let flip = null; // { from, to, over, moving: 'a'|'b', t }
  let lean = { x: new Spring(0, { k: 120, d: 5 }), y: new Spring(0, { k: 120, d: 5 }) }; // top end offset (wobble)
  let held = null; // { dx, dy } while pulling the top end
  let timer = 0;
  let flips = 0;
  let wobble = 0;

  function layout() {
    cv.fit();
    col = palette(el);
    const { w, h } = cv;
    const stepW = Math.min(w / (STEPS + 1.2), 190);
    const stepH = Math.min(h / (STEPS + 2.6), 70);
    const x0 = Math.max(12, (w - stepW * (STEPS + 1)) / 2);
    stairs = [];
    for (let i = 0; i <= STEPS; i++) stairs.push({ x: x0 + i * stepW, y: h - 10 - (STEPS - i) * stepH, w: stepW });
    width = clamp(stepW * 0.42, 34, 70);
    tall = clamp(stepH * 1.5, 56, 110);
    stand(at);
  }

  function base(i) {
    const s = stairs[i];
    return { x: s.x + s.w * 0.45, y: s.y };
  }
  function stand(i) {
    at = i;
    const p = base(i);
    ends.a = { ...p };
    ends.b = { x: p.x, y: p.y - tall };
    state = 'stand';
    flip = null;
  }

  // ---------- walking ----------
  function startWalk() {
    if (state !== 'stand' || at >= STEPS) return;
    state = 'flip';
    flips = 0;
    // the top end (b) goes first, over to the next step; then the ends take turns
    beginFlip('b', base(at + 1), at + 1);
    sound.boing(110, 0.4);
  }
  function beginFlip(moving, to, step, final = false) {
    const other = moving === 'a' ? 'b' : 'a';
    const from = { ...ends[moving] };
    const pivot = ends[other];
    const over = { x: pivot.x + (to.x - pivot.x) * 0.25, y: Math.min(from.y, pivot.y) - tall * 0.9 };
    flip = { moving, from, to, over, step, final, t: 0 };
  }
  function stepFlip(dt) {
    flip.t += env.reduced ? 1 : dt / FLIP_S;
    const t = ease(clamp(flip.t, 0, 1));
    const { from, over, to } = flip;
    const u = 1 - t;
    ends[flip.moving] = {
      x: u * u * from.x + 2 * u * t * over.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * over.y + t * t * to.y,
    };
    if (flip.t < 1) return;
    sound.thud(60, 0.35);
    flips++;
    if (flip.final) {
      finishWalk();
      return;
    }
    const other = flip.moving === 'a' ? 'b' : 'a';
    if (flip.step >= STEPS) {
      // the trailing end comes down on the pile at the bottom
      beginFlip(other, { x: to.x + width * 0.3, y: stairs[STEPS].y }, STEPS, true);
      return;
    }
    beginFlip(other, base(flip.step + 1), flip.step + 1);
  }
  function finishWalk() {
    flip = null;
    state = 'wait';
    timer = 2.2;
    at = STEPS;
    if (flips >= STEPS) {
      find('slinky');
      ui.broke(1);
    }
    flips = 0;
  }

  // ---------- input ----------
  const topEnd = () => (state === 'stand' ? { x: ends.b.x + lean.x.x, y: ends.b.y + lean.y.x } : null);
  let downAt = null;
  gesture(canvas, {
    down(p) {
      if (state !== 'stand') return false;
      const t = topEnd();
      const mid = { x: (ends.a.x + t.x) / 2, y: (ends.a.y + t.y) / 2 };
      if (Math.hypot(p.x - mid.x, p.y - mid.y) > tall * 0.9 + width * 0.5) return false;
      downAt = p;
      held = { dx: t.x - p.x, dy: t.y - p.y };
      sound.squeak(0.2);
      return true;
    },
    move(p) {
      if (!held) return;
      const max = tall * 2.6;
      let dx = p.x + held.dx - ends.b.x;
      let dy = p.y + held.dy - ends.b.y;
      const d = Math.hypot(dx, dy);
      if (d > max) {
        dx *= max / d;
        dy *= max / d;
      }
      lean.x.set(dx);
      lean.y.set(dy);
      if (d > 20) sound.squeak(Math.min(1, d / max));
    },
    up(p) {
      if (!held) return;
      held = null;
      const moved = Math.hypot(p.x - downAt.x, p.y - downAt.y);
      const t = topEnd();
      // dropped past the stair's edge, or a plain tap: off it goes
      const edge = stairs[at].x + stairs[at].w;
      if (at < STEPS && (moved < 8 || t.x > edge)) {
        lean.x.set(0);
        lean.y.set(0);
        startWalk();
        return;
      }
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > 900 || Math.hypot(lean.x.x, lean.y.x) > tall * 1.2) {
        find('slinkyflick');
        sound.boing(90, 0.8);
        wobble = 1;
      }
      // the spring takes it home with a wobble
      lean.x.target = 0;
      lean.y.target = 0;
    },
  });

  // keyboard: Enter or Space tips it
  canvas.parentElement.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target === el) {
      e.preventDefault();
      startWalk();
    }
  });
  el.tabIndex = 0;
  el.setAttribute('aria-label', 'Slinky on stairs. Press Enter to tip it down the stairs.');

  // ---------- drawing ----------
  function curvePoint(a, c, b, t) {
    const u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
  }
  function draw() {
    cv.clear();
    canvas.dataset.at = `${(ends.a.x / cv.w).toFixed(3)},${((ends.a.y - tall / 2) / cv.h).toFixed(3)}`;
    // stairs: solid ink blocks
    ctx.fillStyle = col.fg;
    for (let i = 0; i < stairs.length; i++) {
      const s = stairs[i];
      const right = i === stairs.length - 1 ? cv.w : stairs[i + 1].x;
      ctx.fillRect(s.x, s.y, right - s.x + 1, cv.h - s.y);
    }
    const a = ends.a;
    const b = state === 'stand' ? topEnd() : ends.b;
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    // the arch rises as the ends separate sideways, sags as they are pulled straight
    const sideways = Math.abs(b.x - a.x);
    const lift = state === 'stand' ? 0 : Math.max(0, tall * 0.8 - span * 0.15) + sideways * 0.35;
    const c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
    ctx.lineWidth = Math.max(2.5, width * 0.07);
    for (let i = 0; i <= COILS; i++) {
      const t = i / COILS;
      const p = curvePoint(a, c, b, t);
      // tangent from a short step either side (the end coils included)
      const p0 = curvePoint(a, c, b, Math.max(0, t - 0.01));
      const p1 = curvePoint(a, c, b, Math.min(1, t + 0.01));
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x) + Math.PI / 2;
      ctx.strokeStyle = i % 2 ? col.accent : col.fg;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, width / 2, Math.max(2, width * 0.12), ang, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  return {
    activate() {
      layout();
      draw();
    },
    resize() {
      layout();
      draw();
    },
    update(dt) {
      if (!stairs.length) layout();
      let busy = !!held;
      if (state === 'flip') {
        stepFlip(dt);
        busy = true;
      } else if (state === 'wait') {
        timer -= dt;
        if (timer <= 0) {
          state = 'climb';
          timer = env.reduced ? 0 : 0.7;
        }
        busy = true;
      } else if (state === 'climb') {
        timer -= dt;
        if (timer <= 0) {
          stand(0);
          rebuilt();
          sound.boing(150, 0.3);
        }
        busy = true;
      }
      if (!held && (!lean.x.idle || !lean.y.idle)) {
        lean.x.step(dt);
        lean.y.step(dt);
        busy = true;
      }
      wobble = Math.max(0, wobble - dt);
      draw();
      return busy;
    },
    deactivate() {
      held = null;
    },
    reset() {
      held = null;
      lean.x.set(0);
      lean.y.set(0);
      if (stairs.length) stand(0);
    },
  };
}

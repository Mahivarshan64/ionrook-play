// RUBBER tray: a stress ball with a face. Press it and it squashes away from
// your finger, bulges out the sides and squints; let go and it wobbles back.
// Squeeze it ten times in a few seconds and it asks you to stop.
//
// The ball is a ring of points pulled toward a rest shape (shape matching)
// and tied to its neighbours, like the slime. A press dents the ring and
// squashes the rest shape along the press direction.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { stageCanvas, palette, gesture, clamp } from './kit.js';

const N = 30;
const SHAPE_K = 60;
const EDGE_K = 260;
const DAMP = 7;
const PLEASE_COUNT = 10;
const PLEASE_WINDOW = 6000;

export default function stress(el) {
  const canvas = el.querySelector('canvas');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  let R = 60;
  const home = { x: 0, y: 0 };
  let pts = [];
  let rest = 0;
  let squash = 0; // 0..1, eased toward its target
  let squashT = 0;
  let dir = { x: 0, y: 1 }; // squash axis (down onto the floor)
  let press = null; // { x, y } finger while held
  let presses = []; // timestamps
  let please = 0; // seconds the "please." bubble stays
  let energy = 0;

  function build() {
    cv.fit();
    col = palette(el);
    R = clamp(Math.min(cv.w, cv.h) * 0.3, 44, 110);
    home.x = cv.w / 2;
    home.y = cv.h * 0.56;
    pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const ox = Math.cos(a) * R;
      const oy = Math.sin(a) * R;
      pts.push({ x: home.x + ox, y: home.y + oy, vx: 0, vy: 0, ox, oy });
    }
    rest = 2 * R * Math.sin(Math.PI / N);
  }

  // rest offset of point i under the current squash: short along dir, wide across it
  function target(p) {
    const along = p.ox * dir.x + p.oy * dir.y;
    const across = -p.ox * dir.y + p.oy * dir.x;
    const a = along * (1 - 0.3 * squash);
    const c = across * (1 + 0.2 * squash);
    return { x: a * dir.x - c * dir.y, y: a * dir.y + c * dir.x };
  }

  function centroid() {
    let x = 0;
    let y = 0;
    for (const p of pts) {
      x += p.x;
      y += p.y;
    }
    return { x: x / N, y: y / N };
  }

  function step(h) {
    squash += (squashT - squash) * Math.min(1, h * (squashT > squash ? 22 : 9));
    const m = centroid();
    // the ball sits still: its centre drifts home
    const cx = m.x + (home.x - m.x) * 0.5;
    // squashed, it stays on the floor: the middle sinks as the top comes down
    const cy = m.y + (home.y + R * 0.3 * squash - m.y) * 0.5;
    energy = 0;
    for (let i = 0; i < N; i++) {
      const p = pts[i];
      const t = target(p);
      let ax = (cx + t.x - p.x) * SHAPE_K;
      let ay = (cy + t.y - p.y) * SHAPE_K;
      for (const j of [(i + 1) % N, (i + N - 1) % N]) {
        const q = pts[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - rest * (1 + 0.1 * squash)) * EDGE_K;
        ax += (dx / d) * f;
        ay += (dy / d) * f;
      }
      ax -= p.vx * DAMP;
      ay -= p.vy * DAMP;
      p.vx += ax * h;
      p.vy += ay * h;
    }
    for (const p of pts) {
      p.x += p.vx * h;
      p.y += p.vy * h;
      // the finger is a ball: points near it get pushed in
      if (press) {
        const ball = R * 0.38;
        const dx = p.x - press.x;
        const dy = p.y - press.y;
        const d = Math.hypot(dx, dy);
        if (d < ball && d > 0.01) {
          p.x = press.x + (dx / d) * ball;
          p.y = press.y + (dy / d) * ball;
        }
      }
      energy += Math.abs(p.vx) + Math.abs(p.vy);
    }
  }

  function squeeze(p) {
    const m = centroid();
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const d = Math.hypot(dx, dy);
    // it squashes down onto the floor, wherever you press; the finger dents it
    dir = { x: 0, y: 1 };
    press = d < R * 0.25 ? { x: m.x, y: m.y - R * 0.95 } : { x: m.x - (dx / d) * R * 0.95, y: m.y - (dy / d) * R * 0.95 };
    squashT = 1;
    sound.squeak(0.55);
    find('squeeze');
    const now = performance.now();
    presses = presses.filter((t) => now - t < PLEASE_WINDOW);
    presses.push(now);
    if (presses.length >= PLEASE_COUNT) {
      presses = [];
      please = 2.6;
      ui.broke(1);
      find('please');
      sound.duck(0.4);
    }
    if (env.reduced) squash = 1;
  }
  function letGo() {
    press = null;
    squashT = 0;
    sound.boing(140, 0.45);
    // a little kick outward so it wobbles back
    const m = centroid();
    for (const p of pts) {
      p.vx += (p.x - m.x) * 2.2;
      p.vy += (p.y - m.y) * 2.2;
    }
    if (env.reduced) {
      squash = 0;
      build();
    }
  }

  gesture(canvas, {
    down(p) {
      const m = centroid();
      if (Math.hypot(p.x - m.x, p.y - m.y) > R * 1.35) return false;
      squeeze(p);
      return true;
    },
    move(p) {
      if (!press) return;
      // follow the finger a little, never through the ball
      const m = centroid();
      const dx = p.x - m.x;
      const dy = p.y - m.y;
      const d = Math.hypot(dx, dy) || 1;
      const r = Math.max(d, R * 0.8);
      press = { x: m.x + (dx / d) * r, y: m.y + (dy / d) * r };
    },
    up() {
      if (press) letGo();
    },
  });

  // keyboard: Enter or Space squeezes
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'Stress ball. Press Enter to squeeze it.');
  el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target === el && !e.repeat) {
      e.preventDefault();
      const m = centroid();
      squeeze({ x: m.x, y: m.y });
    }
  });
  el.addEventListener('keyup', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && press) letGo();
  });

  // ---------- drawing ----------
  function draw() {
    cv.clear();
    if (!pts.length) return;
    // the shadow: an ink ellipse on the floor, wider when squashed
    const m = centroid();
    ctx.fillStyle = col.fg;
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.ellipse(home.x, home.y + R * 1.12, R * (0.85 + 0.3 * squash), R * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    // body: closed Catmull-Rom through the ring
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const p0 = pts[(i + N - 1) % N];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % N];
      const p3 = pts[(i + 2) % N];
      if (i === 0) ctx.moveTo(p1.x, p1.y);
      ctx.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
    }
    ctx.closePath();
    ctx.fillStyle = col.accent;
    ctx.fill();
    // face, riding the blob's middle and squashing with it
    const sq = squash;
    const eyeDx = R * (0.32 + 0.1 * sq);
    const eyeY = m.y - R * 0.12;
    // the face is always Ink: it sits on the accent, never on the page
    ctx.strokeStyle = '#16130F';
    ctx.fillStyle = '#16130F';
    ctx.lineWidth = Math.max(2.5, R * 0.06);
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      const ex = m.x + s * eyeDx;
      if (sq > 0.4) {
        // squint: > <
        const k = R * 0.09;
        ctx.beginPath();
        ctx.moveTo(ex - s * k, eyeY - k);
        ctx.lineTo(ex + s * k, eyeY);
        ctx.lineTo(ex - s * k, eyeY + k);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, R * 0.065, R * 0.09 * (1 - sq), 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // mouth: a calm line, a wobbly grimace when squeezed, an "o" when pleading
    const my = m.y + R * 0.22;
    const mw = R * (0.22 + 0.16 * sq);
    ctx.beginPath();
    if (please > 0) {
      ctx.ellipse(m.x, my, R * 0.07, R * 0.09, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (sq > 0.3) {
      const waves = 4;
      ctx.moveTo(m.x - mw, my);
      for (let i = 1; i <= waves * 2; i++) ctx.lineTo(m.x - mw + (i / (waves * 2)) * mw * 2, my + (i % 2 ? -1 : 1) * R * 0.05);
      ctx.stroke();
    } else {
      ctx.moveTo(m.x - mw * 0.7, my);
      ctx.quadraticCurveTo(m.x, my + R * 0.08, m.x + mw * 0.7, my);
      ctx.stroke();
    }
    // the bubble
    if (please > 0) {
      const a = clamp(please / 0.3, 0, 1);
      const fs = clamp(R * 0.3, 16, 26);
      ctx.font = `600 ${fs}px "Shantell Sans", system-ui, sans-serif`;
      const text = 'please.';
      const tw = ctx.measureText(text).width;
      const bx = clamp(m.x + R * 0.55, 8, cv.w - tw - 30);
      const by = Math.max(8, m.y - R * 1.25 - fs * 1.6);
      ctx.globalAlpha = a;
      ctx.fillStyle = col.fg;
      roundRect(bx, by, tw + 24, fs * 1.6, fs * 0.8);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx + 14, by + fs * 1.6 - 1);
      ctx.lineTo(bx + 10, by + fs * 1.6 + 10);
      ctx.lineTo(bx + 26, by + fs * 1.6 - 1);
      ctx.fill();
      ctx.fillStyle = col.bg;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + 12, by + fs * 0.82);
      ctx.globalAlpha = 1;
    }
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    activate() {
      if (!pts.length || canvas.clientWidth !== cv.w) build();
      draw();
    },
    resize() {
      build();
      draw();
    },
    update(dt) {
      if (!pts.length) build();
      const n = Math.ceil(dt / (1 / 240));
      for (let i = 0; i < n; i++) step(dt / n);
      please = Math.max(0, please - dt);
      draw();
      return !!press || energy > N * 0.8 || Math.abs(squash - squashT) > 0.01 || please > 0;
    },
    deactivate() {
      if (press) letGo();
    },
    reset() {
      press = null;
      squash = squashT = 0;
      presses = [];
      please = 0;
      build();
    },
  };
}

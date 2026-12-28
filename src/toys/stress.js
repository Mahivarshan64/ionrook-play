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
import { lit, floorShadow, alpha } from './gloss.js';
import { input } from '../core/input.js';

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
    R = clamp(Math.min(cv.w, cv.h) * 0.36, 50, 130);
    home.x = cv.w / 2;
    home.y = cv.h * 0.54;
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
    const m = centroid();
    floorShadow(ctx, home.x + R * 0.1, home.y + R * 1.08, R * (1.05 + 0.35 * squash), R * 0.2, 0.95);
    // pink light on the floor under it
    ctx.save();
    ctx.translate(home.x, home.y + R * 1.12);
    ctx.scale(1.5, 0.22);
    const fl = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R);
    fl.addColorStop(0, alpha(col.accent, 0.3));
    fl.addColorStop(1, alpha(col.accent, 0));
    ctx.fillStyle = fl;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    ctx.restore();
    const body = new Path2D();
    let x0 = 1e9;
    let x1 = -1e9;
    let y0 = 1e9;
    let y1 = -1e9;
    for (let i = 0; i < N; i++) {
      const p0 = pts[(i + N - 1) % N];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % N];
      const p3 = pts[(i + 2) % N];
      if (i === 0) body.moveTo(p1.x, p1.y);
      body.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
      x0 = Math.min(x0, p1.x);
      x1 = Math.max(x1, p1.x);
      y0 = Math.min(y0, p1.y);
      y1 = Math.max(y1, p1.y);
    }
    body.closePath();
    // squeezed, it goes red
    lit(cv, body, col.accent, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { deep: '#b3265f' });
    const sq = squash;
    if (sq > 0.02) {
      ctx.fillStyle = `rgba(255,46,31,${0.32 * sq})`;
      ctx.fill(body);
    }
    ctx.save();
    ctx.clip(body);
    // cheeks
    for (const s of [-1, 1]) {
      const bx = m.x + s * R * (0.56 + 0.1 * sq);
      const by = m.y + R * 0.2;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, R * 0.24);
      g.addColorStop(0, 'rgba(255,60,90,0.55)');
      g.addColorStop(1, 'rgba(255,60,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(bx - R * 0.3, by - R * 0.3, R * 0.6, R * 0.6);
    }
    ctx.restore();
    const eyeDx = R * (0.31 + 0.08 * sq);
    const eyeY = m.y - R * 0.12;
    const rc = canvas.getBoundingClientRect();
    const see = input.present || input.down;
    const lx = see ? input.x - rc.left - m.x : Math.sin(performance.now() / 1900) * 90;
    const ly = see ? input.y - rc.top - eyeY : 10;
    const ld = Math.hypot(lx, ly) || 1;
    const look = Math.min(1, ld / 80);
    ctx.strokeStyle = '#16130F';
    ctx.lineWidth = Math.max(2.5, R * 0.06);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of [-1, 1]) {
      const ex = m.x + s * eyeDx;
      const k = R * 0.12;
      if (sq > 0.4) {
        // screwed shut: > <
        ctx.beginPath();
        ctx.moveTo(ex - s * k, eyeY - k);
        ctx.lineTo(ex + s * k, eyeY);
        ctx.lineTo(ex - s * k, eyeY + k);
        ctx.stroke();
      } else {
        const er = R * 0.2;
        ctx.fillStyle = '#fffdf6';
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, er, er * 1.12 * (1 - sq), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#16130F';
        const px = ex + (lx / ld) * look * er * 0.42;
        const py = eyeY + (ly / ld) * look * er * 0.46;
        ctx.beginPath();
        ctx.arc(px, py, er * 0.54, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(px + er * 0.17, py - er * 0.2, er * 0.17, 0, Math.PI * 2);
        ctx.fill();
        // worried brows
        ctx.beginPath();
        ctx.moveTo(ex - s * er * 0.8, eyeY - er * 1.75);
        ctx.lineTo(ex + s * er * 0.9, eyeY - er * 1.4);
        ctx.stroke();
      }
    }
    const my = m.y + R * 0.32;
    if (please > 0) {
      ctx.fillStyle = '#16130F';
      ctx.beginPath();
      ctx.ellipse(m.x, my, R * 0.1, R * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (sq > 0.3) {
      // clenched teeth
      const w = R * (0.22 + 0.2 * sq);
      const h = R * 0.15;
      const mouth = new Path2D();
      mouth.ellipse(m.x, my, w, h, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fffdf6';
      ctx.fill(mouth);
      ctx.save();
      ctx.clip(mouth);
      ctx.lineWidth = Math.max(1.5, R * 0.025);
      ctx.beginPath();
      ctx.moveTo(m.x - w, my);
      ctx.lineTo(m.x + w, my);
      for (let i = -2; i <= 2; i++) {
        ctx.moveTo(m.x + (i * w) / 2.5, my - h);
        ctx.lineTo(m.x + (i * w) / 2.5, my + h);
      }
      ctx.stroke();
      ctx.restore();
      ctx.lineWidth = Math.max(2.5, R * 0.05);
      ctx.stroke(mouth);
      // sweat
      ctx.fillStyle = '#bfe6ff';
      for (const [sx, sy] of [[-0.92, -0.62], [0.98, -0.5], [0.72, -0.9]]) {
        ctx.beginPath();
        ctx.ellipse(m.x + sx * R * (1.1 + sq * 0.2), m.y + sy * R, R * 0.05, R * 0.085, sx * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      const mw = R * 0.17;
      ctx.beginPath();
      ctx.moveTo(m.x - mw, my);
      ctx.quadraticCurveTo(m.x, my + R * 0.1, m.x + mw, my);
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
      return true; // it watches you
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

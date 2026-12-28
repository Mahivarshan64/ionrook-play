// Lines you can play between chapters. Each gap that would otherwise be an
// empty slide gets a set, drawn on one canvas in the gap's scene:
//   harp     strings across the screen: cross one and it sounds; scrolling
//            plays them too, one by one
//   needles  compass needles that all turn to face the pointer
//   orbits   rings round the planet that bend away from the pointer
//   curtain  hanging cords you brush through
// The pointer is read straight from input, so nothing here blocks scrolling.

import { env } from '../core/env.js';
import { input } from '../core/input.js';
import { sound } from '../core/sound.js';
import { find } from '../core/finds.js';
import { addTick, wake } from '../core/loop.js';

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (i, root = 147) => root * 2 ** (SCALE[i % SCALE.length] / 12);

function sheet(sc) {
  const c = document.createElement('canvas');
  c.className = 's-lines';
  sc.appendChild(c);
  const ctx = c.getContext('2d');
  const s = { c, ctx, w: innerWidth, h: innerHeight };
  c.width = Math.round(s.w * env.dpr);
  c.height = Math.round(s.h * env.dpr);
  ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
  const cs = getComputedStyle(sc);
  s.a = cs.getPropertyValue('--gap-a').trim();
  s.b = cs.getPropertyValue('--gap-b').trim();
  return s;
}

// runs draw(dt, pointer) while the gap is on screen and something moves
function player(sc, draw) {
  const s = sheet(sc);
  let on = false;
  let p = 0;
  let still = 0;
  let last = null;
  const stop = addTick((dt) => {
    if (!on) return false;
    const live = input.present && input.x > -999;
    const pt = live ? { x: input.x, y: input.y } : null;
    s.ctx.clearRect(0, 0, s.w, s.h);
    const busy = draw(s, Math.min(dt, 1 / 30), pt, last, p);
    last = pt;
    still = busy ? 0 : still + dt;
    return still < 0.4;
  });
  return {
    progress(v) {
      p = v;
      still = 0;
      wake();
    },
    toggle(v) {
      on = v;
      last = null;
      wake();
    },
    dispose() {
      stop();
      s.c.remove();
    },
  };
}

let played = 0;
function sounded() {
  if (++played >= 6) find('harp');
}

export function harp(sc) {
  const n = env.compact ? 7 : 9;
  const str = Array.from({ length: n }, (_, i) => ({ amp: 0, v: 0, at: 0.5, bent: 0, auto: 0.36 + (i / n) * 0.3, done: false }));
  return player(sc, (s, dt, pt, last, p) => {
    const { ctx, w, h } = s;
    let busy = false;
    ctx.strokeStyle = s.a;
    str.forEach((q, i) => {
      const y = h * (0.16 + (i / (n - 1)) * 0.68);
      const reach = 58;
      let bend = 0;
      if (pt && Math.abs(pt.y - y) < reach && q.hold) {
        bend = pt.y - y;
        q.at = pt.x / w;
      }
      // caught when the pointer crosses it, let go when it's pulled too far
      if (pt && last && !q.hold && (last.y - y) * (pt.y - y) <= 0 && Math.abs(last.y - pt.y) > 0.5) {
        q.hold = true;
        q.at = pt.x / w;
      }
      if (q.hold && (!pt || Math.abs(pt.y - y) >= reach)) {
        q.hold = false;
        q.v = 0;
        q.amp = Math.sign((last || pt || { y }).y - y) * 34;
        sound.pluck(note(n - 1 - i), 0.65);
        sounded();
      }
      // scrolling plays them by itself, softly
      if (p > q.auto && !q.done) {
        q.done = true;
        if (!pt || env.touch) {
          q.amp = 16;
          sound.pluck(note(n - 1 - i), 0.3);
        }
      } else if (p < q.auto - 0.02) q.done = false;
      if (!q.hold) {
        q.v += -q.amp * 5200 * dt - q.v * 5.5 * dt;
        q.amp += q.v * dt;
      } else q.amp = bend;
      const b = q.hold ? bend : q.amp;
      if (Math.abs(b) > 0.3 || Math.abs(q.v) > 4) busy = true;
      ctx.lineWidth = 1.5 + (i / n) * 3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      if (q.hold) {
        const x = q.at * w;
        ctx.lineTo(x, y + b);
        ctx.lineTo(w, y);
      } else {
        const x = q.at * w;
        ctx.bezierCurveTo(x * 0.5, y + b * 1.3, w - (w - x) * 0.5, y + b * 1.3, w, y);
      }
      ctx.stroke();
    });
    return busy;
  });
}

export function needles(sc) {
  const step = env.compact ? 46 : 64;
  let cells = null;
  let turned = 0;
  return player(sc, (s, dt, pt, last, p) => {
    const { ctx, w, h } = s;
    if (!cells) {
      cells = [];
      const cols = Math.round(w / step);
      const rows = Math.round(h / step);
      for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) cells.push({ x: (c * w) / cols, y: (r * h) / rows, a: Math.random() * 6.28, v: 0 });
    }
    // B's colour opens from the magnet's spot
    const cx = w * 0.5;
    const cy = h * 0.55;
    const k = Math.min(1, Math.max(0, (p - 0.42) / 0.2));
    const R = (1 - (1 - k) ** 2) * Math.hypot(w, h);
    if (R > 0) {
      ctx.fillStyle = s.b;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
    }
    // no pointer: they follow a point that wanders with the scroll
    const T = pt || { x: w * (0.5 + 0.42 * Math.sin(p * 9)), y: h * (0.5 + 0.34 * Math.cos(p * 7)) };
    let busy = false;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#16130f';
    const L = step * 0.36;
    ctx.lineWidth = env.compact ? 3 : 4;
    ctx.beginPath();
    for (const c of cells) {
      const goal = Math.atan2(T.y - c.y, T.x - c.x);
      const d = Math.atan2(Math.sin(goal - c.a), Math.cos(goal - c.a));
      const near = 1 - Math.min(1, Math.hypot(T.x - c.x, T.y - c.y) / Math.max(w, h));
      c.v += d * (30 + near * 160) * dt - c.v * 5 * dt;
      c.a += c.v * dt;
      if (Math.abs(c.v) > 0.05) busy = true;
      const l = L * (0.55 + near * 0.75);
      const ca = Math.cos(c.a) * l;
      const sa = Math.sin(c.a) * l;
      ctx.moveTo(c.x - ca, c.y - sa);
      ctx.lineTo(c.x + ca, c.y + sa);
    }
    ctx.stroke();
    if (pt && last && Math.hypot(pt.x - last.x, pt.y - last.y) > 3 && ++turned === 40) find('needles');
    return busy;
  });
}

export function orbits(sc, geo) {
  const ringsN = 4;
  let ph = 0;
  return player(sc, (s, dt, pt, last, p) => {
    const g = geo(p);
    const show = Math.min(1, Math.max(0, (g.z - 0.75) / 0.25));
    if (show <= 0) return false;
    ph += dt;
    const { ctx } = s;
    ctx.strokeStyle = s.a;
    ctx.fillStyle = s.a;
    ctx.globalAlpha = show;
    for (let r = 0; r < ringsN; r++) {
      const rx = g.R0 * (1.7 + r * 0.75) * (0.7 + show * 0.3);
      const ry = rx * 0.3;
      const tilt = -0.22 + r * 0.035;
      const at = (t) => {
        const x = Math.cos(t) * rx;
        const y = Math.sin(t) * ry;
        let X = g.x + x * Math.cos(tilt) - y * Math.sin(tilt);
        let Y = g.y + x * Math.sin(tilt) + y * Math.cos(tilt);
        if (pt) {
          const dx = X - pt.x;
          const dy = Y - pt.y;
          const d = Math.hypot(dx, dy) || 1;
          const f = 46 * Math.exp(-(d * d) / 9000);
          X += (dx / d) * f;
          Y += (dy / d) * f;
        }
        return [X, Y];
      };
      ctx.lineWidth = r ? 1.6 : 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 72; i++) {
        // the far half of each ring passes behind the planet
        const t = (i / 72) * Math.PI * 2;
        const [X, Y] = at(t);
        const behind = Math.sin(t) < 0 && Math.hypot(X - g.x, Y - g.y) < g.R;
        if (behind || i === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.stroke();
      const [mx, my] = at(ph * (0.9 - r * 0.16) + r * 2.1);
      ctx.beginPath();
      ctx.arc(mx, my, 4 + ((r * 7) % 5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return true;
  });
}

export function curtain(sc) {
  const n = env.compact ? 9 : 17;
  const cords = Array.from({ length: n }, () => ({ x: 0, v: 0, y: 0.6 }));
  return player(sc, (s, dt, pt, last, p) => {
    const { ctx, w, h } = s;
    // the lights go out in columns, every other one first
    const cw = w / n;
    ctx.fillStyle = s.b;
    for (let i = 0; i < n; i++) {
      const t0 = 0.2 + (i % 2) * 0.12 + (i / n) * 0.06;
      const k = Math.min(1, Math.max(0, (p - t0) / 0.18));
      const e = k * k;
      if (i % 2) ctx.fillRect(i * cw - 0.5, 0, cw + 1, h * e);
      else ctx.fillRect(i * cw - 0.5, h * (1 - e), cw + 1, h * e + 1);
    }
    let busy = false;
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ede8df';
    ctx.fillStyle = '#ede8df';
    ctx.globalAlpha = 1 - Math.min(1, Math.max(0, (p - 0.6) / 0.12));
    cords.forEach((c, i) => {
      const x0 = (i + 0.5) * cw;
      if (pt && last && (last.x - x0) * (pt.x - x0) <= 0 && Math.abs(pt.x - last.x) > 0.5) {
        c.v += Math.max(-1400, Math.min(1400, (pt.x - last.x) * 60));
        c.y = Math.min(0.95, Math.max(0.2, pt.y / h));
        sound.pluck(note(i % 11, 196), 0.45);
        sounded();
      }
      c.v += -c.x * 90 * dt - c.v * 1.9 * dt;
      c.x += c.v * dt;
      if (Math.abs(c.x) > 0.4 || Math.abs(c.v) > 4) busy = true;
      const len = h * (0.52 + ((i * 37) % 11) * 0.03);
      ctx.beginPath();
      ctx.moveTo(x0, 0);
      ctx.quadraticCurveTo(x0 + c.x * 0.4, len * 0.6, x0 + c.x, len);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0 + c.x, len, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
    return busy;
  });
}

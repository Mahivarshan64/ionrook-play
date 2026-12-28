// CHAOS tray: play-dough. Press on the lump and drag to pull and smear it;
// press just outside and push into it to dent it. It keeps whatever shape
// you give it (plastic, not springy) and its volume never changes. Bake it
// and it browns, cracks and goes hard; squash it (or wait) and it's a fresh
// lump again.
//
// The lump is a ring of points: tools move the points, then the ring is
// re-spaced, smoothed a little and pushed out or in to keep its area.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { find } from '../core/finds.js';
import { wake } from '../core/loop.js';
import { stageCanvas, palette, gesture, clamp, ease } from './kit.js';
import { lit, mix, floorShadow } from './gloss.js';

const SCULPT_AT = 320; // px of clay moved before it counts as sculpting
const BAKED_FOR = 8; // seconds a bake lasts before it's squashed back
const SQUASH_S = 0.45;

export default function dough(el) {
  const canvas = el.querySelector('canvas');
  const bakeBtn = el.querySelector('.dough-bake');
  const squashBtn = el.querySelector('.dough-squash');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  const N = env.breakpoint === 'phone' ? 44 : 56;
  let pts = [];
  let area0 = 0;
  let R0 = 80;
  let tool = null; // { mode: 'pull'|'push', x, y }
  let settle = 0; // seconds of smoothing left after a tool lets go
  let moved = 0;
  let sculpted = false;
  let baked = 0; // 0..1 bake progress (browning)
  let bakedFor = 0;
  let isBaked = false;
  let cracks = [];
  let squash = null; // { from: [{x,y}], to: [{x,y}], t }
  let stopHum = null; // the oven, while it bakes

  function lump() {
    const cx = cv.w / 2;
    const cy = cv.h * 0.55;
    const out = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      // a lump: wider than tall, flat underneath
      const r = R0 * (1 + 0.04 * Math.sin(a * 3 + 1));
      let y = Math.sin(a) * r * 0.78;
      if (y > R0 * 0.5) y = R0 * 0.5 + (y - R0 * 0.5) * 0.3;
      out.push({ x: cx + Math.cos(a) * r * 1.15, y: cy + y });
    }
    return out;
  }
  function build() {
    cv.fit();
    col = palette(el);
    R0 = clamp(Math.min(cv.w * 0.22, cv.h * 0.3), 52, 130);
    pts = lump();
    area0 = Math.abs(area(pts));
    tool = null;
    squash = null;
    unbake();
  }

  // ---------- geometry ----------
  function area(ps) {
    let a = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      const q = ps[(i + 1) % ps.length];
      a += p.x * q.y - q.x * p.y;
    }
    return a / 2;
  }
  function perimeter() {
    let l = 0;
    for (let i = 0; i < N; i++) {
      const q = pts[(i + 1) % N];
      l += Math.hypot(q.x - pts[i].x, q.y - pts[i].y);
    }
    return l;
  }
  function inside(x, y) {
    let c = false;
    for (let i = 0, j = N - 1; i < N; j = i++) {
      const a = pts[i];
      const b = pts[j];
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  }
  function nearest(x, y) {
    let d = Infinity;
    for (const p of pts) d = Math.min(d, Math.hypot(p.x - x, p.y - y));
    return d;
  }
  // even out the spacing along the outline
  function respace() {
    const L = [0];
    for (let i = 0; i < N; i++) {
      const q = pts[(i + 1) % N];
      L.push(L[i] + Math.hypot(q.x - pts[i].x, q.y - pts[i].y));
    }
    const total = L[N];
    if (!total) return;
    const out = [];
    let j = 0;
    for (let i = 0; i < N; i++) {
      const s = (i / N) * total;
      while (L[j + 1] < s) j++;
      const a = pts[j];
      const b = pts[(j + 1) % N];
      const t = (s - L[j]) / (L[j + 1] - L[j] || 1);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
    pts = out;
  }
  function smooth(k) {
    const out = pts.map((p, i) => {
      const a = pts[(i + N - 1) % N];
      const b = pts[(i + 1) % N];
      return { x: p.x + ((a.x + b.x) / 2 - p.x) * k, y: p.y + ((a.y + b.y) / 2 - p.y) * k };
    });
    pts = out;
  }
  // push every point along its normal so the area is what it was
  function keepVolume() {
    const a = area(pts);
    const sign = Math.sign(a) || 1;
    const push = (area0 - Math.abs(a)) / (perimeter() || 1);
    const out = pts.map((p, i) => {
      const prev = pts[(i + N - 1) % N];
      const next = pts[(i + 1) % N];
      let nx = next.y - prev.y;
      let ny = -(next.x - prev.x);
      const l = Math.hypot(nx, ny) || 1;
      nx = (nx / l) * sign;
      ny = (ny / l) * sign;
      return { x: clamp(p.x + nx * push, 6, cv.w - 6), y: clamp(p.y + ny * push, 6, cv.h - 6) };
    });
    pts = out;
  }
  function tidy(k) {
    respace();
    smooth(k);
    keepVolume();
  }

  // ---------- tools ----------
  function pull(p) {
    const dx = p.x - tool.x;
    const dy = p.y - tool.y;
    const rad = R0 * 0.55;
    for (const q of pts) {
      const d = Math.hypot(q.x - tool.x, q.y - tool.y);
      const w = Math.exp(-((d / rad) ** 2));
      q.x += dx * w;
      q.y += dy * w;
      moved += Math.hypot(dx, dy) * w * 0.25;
    }
  }
  function push(p) {
    const ball = Math.max(env.touch ? 30 : 24, R0 * 0.3);
    for (const q of pts) {
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < ball && d > 0.01) {
        moved += ball - d;
        q.x = p.x + (dx / d) * ball;
        q.y = p.y + (dy / d) * ball;
      }
    }
  }
  function worked() {
    if (!sculpted && moved > SCULPT_AT) {
      sculpted = true;
      find('sculpt');
      ui.broke(1);
    }
  }

  gesture(canvas, {
    down(p) {
      if (isBaked || squash || !pts.length) return false;
      if (inside(p.x, p.y)) tool = { mode: 'pull', x: p.x, y: p.y };
      else if (nearest(p.x, p.y) < (env.touch ? 56 : 40)) tool = { mode: 'push', x: p.x, y: p.y };
      else return false;
      sound.squeak(0.25);
      return true;
    },
    move(p) {
      if (!tool) return;
      if (tool.mode === 'pull') pull(p);
      else push(p);
      tool.x = p.x;
      tool.y = p.y;
      tidy(0.08);
      worked();
      if (Math.random() < 0.15) sound.squeak(0.15 + Math.random() * 0.2);
    },
    up() {
      if (!tool) return;
      tool = null;
      settle = env.reduced ? 0 : 0.25;
      sound.splat(0.25);
    },
  });

  // keyboard: arrows pull the side of the lump that faces that way
  el.tabIndex = 0;
  el.setAttribute('aria-label', 'Play-dough. Arrow keys pull it out on that side. Use the buttons to bake or squash it.');
  el.addEventListener('keydown', (e) => {
    const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = dirs[e.key];
    if (!d || e.target !== el || isBaked || squash) return;
    e.preventDefault();
    let best = pts[0];
    let bestDot = -Infinity;
    for (const q of pts) {
      const s = q.x * d[0] + q.y * d[1];
      if (s > bestDot) {
        bestDot = s;
        best = q;
      }
    }
    tool = { mode: 'pull', x: best.x, y: best.y };
    pull({ x: best.x + d[0] * 14, y: best.y + d[1] * 14 });
    tool = null;
    tidy(0.08);
    worked();
    sound.squeak(0.3);
    wake();
  });

  // ---------- bake and squash ----------
  function bake() {
    if (isBaked || squash) return;
    isBaked = true;
    bakedFor = BAKED_FOR;
    tool = null;
    bakeBtn.setAttribute('aria-pressed', 'true');
    bakeBtn.textContent = 'baking';
    makeCracks();
    find('bake');
    stopHum = sound.hum();
    if (env.reduced) baked = 1;
    wake();
  }
  function unbake() {
    stopHum?.();
    stopHum = null;
    isBaked = false;
    baked = 0;
    cracks = [];
    bakeBtn.setAttribute('aria-pressed', 'false');
    bakeBtn.textContent = 'bake it';
  }
  function makeCracks() {
    // a few jagged lines from inside the lump toward its edge
    cracks = [];
    let cx = 0;
    let cy = 0;
    for (const p of pts) {
      cx += p.x;
      cy += p.y;
    }
    cx /= N;
    cy /= N;
    const count = 4 + Math.floor(Math.random() * 3);
    for (let c = 0; c < count; c++) {
      const target = pts[Math.floor(Math.random() * N)];
      const start = 0.15 + Math.random() * 0.3;
      let x = cx + (target.x - cx) * start;
      let y = cy + (target.y - cy) * start;
      const line = [{ x, y }];
      const steps = 4 + Math.floor(Math.random() * 3);
      for (let s = 1; s <= steps; s++) {
        const t = start + ((0.95 - start) * s) / steps;
        x = cx + (target.x - cx) * t + (Math.random() - 0.5) * R0 * 0.18;
        y = cy + (target.y - cy) * t + (Math.random() - 0.5) * R0 * 0.18;
        line.push({ x, y });
      }
      cracks.push(line);
    }
  }
  function startSquash() {
    if (squash || !pts.length) return;
    const to = lump();
    // line the new lump up with the old outline so it squashes, not spins
    let c0 = 0;
    let best = Infinity;
    for (let s = 0; s < N; s++) {
      const d = Math.hypot(pts[s].x - to[0].x, pts[s].y - to[0].y);
      if (d < best) {
        best = d;
        c0 = s;
      }
    }
    const from = pts.slice(c0).concat(pts.slice(0, c0));
    squash = { from, to, t: env.reduced ? 1 : 0 };
    tool = null;
    sound.splat(0.7);
    wake();
  }
  bakeBtn.addEventListener('click', bake);
  squashBtn.addEventListener('click', startSquash);

  // ---------- drawing ----------
  function outline() {
    const p = new Path2D();
    for (let i = 0; i < N; i++) {
      const p0 = pts[(i + N - 1) % N];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % N];
      const p3 = pts[(i + 2) % N];
      if (i === 0) p.moveTo(p1.x, p1.y);
      p.bezierCurveTo(p1.x + (p2.x - p0.x) / 6, p1.y + (p2.y - p0.y) / 6, p2.x - (p3.x - p1.x) / 6, p2.y - (p3.y - p1.y) / 6, p2.x, p2.y);
    }
    p.closePath();
    return p;
  }
  // thumb prints and flecks, fixed to the lump
  const prints = Array.from({ length: 4 }, (_, i) => ({ u: -0.75 + i * 0.42 + Math.random() * 0.2, v: Math.random() * 0.5 - 0.3, r: 0.2 + Math.random() * 0.1, a: Math.random() * 3 }));
  const flecks = Array.from({ length: 40 }, () => ({ u: Math.random() * 2.2 - 1.1, v: Math.random() * 1.5 - 0.8, r: 0.5 + Math.random() * 1.1, l: Math.random() < 0.5 }));
  function draw() {
    cv.clear();
    if (!pts.length) return;
    let cx = 0;
    let cy = 0;
    for (const p of pts) {
      cx += p.x;
      cy += p.y;
    }
    canvas.dataset.at = `${(cx / N / cv.w).toFixed(3)},${(cy / N / cv.h).toFixed(3)},${(R0 / cv.w).toFixed(3)}`;
    let x0 = 1e9;
    let x1 = -1e9;
    let y0 = 1e9;
    let y1 = -1e9;
    for (const p of pts) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    // a steel tray under it
    const ty = cv.h * 0.55 + R0 * 0.66;
    const tw = Math.min(cv.w * 0.94, R0 * 4.6);
    const tx = cv.w / 2;
    floorShadow(ctx, tx, ty + 22, tw * 0.55, 16, 0.9);
    const st = ctx.createLinearGradient(tx - tw / 2, 0, tx + tw / 2, 0);
    ['#8d8880', '#d9d4ca', '#7c776f', '#bdb8ae', '#5d5952'].forEach((c, i) => st.addColorStop(i / 4, c));
    ctx.fillStyle = '#3a3630';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 9, tw / 2, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = st;
    ctx.beginPath();
    ctx.ellipse(tx, ty, tw / 2, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c4841';
    ctx.beginPath();
    ctx.ellipse(tx, ty + 2, tw * 0.465, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    floorShadow(ctx, (x0 + x1) / 2 + 8, Math.min(y1, ty + 6), (x1 - x0) * 0.56, 15, 0.75);
    const path = outline();
    const crust = mix(col.accent, '#9a4a12', baked * 0.8);
    lit(cv, path, crust, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, { gloss: 0.16, depth: 1.25, deep: mix(crust, '#5a2600', 0.5) });
    ctx.save();
    ctx.clip(path);
    const mx = cx / N;
    const my = cy / N;
    for (const q of prints) {
      const px = mx + q.u * R0;
      const py = my + q.v * R0;
      const g = ctx.createRadialGradient(px + q.r * R0 * 0.3, py + q.r * R0 * 0.35, 0, px, py, q.r * R0);
      g.addColorStop(0, 'rgba(255,255,255,0.16)');
      g.addColorStop(0.75, 'rgba(120,60,0,0.09)');
      g.addColorStop(1, 'rgba(90,40,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(px, py, q.r * R0, q.r * R0 * 0.8, q.a, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const q of flecks) {
      ctx.fillStyle = q.l ? 'rgba(255,255,255,0.22)' : 'rgba(90,40,0,0.12)';
      ctx.beginPath();
      ctx.arc(mx + q.u * R0, my + q.v * R0, q.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (baked > 0) {
      ctx.globalAlpha = baked;
      ctx.lineJoin = 'round';
      for (const [c, w, o] of [['rgba(255,220,160,0.5)', 2, 2], ['#3a1a06', 3.5, 0]]) {
        ctx.strokeStyle = c;
        ctx.lineWidth = w;
        for (const line of cracks) {
          ctx.beginPath();
          line.forEach((p, i) => (i ? ctx.lineTo(p.x + o, p.y + o) : ctx.moveTo(p.x + o, p.y + o)));
          ctx.stroke();
        }
      }
    }
    ctx.restore();
    // a press mark under the finger while pulling
    if (tool && tool.mode === 'pull') {
      ctx.fillStyle = '#16130F';
      ctx.globalAlpha = 0.16;
      ctx.beginPath();
      ctx.ellipse(tool.x, tool.y, 14, 11, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  return {
    activate() {
      if (!pts.length || canvas.clientWidth !== cv.w) build();
      draw();
    },
    resize() {
      // keep the sculpture unless the box changed size
      const w = cv.w;
      const h = cv.h;
      cv.fit();
      if (!pts.length || w !== cv.w || h !== cv.h) build();
      col = palette(el);
      draw();
    },
    update(dt) {
      if (!pts.length) build();
      let busy = !!tool;
      if (settle > 0) {
        settle -= dt;
        tidy(0.05);
        busy = true;
      }
      if (isBaked) {
        if (baked < 1) {
          baked = Math.min(1, baked + dt / 1.2);
          if (baked === 1) {
            bakeBtn.textContent = 'baked';
            stopHum?.();
            stopHum = null;
            sound.crack();
          }
        }
        bakedFor -= dt;
        if (bakedFor <= 0 && !squash) startSquash();
        busy = true;
      }
      if (squash) {
        squash.t = Math.min(1, squash.t + dt / SQUASH_S);
        const t = ease(squash.t);
        // a squash: down and wide first, then back up into a lump
        const flat = Math.sin(Math.PI * squash.t) * 0.35;
        const cyTo = cv.h * 0.55;
        pts = squash.to.map((q, i) => {
          const f = squash.from[i];
          const x = f.x + (q.x - f.x) * t;
          const y = f.y + (q.y - f.y) * t;
          return { x: cv.w / 2 + (x - cv.w / 2) * (1 + flat), y: cyTo + R0 * 0.5 + (y - cyTo - R0 * 0.5) * (1 - flat) };
        });
        if (squash.t >= 1) {
          pts = squash.to;
          area0 = Math.abs(area(pts));
          const wasBaked = isBaked;
          squash = null;
          unbake();
          sculpted = false;
          moved = 0;
          if (wasBaked) rebuilt();
        }
        busy = true;
      }
      draw();
      return busy;
    },
    deactivate() {
      tool = null;
      stopHum?.();
      stopHum = null;
    },
    reset() {
      build();
      sculpted = false;
      moved = 0;
      draw();
    },
  };
}

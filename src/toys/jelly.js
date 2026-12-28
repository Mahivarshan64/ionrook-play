// SATISFYING: a jelly cube on a plate. Grab it and pull, and it wobbles back.
// Swipe fast through it and it splits where you cut; five seconds later the
// halves slide back together and it heals.
//
// The cube is a lattice of points joined by springs (sides and diagonals),
// its bottom row stuck to the plate. A cut removes the springs that cross
// one column gap and slides the two sides' feet apart; healing puts them back.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { wake } from '../core/loop.js';
import { stageCanvas, palette, gesture, clamp } from './kit.js';
import { mix, alpha, dish, shine } from './gloss.js';

const K = 900; // spring stiffness (per unit mass)
const DAMP = 4;
const HEAL_S = 5;
const SLICE_SPEED = 900; // px/s
const GAP = 18; // how far apart the halves slide

export default function jelly(el) {
  const canvas = el.querySelector('canvas');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  const C = env.breakpoint === 'phone' ? 6 : 7; // columns of points
  const R = 6; // rows of points
  let pts = []; // { x, y, vx, vy, hx, hy, col, row }
  let springs = []; // { a, b, rest, gap } gap = column gap it crosses, or -1
  let cuts = []; // [{ gap, t }] open cuts and how long they've been open
  let size = 0;
  let plate = { x: 0, y: 0, w: 0 };
  let grab = null; // { i, ox, oy, x, y }
  let blade = null; // last blade point
  let energy = 0;
  let jiggled = false;

  const idx = (c, r) => r * C + c;

  function build() {
    cv.fit();
    col = palette(el);
    size = clamp(Math.min(cv.w * 0.6, cv.h * 0.56), 120, 240);
    const x0 = (cv.w - size) / 2;
    const y0 = cv.h * 0.78 - size;
    plate = { x: cv.w / 2, y: y0 + size, w: size * 1.6 };
    pts = [];
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const x = x0 + (c / (C - 1)) * size;
        const y = y0 + (r / (R - 1)) * size;
        pts.push({ x, y, vx: 0, vy: 0, hx: x, hy: y, col: c, row: r });
      }
    }
    springs = [];
    const link = (a, b, gap = -1) => springs.push({ a, b, rest: Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y), gap });
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        if (c < C - 1) link(idx(c, r), idx(c + 1, r), c);
        if (r < R - 1) link(idx(c, r), idx(c, r + 1));
        if (c < C - 1 && r < R - 1) {
          link(idx(c, r), idx(c + 1, r + 1), c);
          link(idx(c + 1, r), idx(c, r + 1), c);
        }
      }
    }
    cuts = [];
    grab = null;
  }

  // the feet slide apart at each open cut: everything right of it moves over
  const opening = (cut) => (cut.t < HEAL_S ? Math.min(1, cut.t / 0.25) : Math.max(0, 1 - (cut.t - HEAL_S) / 0.6));
  function footShift(c) {
    let s = 0;
    let total = 0;
    for (const cut of cuts) {
      const o = GAP * opening(cut);
      if (c > cut.gap) s += o;
      total += o;
    }
    // keep the whole thing centred
    return s - total / 2;
  }
  const isCut = (gap) => cuts.some((c) => c.gap === gap && c.t < HEAL_S + 0.4);

  function step(h) {
    for (const s of springs) {
      if (s.gap >= 0 && isCut(s.gap)) continue;
      const a = pts[s.a];
      const b = pts[s.b];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = ((d - s.rest) / d) * K * h;
      a.vx += dx * f;
      a.vy += dy * f;
      b.vx -= dx * f;
      b.vy -= dy * f;
    }
    energy = 0;
    const damp = env.reduced ? 30 : DAMP;
    for (const p of pts) {
      if (p.row === R - 1) {
        // the bottom row sits on the plate
        p.x = p.hx + footShift(p.col);
        p.y = p.hy;
        p.vx = p.vy = 0;
        continue;
      }
      // a soft pull to its home keeps the cube a cube over time
      const hx = p.hx + footShift(p.col);
      p.vx += (hx - p.x) * 6 * h;
      p.vy += (p.hy - p.y) * 6 * h;
      p.vx -= p.vx * damp * h;
      p.vy -= p.vy * damp * h;
      p.x += p.vx * h;
      p.y += p.vy * h;
      energy += Math.abs(p.vx) + Math.abs(p.vy);
    }
    if (grab) {
      const p = pts[grab.i];
      p.x += (grab.x + grab.ox - p.x) * 0.5;
      p.y += (grab.y + grab.oy - p.y) * 0.5;
      p.vx = p.vy = 0;
    }
  }

  function bbox() {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const p of pts) {
      x0 = Math.min(x0, p.x);
      x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y);
      y1 = Math.max(y1, p.y);
    }
    return { x0, x1, y0, y1 };
  }

  // a blade segment from a to b, fast enough, cuts at the column gap nearest
  // the middle of the swipe. Never leaves a one-column sliver.
  function slash(a, b, speed) {
    if (speed < SLICE_SPEED || cuts.length >= 2) return;
    const bb = bbox();
    if (Math.max(a.y, b.y) < bb.y0 || Math.min(a.y, b.y) > bb.y1) return;
    const xLo = Math.min(a.x, b.x) - 14;
    const xHi = Math.max(a.x, b.x) + 14;
    if (xHi < bb.x0 || xLo > bb.x1) return;
    const mid = (clamp(a.x, bb.x0, bb.x1) + clamp(b.x, bb.x0, bb.x1)) / 2;
    const row = Math.floor(R / 2);
    let pick = -1;
    let best = Infinity;
    for (let c = 1; c <= C - 3; c++) {
      if (cuts.some((k) => Math.abs(k.gap - c) < 2)) continue;
      const gx = (pts[idx(c, row)].x + pts[idx(c + 1, row)].x) / 2;
      if (gx < xLo || gx > xHi) continue;
      if (Math.abs(gx - mid) < best) {
        best = Math.abs(gx - mid);
        pick = c;
      }
    }
    if (pick < 0) return;
    cuts.push({ gap: pick, t: 0 });
    // the halves jolt apart
    for (const p of pts) {
      if (p.row === R - 1) continue;
      p.vx += (p.col > pick ? 1 : -1) * 120;
      p.vy -= 40;
    }
    find('slice');
    ui.broke(1);
    sound.snip();
    sound.splat(0.4);
  }

  gesture(canvas, {
    down(p) {
      const bb = bbox();
      const inBox = p.x > bb.x0 && p.x < bb.x1 && p.y > bb.y0 && p.y < bb.y1;
      if (inBox) {
        // grab the nearest point that isn't on the plate
        let best = -1;
        let bd = Infinity;
        pts.forEach((q, i) => {
          if (q.row === R - 1) return;
          const d = Math.hypot(q.x - p.x, q.y - p.y);
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        grab = { i: best, ox: pts[best].x - p.x, oy: pts[best].y - p.y, x: p.x, y: p.y, sx: p.x, sy: p.y };
        blade = p;
        sound.squeak(0.3);
        return true;
      }
      // just outside: a blade, for swiping through
      if (p.x > bb.x0 - 90 && p.x < bb.x1 + 90 && p.y > bb.y0 - 90 && p.y < bb.y1 + 30) {
        blade = p;
        return true;
      }
      return false;
    },
    move(p) {
      const speed = Math.hypot(p.vx, p.vy);
      if (grab && !jiggled && Math.hypot(p.x - grab.sx, p.y - grab.sy) > 14) {
        jiggled = true;
        find('jiggle');
      }
      if (grab) {
        // a fast swipe that started on the jelly still slices it
        if (speed > SLICE_SPEED * 1.3) {
          grab = null;
          slash(blade, p, speed);
        } else {
          // it's jelly, not taffy: a pull only goes so far
          const dx = p.x - grab.sx;
          const dy = p.y - grab.sy;
          const d = Math.hypot(dx, dy) || 1;
          const max = size * 0.32;
          const k = d > max ? max / d : 1;
          grab.x = grab.sx + dx * k;
          grab.y = grab.sy + dy * k;
        }
      } else if (blade) slash(blade, p, speed);
      blade = p;
    },
    up(p) {
      if (grab) {
        const pulled = Math.hypot(p.x - grab.sx, p.y - grab.sy);
        grab = null;
        if (pulled > 14) sound.boing(130, 0.5);
      }
      blade = null;
    },
  });

  // keyboard: Enter jiggles it, S slices it
  el.tabIndex = 0;
  el.setAttribute('aria-label', 'Jelly cube. Press Enter to jiggle it, or S to slice it.');
  el.addEventListener('keydown', (e) => {
    if (e.target !== el) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      for (const p of pts) if (p.row < R - 1) p.vx += (R - 1 - p.row) * 50;
      if (!jiggled) {
        jiggled = true;
        find('jiggle');
      }
      sound.boing(130, 0.5);
    } else if (e.key === 's' || e.key === 'S') {
      const bb = bbox();
      const x = (bb.x0 + bb.x1) / 2;
      slash({ x, y: bb.y0 - 20 }, { x, y: bb.y1 + 20 }, SLICE_SPEED * 2);
    }
  });

  // ---------- drawing ----------
  // somebody has set the rook in it. it isn't coming out.
  const inside = new Image();
  inside.src = '/objects/rook.webp';
  inside.onload = () => wake();
  function outline(c0, c1) {
    // around a block of columns: top edge, right side, bottom, left side
    const ring = [];
    for (let c = c0; c <= c1; c++) ring.push(pts[idx(c, 0)]);
    for (let r = 1; r < R; r++) ring.push(pts[idx(c1, r)]);
    for (let c = c1 - 1; c >= c0; c--) ring.push(pts[idx(c, R - 1)]);
    for (let r = R - 2; r > 0; r--) ring.push(pts[idx(c0, r)]);
    ctx.beginPath();
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % n];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.quadraticCurveTo(a.x, a.y, mx, my);
    }
    const a = ring[0];
    const b = ring[1 % n];
    ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    ctx.closePath();
  }
  // a block of jelly with a back, a top and a side: the light goes through it
  function block(c0, c1) {
    const dx = size * 0.15;
    const dy = -size * 0.13;
    const P = (c, r) => pts[idx(c, r)];
    const deep = mix(col.accent, '#7a2a00', 0.5);
    const face = (list, fill) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      list.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.closePath();
      ctx.fill();
    };
    const top = [];
    for (let c = c0; c <= c1; c++) top.push([P(c, 0).x, P(c, 0).y]);
    const right = [];
    for (let r = 0; r < R; r++) right.push([P(c1, r).x, P(c1, r).y]);
    const back = (l, k = 1) => l.map(([x, y]) => [x + dx * k, y + dy * k]);
    // the far faces, seen through the near ones
    ctx.save();
    ctx.translate(dx, dy);
    outline(c0, c1);
    ctx.fillStyle = alpha(deep, 0.75);
    ctx.fill();
    ctx.restore();
    // the thing inside
    if (inside.complete && inside.naturalWidth && c1 - c0 >= 2) {
      const a = P(Math.floor((c0 + c1) / 2), 1);
      const b = P(Math.floor((c0 + c1) / 2), R - 2);
      const hh = size * 0.56;
      const ww = (hh * inside.naturalWidth) / inside.naturalHeight;
      ctx.save();
      ctx.translate((a.x + b.x) / 2 + dx * 0.5 + (P(c1, 2).x - P(c0, 2).x) / (c1 - c0) / 2 * ((c0 + c1) % 2), (a.y + b.y) / 2 + dy * 0.4);
      ctx.rotate(Math.atan2(a.x - b.x, b.y - a.y) + 0.12);
      ctx.drawImage(inside, -ww / 2, -hh / 2, ww, hh);
      ctx.restore();
    }
    // near face: brightest low down, where the plate throws light back into it
    const y0 = P(c0, 0).y;
    const y1 = P(c0, R - 1).y;
    outline(c0, c1);
    let g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, alpha(mix(col.accent, '#ff9a00', 0.25), 0.62));
    g.addColorStop(0.55, alpha(col.accent, 0.6));
    g.addColorStop(1, alpha(mix(col.accent, '#fff6c8', 0.45), 0.78));
    ctx.fillStyle = g;
    ctx.fill();
    // top and side
    face([...top, ...back(top).reverse()], alpha(mix(col.accent, '#ffffff', 0.45), 0.86));
    g = ctx.createLinearGradient(right[0][0], 0, right[0][0] + dx, 0);
    g.addColorStop(0, alpha(deep, 0.5));
    g.addColorStop(1, alpha(deep, 0.86));
    face([...right, ...back(right).reverse()], g);
    // wet edges
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const edge = (l, w, a) => {
      ctx.strokeStyle = `rgba(255,255,255,${a})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      l.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])));
      ctx.stroke();
    };
    edge(top, 3, 0.9);
    edge(right, 2, 0.45);
    edge(back(top), 1.5, 0.5);
    edge([top[0], back([top[0]])[0]], 1.5, 0.6);
    edge([top[top.length - 1], back([top[top.length - 1]])[0]], 2, 0.8);
    // a long window down the left of the front
    const w1 = P(c0, 1);
    const w2 = P(c0, R - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = size * 0.05;
    ctx.beginPath();
    ctx.moveTo(w1.x + size * 0.09, w1.y);
    ctx.quadraticCurveTo(P(c0, 3).x + size * 0.09, P(c0, 3).y, w2.x + size * 0.09, w2.y - size * 0.06);
    ctx.stroke();
    shine(ctx, w2.x + size * 0.09, w2.y + size * 0.04, size * 0.03, size * 0.03, 0, 0.6);
  }
  function draw() {
    cv.clear();
    if (!pts.length) return;
    const bb = bbox();
    canvas.dataset.at = `${((bb.x0 + bb.x1) / 2 / cv.w).toFixed(3)},${((bb.y0 + bb.y1) / 2 / cv.h).toFixed(3)},${((bb.x1 - bb.x0) / cv.w).toFixed(3)},${((bb.y1 - bb.y0) / cv.h).toFixed(3)}`;
    dish(ctx, plate.x, plate.y + 2, plate.w, col.fg);
    // blocks between open cuts
    const open = cuts.filter((c) => c.t < HEAL_S + 0.4).map((c) => c.gap).sort((a, b) => a - b);
    const blocks = [];
    let start = 0;
    for (const g of open) {
      blocks.push([start, g]);
      start = g + 1;
    }
    blocks.push([start, C - 1]);
    for (const [c0, c1] of blocks) {
      if (c1 <= c0) {
        // a one-column sliver: draw it as a thin strip
        ctx.fillStyle = col.accent;
        ctx.fillRect(pts[idx(c0, 0)].x - 4, pts[idx(c0, 0)].y, 8, pts[idx(c0, R - 1)].y - pts[idx(c0, 0)].y);
        continue;
      }
      block(c0, c1);
    }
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
      for (const c of cuts) c.t += dt;
      const before = cuts.length;
      cuts = cuts.filter((c) => c.t < HEAL_S + 0.6);
      if (cuts.length < before) sound.squeak(0.4);
      draw();
      return !!grab || energy > pts.length * 0.5 || cuts.length > 0;
    },
    deactivate() {
      grab = null;
      blade = null;
    },
    reset() {
      build();
      draw();
    },
  };
}

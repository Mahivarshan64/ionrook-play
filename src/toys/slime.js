// 31. Slime: a soft body made of a ring of points. Each point is pulled
// toward its place in the rest shape around the blob's centre (shape
// matching) and tied to its neighbours, so it wobbles like jelly and always
// reforms. The pointer is a solid ball that dents it; press on the blob and
// drag to pull a handful of points out. The word inside stretches with it.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { input } from '../core/input.js';
import { wake } from '../core/loop.js';

const SHAPE_K = 38; // pull back to the rest shape (slow reform)
const EDGE_K = 220; // neighbour springs (wobble)
const CENTRE_K = 9;
const DAMP = 5.5;

export default function slime(el) {
  const svg = el.querySelector('svg');
  const path = svg.querySelector('path');
  const word = el.querySelector('.slime-word');
  const hit = el.querySelector('.slime-hit');
  const N = env.breakpoint === 'phone' ? 22 : 28;
  let W = 0;
  let H = 0;
  let R = 0;
  let pts = []; // {x, y, vx, vy, ox, oy}
  let rest = 0; // rest edge length
  const c = { x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0 };
  let grab = null; // {id, idx: [{i, w}], px, py}
  let pokes = 0;
  let stretchedCounted = false;
  let energy = 0;

  function build() {
    W = el.clientWidth;
    H = el.clientHeight;
    R = Math.min(W * 0.32, H * 0.3, 190);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    c.hx = c.x = W / 2;
    c.hy = c.y = H * 0.52;
    c.vx = c.vy = 0;
    pts = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = R * (1 + 0.05 * Math.sin(a * 3) - 0.08 * Math.max(0, Math.sin(a))); // a little flat on the bottom
      const ox = Math.cos(a) * r * 1.08;
      const oy = Math.sin(a) * r * 0.92;
      pts.push({ x: c.x + ox, y: c.y + oy, vx: 0, vy: 0, ox, oy });
    }
    rest = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    hit.style.width = hit.style.height = R * 2 + 'px';
    draw();
  }

  const local = (x, y) => {
    const r = el.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };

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
    const m = centroid();
    // centre drifts home
    c.vx += (c.hx - m.x) * CENTRE_K * h;
    c.vy += (c.hy - m.y) * CENTRE_K * h;
    c.vx *= 1 - 3 * h;
    c.vy *= 1 - 3 * h;
    energy = 0;
    for (let i = 0; i < N; i++) {
      const p = pts[i];
      let ax = (m.x + p.ox - p.x) * SHAPE_K + c.vx * 2;
      let ay = (m.y + p.oy - p.y) * SHAPE_K + c.vy * 2;
      for (const j of [(i + 1) % N, (i + N - 1) % N]) {
        const q = pts[j];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - rest) * EDGE_K;
        ax += (dx / d) * f;
        ay += (dy / d) * f;
      }
      ax -= p.vx * DAMP;
      ay -= p.vy * DAMP;
      p.vx += ax * h;
      p.vy += ay * h;
    }
    // pointer: grabbed points follow, otherwise the pointer is a ball that dents
    const live = input.present || input.down;
    const pp = live ? local(input.x, input.y) : null;
    if (grab && pp) {
      for (const { i, w } of grab.idx) {
        const p = pts[i];
        const tx = pp.x + p.gx;
        const ty = pp.y + p.gy;
        p.vx += (tx - p.x) * 260 * w * h;
        p.vy += (ty - p.y) * 260 * w * h;
        p.vx *= 1 - 8 * w * h;
        p.vy *= 1 - 8 * w * h;
      }
    }
    for (const p of pts) {
      p.x += p.vx * h;
      p.y += p.vy * h;
      if (!grab && pp) {
        const dx = p.x - pp.x;
        const dy = p.y - pp.y;
        const d = Math.hypot(dx, dy);
        const ball = env.touch ? 34 : 26;
        if (d < ball && d > 0.01) {
          p.x = pp.x + (dx / d) * ball;
          p.y = pp.y + (dy / d) * ball;
          p.vx += (dx / d) * 40;
          p.vy += (dy / d) * 40;
        }
      }
      energy += Math.abs(p.vx) + Math.abs(p.vy);
    }
  }

  // closed Catmull-Rom through the ring, as cubic beziers
  function draw() {
    if (!pts.length) return;
    let d = '';
    for (let i = 0; i < N; i++) {
      const p0 = pts[(i + N - 1) % N];
      const p1 = pts[i];
      const p2 = pts[(i + 1) % N];
      const p3 = pts[(i + 2) % N];
      if (i === 0) d += `M${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      d += `C${(p1.x + (p2.x - p0.x) / 6).toFixed(1)} ${(p1.y + (p2.y - p0.y) / 6).toFixed(1)} ${(p2.x - (p3.x - p1.x) / 6).toFixed(1)} ${(p2.y - (p3.y - p1.y) / 6).toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
    }
    path.setAttribute('d', d + 'Z');
    // the word rides the blob: centred on it, stretched by its bounding box
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const sx = (maxX - minX) / (R * 2.16);
    const sy = (maxY - minY) / (R * 1.84);
    const m = centroid();
    word.style.transform = `translate(${(m.x - W / 2).toFixed(1)}px, ${(m.y - H * 0.52).toFixed(1)}px) scale(${Math.min(2.2, sx).toFixed(3)}, ${Math.min(2.2, sy).toFixed(3)})`;
    hit.style.transform = `translate(${(m.x - R).toFixed(1)}px, ${(m.y - R).toFixed(1)}px)`;
    return sx;
  }

  hit.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.playClaimed = true;
    const p = local(e.clientX, e.clientY);
    // grab the points nearest the press, weighted by distance
    const near = pts
      .map((q, i) => ({ i, d: Math.hypot(q.x - p.x, q.y - p.y) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 5);
    const maxD = near[near.length - 1].d || 1;
    grab = { id: e.pointerId, idx: near.map((n) => ({ i: n.i, w: 1 - (n.d / maxD) * 0.6 })) };
    for (const n of grab.idx) {
      pts[n.i].gx = pts[n.i].x - p.x;
      pts[n.i].gy = pts[n.i].y - p.y;
    }
    try {
      hit.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    sound.squeak(0.3);
    if (++pokes >= 4) find('slime');
    wake();
  });
  const release = (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    grab = null;
    stretchedCounted = false;
    sound.boing(120, 0.6);
    if (env.reduced) build();
    wake();
  };
  hit.addEventListener('pointerup', release);
  hit.addEventListener('pointercancel', release);

  return {
    activate() {
      if (!pts.length || el.clientWidth !== W) build();
    },
    update(dt) {
      if (!pts.length) return false;
      const n = Math.ceil(dt / (1 / 240));
      for (let i = 0; i < n; i++) step(dt / n);
      const sx = draw();
      if (grab && sx > 1.45) {
        if (!stretchedCounted) {
          stretchedCounted = true;
          ui.broke(1);
          find('slime');
        }
        sound.squeak(Math.min(1, (sx - 1) / 1.5));
      }
      return !!grab || energy > N * 0.6 || input.present;
    },
    resize(reason) {
      if (reason === 'resize') build();
    },
    reset() {
      build();
    },
  };
}

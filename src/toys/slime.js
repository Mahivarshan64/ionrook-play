// 31. Slime: a soft body made of a ring of points. Each point is pulled
// toward its place in the rest shape around the blob's centre (shape
// matching) and tied to its neighbours, so it wobbles like jelly and always
// reforms. The pointer is a solid ball that dents it; press on the blob and
// drag to pull a handful of points out. The word inside stretches with it.
//
// v3: it's your slime. Pick its colour (the chapter's three), add glitter,
// give it a name (16 characters) that floats above it. Kept for next visit.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { input } from '../core/input.js';
import { wake } from '../core/loop.js';
import { store } from './kit.js';

const KEY = 'ionrook-play-slime';
const SPECKS = 34;

const SHAPE_K = 38; // pull back to the rest shape (slow reform)
const EDGE_K = 220; // neighbour springs (wobble)
const CENTRE_K = 9;
const DAMP = 5.5;

export default function slime(el) {
  const svg = el.querySelector('svg');
  const path = svg.querySelector('path');
  const layers = [...svg.querySelectorAll('.slime-l')]; // light and shade, same outline
  const gleam = svg.querySelector('.slime-shine');
  const floor = svg.querySelector('.slime-floor');
  const word = el.querySelector('.slime-word');
  const hit = el.querySelector('.slime-hit');
  const kit = el.querySelector('.slime-kit');
  const tag = el.querySelector('.slime-tag');
  const sparkle = svg.querySelector('.glitter');
  const nameInput = el.querySelector('.slime-name');
  const glitterBtn = el.querySelector('.slime-glitter');
  const swatches = [...el.querySelectorAll('.slime-swatch')];
  const mine = { colour: 'accent', glitter: false, name: '', ...store.get(KEY, {}) };
  // two googly eyes that ride the blob: pupils roll toward the pointer, the lids
  // blink, a poke shuts one and a hard pull opens both wide
  const eyes = [...el.querySelectorAll('.eye')].map((e, i) => ({ el: e, b: e.firstElementChild, side: i ? 1 : -1, x: 0, y: 0, vx: 0, vy: 0, lid: 1, shut: 0 }));
  const face = el.querySelector('.slime-face');
  let blink = 2;
  let lastM = null;
  let specks = []; // { u, v, el } offsets in units of R
  const N = env.breakpoint === 'phone' ? 22 : 28;
  let W = 0;
  let H = 0;
  let R = 0;
  let pts = []; // {x, y, vx, vy, ox, oy}
  let room = 74; // px kept above the blob for its name
  let rest = 0; // rest edge length
  const c = { x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0 };
  let grab = null; // {id, idx: [{i, w}], px, py}
  let pokes = 0;
  let stretchedCounted = false;
  let energy = 0;

  function build() {
    W = el.clientWidth;
    H = el.clientHeight;
    // the blob sits between its name and the kit
    room = env.compact ? 74 : 84; // the name floats up there
    const top = room;
    const bottom = kit ? kit.offsetTop - 14 : H - 44;
    R = Math.max(50, Math.min(W * 0.32, (bottom - top) / 2 / 0.95, 190));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    c.hx = c.x = W / 2;
    c.hy = c.y = (top + bottom) / 2;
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
    lastM = null;
    look(1 / 60, centroid(), 1, 1);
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
    for (const l of layers) l.setAttribute('d', d + 'Z');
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
    gleam.setAttribute('transform', `translate(${(m.x - R * 0.72 * sx).toFixed(1)} ${(m.y - R * 0.2 * sy).toFixed(1)}) rotate(-58) scale(${(R * 0.2).toFixed(1)})`);
    floor.setAttribute('cx', (m.x + R * 0.08).toFixed(1));
    floor.setAttribute('cy', (c.hy + R * 0.93).toFixed(1));
    floor.setAttribute('rx', (R * 1.2 * sx).toFixed(1));
    floor.setAttribute('ry', (R * 0.14).toFixed(1));
    // glitter rides the blob, stretched with it; the name floats above it
    for (const g of specks) {
      g.el.setAttribute('cx', (m.x + g.u * R * 1.08 * sx).toFixed(1));
      g.el.setAttribute('cy', (m.y + g.v * R * 0.92 * sy).toFixed(1));
    }
    if (mine.name) {
      const y = Math.max(28, minY - 12);
      tag.style.transform = `translate(${m.x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    word.style.transform = `translate(${(m.x - W / 2).toFixed(1)}px, ${(m.y + R * 0.28 * sy - H * 0.52).toFixed(1)}px) scale(${Math.min(2.2, sx).toFixed(3)}, ${Math.min(2.2, sy).toFixed(3)})`;
    hit.style.transform = `translate(${(m.x - R).toFixed(1)}px, ${(m.y - R).toFixed(1)}px)`;
    return sx;
  }

  function look(dt, m, sx, sy) {
    const live = input.present || input.down;
    const pp = live ? local(input.x, input.y) : { x: m.x + Math.sin(performance.now() / 1700) * R, y: m.y + R * 0.4 };
    const mv = lastM ? { x: m.x - lastM.x, y: m.y - lastM.y } : { x: 0, y: 0 };
    lastM = m;
    blink -= dt;
    if (blink < 0) blink = 1.6 + Math.random() * 3.4;
    const wide = grab ? Math.min(1.4, 0.95 + (Math.max(sx, sy) - 1) * 0.8) : 1;
    for (const e of eyes) {
      const r = R * (e.side < 0 ? 0.25 : 0.29);
      const ex = m.x + e.side * R * 0.32 * sx;
      const ey = m.y - R * 0.5 * sy;
      const dx = pp.x - ex;
      const dy = pp.y - ey;
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, d / 60) * r * 0.5;
      // the pupil is loose: it lags behind when the slime moves
      e.vx += ((dx / d) * reach - e.x) * 260 * dt - e.vx * 11 * dt - mv.x * 9;
      e.vy += ((dy / d) * reach - e.y) * 260 * dt - e.vy * 11 * dt - mv.y * 9;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const l = Math.hypot(e.x, e.y);
      if (l > r * 0.54) {
        e.x *= (r * 0.54) / l;
        e.y *= (r * 0.54) / l;
      }
      if (e.shut > 0) e.shut -= dt;
      const lid = e.shut > 0 || blink < 0.12 ? 0.08 : 1;
      e.lid += (lid - e.lid) * Math.min(1, dt * 30);
      e.at = { x: ex, y: ey, r };
      e.el.style.width = e.el.style.height = (r * 2).toFixed(1) + 'px';
      e.el.style.transform = `translate(${(ex - r).toFixed(1)}px, ${(ey - r).toFixed(1)}px) scale(${wide.toFixed(3)}, ${(e.lid * wide).toFixed(3)})`;
      e.b.style.translate = `${e.x.toFixed(1)}px ${e.y.toFixed(1)}px`;
    }
  }

  // ---------- your slime ----------
  function save() {
    store.set(KEY, { colour: mine.colour, glitter: mine.glitter, name: mine.name });
  }
  function paintColour() {
    el.dataset.colour = mine.colour;
    swatches.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.c === mine.colour)));
  }
  function paintGlitter() {
    glitterBtn.setAttribute('aria-pressed', String(mine.glitter));
    sparkle.replaceChildren();
    specks = [];
    if (!mine.glitter) return;
    for (let i = 0; i < SPECKS; i++) {
      // spread evenly over the inside (sqrt for even density), off the very edge
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.82;
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', (1.4 + Math.random() * 2.2).toFixed(1));
      sparkle.append(dot);
      specks.push({ u: Math.cos(a) * r, v: Math.sin(a) * r, el: dot });
    }
  }
  function paintName() {
    tag.textContent = mine.name;
    tag.hidden = !mine.name;
    nameInput.value = mine.name;
  }
  swatches.forEach((b) =>
    b.addEventListener('click', () => {
      mine.colour = b.dataset.c;
      paintColour();
      save();
      sound.squeak(0.3);
    })
  );
  glitterBtn.addEventListener('click', () => {
    mine.glitter = !mine.glitter;
    paintGlitter();
    draw();
    save();
    if (mine.glitter) {
      find('glitter');
      sound.chime();
    }
  });
  function commitName() {
    const name = nameInput.value.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (name === mine.name) return;
    mine.name = name;
    paintName();
    draw();
    save();
    if (name) {
      find('slimename');
      sound.boing(160, 0.4);
    }
  }
  nameInput.addEventListener('change', commitName);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commitName();
      nameInput.blur();
    }
  });
  paintColour();
  paintGlitter();
  paintName();

  hit.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    e.playClaimed = true;
    const p = local(e.clientX, e.clientY);
    for (const q of eyes) {
      if (!q.at || Math.hypot(p.x - q.at.x, p.y - q.at.y) > q.at.r) continue;
      q.shut = 0.9;
      sound.duck(0.4);
      find('eye');
    }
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
      look(dt, centroid(), Math.min(1.7, sx), 1);
      if (grab && sx > 1.45) {
        if (!stretchedCounted) {
          stretchedCounted = true;
          ui.broke(1);
          find('slime');
        }
        sound.squeak(Math.min(1, (sx - 1) / 1.5));
      }
      return true; // on screen, it keeps blinking
    },
    resize(reason) {
      if (reason === 'resize') build();
    },
    reset() {
      build();
    },
  };
}

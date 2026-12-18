// Shatter (28): the screen cracks from a point, then breaks into Voronoi
// shards that fall with matter-js physics, revealing what is behind.
// Shards are pre-rendered once into their own small canvases so the fall is
// a handful of cheap drawImage calls per frame.

import Matter from 'matter-js';
import { env } from '../core/env.js';
import { addTick } from '../core/loop.js';

const { Engine, Body, Composite, Vertices } = Matter;
const rand = (a, b) => a + Math.random() * (b - a);

function dedupe(poly) {
  const out = [];
  for (const p of poly) {
    const q = out[out.length - 1];
    if (!q || Math.abs(q.x - p.x) > 0.25 || Math.abs(q.y - p.y) > 0.25) out.push({ x: p.x, y: p.y });
  }
  const a = out[0];
  const z = out[out.length - 1];
  if (out.length > 3 && Math.abs(a.x - z.x) < 0.25 && Math.abs(a.y - z.y) < 0.25) out.pop();
  return out;
}

// ---------- Voronoi by half-plane clipping (n is small, O(n^2) is fine) ----------
function clip(poly, s, t) {
  const mx = (s.x + t.x) / 2;
  const my = (s.y + t.y) / 2;
  const nx = t.x - s.x;
  const ny = t.y - s.y;
  const side = (p) => (p.x - mx) * nx + (p.y - my) * ny; // <= 0 keeps s's side
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const sa = side(a);
    const sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa <= 0) !== (sb <= 0)) {
      const k = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
    }
  }
  return out;
}

function voronoi(seeds, w, h) {
  const rect = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  return seeds.map((s) => {
    let poly = rect;
    for (const t of seeds) {
      if (t === s) continue;
      poly = clip(poly, s, t);
      if (poly.length < 3) break;
    }
    return poly;
  });
}

function seedsAround(p, w, h, n) {
  const seeds = [];
  const diag = Math.hypot(w, h);
  for (let i = 0; i < n; i++) {
    if (i < n * 0.6) {
      // dense near the impact: radius biased small
      const a = rand(0, Math.PI * 2);
      const r = Math.pow(Math.random(), 1.6) * diag * 0.32 + 6;
      seeds.push({ x: Math.min(w - 1, Math.max(1, p.x + Math.cos(a) * r)), y: Math.min(h - 1, Math.max(1, p.y + Math.sin(a) * r)) });
    } else {
      seeds.push({ x: rand(0, w), y: rand(0, h) });
    }
  }
  return seeds;
}

function centroid(poly) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % poly.length];
    const f = p.x * q.y - q.x * p.y;
    a += f;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  a *= 0.5;
  if (Math.abs(a) < 1e-6) return { x: poly[0].x, y: poly[0].y, area: 0 };
  return { x: cx / (6 * a), y: cy / (6 * a), area: Math.abs(a) };
}

// ---------- public ----------
// paint(ctx, w, h): draws what the glass shows (the current screen)
// onBroken(): called the instant the glass gives way (swap the page behind it)
// onDone(): when the last shard is off screen
export function shatter({ point, paint, crackColor, edgeColor, onBroken, onDone }) {
  const w = innerWidth;
  const h = innerHeight;
  const dpr = env.dpr;

  const snap = document.createElement('canvas');
  snap.width = Math.round(w * dpr);
  snap.height = Math.round(h * dpr);
  const sctx = snap.getContext('2d');
  sctx.scale(dpr, dpr);
  paint(sctx, w, h);

  const canvas = document.createElement('canvas');
  canvas.className = 'glass';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = snap.width;
  canvas.height = snap.height;
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: 'var(--z-glass)',
    pointerEvents: 'none',
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.drawImage(snap, 0, 0, w, h);

  const n = env.compact ? 34 : 54;
  const seeds = seedsAround(point, w, h, n);
  const cells = voronoi(seeds, w, h).filter((c) => c.length >= 3);

  // crack edges, sorted by distance from the impact so they spread outward
  const edges = [];
  for (const c of cells) {
    for (let i = 0; i < c.length; i++) {
      const a = c[i];
      const b = c[(i + 1) % c.length];
      const onBorder = (a.x <= 0.5 && b.x <= 0.5) || (a.y <= 0.5 && b.y <= 0.5) || (a.x >= w - 0.5 && b.x >= w - 0.5) || (a.y >= h - 0.5 && b.y >= h - 0.5);
      if (onBorder) continue;
      const d = Math.hypot((a.x + b.x) / 2 - point.x, (a.y + b.y) / 2 - point.y);
      edges.push({ a, b, d });
    }
  }
  const maxD = Math.max(...edges.map((e) => e.d), 1);

  const CRACK_T = env.reduced ? 0 : 0.55;
  const HOLD_T = env.reduced ? 0.05 : 0.35;
  let t = 0;
  let phase = 'crack';
  let engine = null;
  let shards = [];

  function drawCracks(progress) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!env.reduced && progress < 1) {
      const s = (1 - progress) * 7; // short, sharp shake while it cracks
      ctx.translate(rand(-s, s), rand(-s, s));
    }
    ctx.clearRect(-20, -20, w + 40, h + 40);
    ctx.drawImage(snap, 0, 0, w, h);
    ctx.strokeStyle = crackColor;
    ctx.lineCap = 'round';
    const reach = progress * maxD * 1.05;
    for (const e of edges) {
      if (e.d > reach) continue;
      const k = 1 - e.d / maxD;
      ctx.lineWidth = 0.8 + k * 2.4;
      ctx.beginPath();
      ctx.moveTo(e.a.x, e.a.y);
      ctx.lineTo(e.b.x, e.b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function breakGlass() {
    phase = 'fall';
    engine = Engine.create();
    engine.gravity.y = 2.4;
    shards = cells.map((poly) => {
      const c = centroid(poly);
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of poly) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
      }
      const bw = Math.max(1, Math.ceil(maxX - minX) + 4);
      const bh = Math.max(1, Math.ceil(maxY - minY) + 4);
      const sc = document.createElement('canvas');
      sc.width = Math.ceil(bw * dpr);
      sc.height = Math.ceil(bh * dpr);
      const g = sc.getContext('2d');
      g.scale(dpr, dpr);
      g.translate(2 - minX, 2 - minY);
      g.beginPath();
      poly.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.closePath();
      g.save();
      g.clip();
      g.drawImage(snap, 0, 0, w, h);
      g.restore();
      g.strokeStyle = edgeColor;
      g.lineWidth = 1.2;
      g.stroke();

      // Body.create centres the vertices on their centroid at `position`, so the
      // shard stays exactly where it was cut. (No poly-decomp needed: cells are convex.)
      const body = Body.create({
        position: { x: c.x, y: c.y },
        vertices: Vertices.clockwiseSort(dedupe(poly)),
        frictionAir: 0.008,
        collisionFilter: { group: -1 },
      });
      // pin it after creation: passing isStatic to create() skips matter's save
      // of the real mass, and setStatic(false) could then never restore it
      Body.setStatic(body, true);
      // matter re-centres on the centroid; remember where the art sits relative to it
      const dist = Math.hypot(c.x - point.x, c.y - point.y);
      return {
        body,
        canvas: sc,
        ox: minX - 2 - body.position.x,
        oy: minY - 2 - body.position.y,
        bw,
        bh,
        release: env.reduced ? 0 : (dist / maxD) * 0.45,
        released: false,
        dist,
      };
    });
    Composite.add(
      engine.world,
      shards.map((s) => s.body)
    );
    onBroken?.(shards.length);
  }

  function releaseShard(s) {
    s.released = true;
    Body.setStatic(s.body, false);
    const dx = s.body.position.x - point.x;
    const dy = s.body.position.y - point.y;
    const d = Math.hypot(dx, dy) || 1;
    const push = Math.max(0, 1 - d / maxD) * 9;
    Body.setVelocity(s.body, { x: (dx / d) * push + rand(-1, 1), y: (dy / d) * push * 0.6 - rand(0, 3) });
    Body.setAngularVelocity(s.body, rand(-0.08, 0.08) * (1 + push * 0.2));
  }

  const off = addTick((dt) => {
    t += dt;
    if (phase === 'crack') {
      drawCracks(CRACK_T ? Math.min(1, t / CRACK_T) : 1);
      if (t >= CRACK_T + HOLD_T) breakGlass();
      return true;
    }
    if (phase === 'fall') {
      const ft = t - CRACK_T - HOLD_T;
      for (const s of shards) if (!s.released && ft >= s.release) releaseShard(s);
      Engine.update(engine, Math.min(dt, 1 / 30) * 1000);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      let visible = 0;
      for (const s of shards) {
        const b = s.body;
        if (b.position.y - Math.max(s.bw, s.bh) > h) continue;
        visible++;
        ctx.save();
        ctx.translate(b.position.x, b.position.y);
        ctx.rotate(b.angle);
        ctx.drawImage(s.canvas, s.ox, s.oy, s.bw, s.bh);
        ctx.restore();
      }
      if (env.reduced) {
        canvas.style.transition = 'opacity 200ms';
        canvas.style.opacity = '0';
        setTimeout(finish, 220);
        phase = 'done';
        return false;
      }
      if (!visible || ft > 6) {
        finish();
        return false;
      }
      return true;
    }
    return false;
  });

  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    phase = 'done';
    off();
    canvas.remove();
    if (engine) Composite.clear(engine.world, false);
    onDone?.();
  }

  return { cancel: finish };
}

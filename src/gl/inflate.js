// A flat glyph blown up like a foil balloon. The outline becomes a field of
// "is this point inside", a soft membrane is solved over it (Poisson: every
// point rises toward the average of its neighbours plus a push), and the
// height is the root of that, so edges are round and joints swell the way a
// real balloon does. Front and back share the rim.

import { BufferGeometry, Float32BufferAttribute } from 'three';

function outline(d) {
  const loops = [];
  let cur = null;
  let x = 0;
  let y = 0;
  const N = 8;
  for (const [c, ...a] of d) {
    if (c === 'M') {
      cur = [[a[0], a[1]]];
      loops.push(cur);
    } else if (c === 'L') cur.push([a[0], a[1]]);
    else if (c === 'Q') {
      for (let i = 1; i <= N; i++) {
        const t = i / N;
        const u = 1 - t;
        cur.push([u * u * x + 2 * u * t * a[0] + t * t * a[2], u * u * y + 2 * u * t * a[1] + t * t * a[3]]);
      }
    } else if (c === 'C') {
      for (let i = 1; i <= N; i++) {
        const t = i / N;
        const u = 1 - t;
        cur.push([
          u ** 3 * x + 3 * u * u * t * a[0] + 3 * u * t * t * a[2] + t ** 3 * a[4],
          u ** 3 * y + 3 * u * u * t * a[1] + 3 * u * t * t * a[3] + t ** 3 * a[5],
        ]);
      }
    }
    if (c !== 'Z') {
      x = a[a.length - 2];
      y = a[a.length - 1];
    }
  }
  return loops;
}

// signed distance: positive inside (non-zero winding, so overlaps are fine)
function field(loops, px, py) {
  let best = 1e9;
  let wind = 0;
  for (const l of loops) {
    for (let i = 0; i < l.length; i++) {
      const [ax, ay] = l[i];
      const [bx, by] = l[(i + 1) % l.length];
      const ex = bx - ax;
      const ey = by - ay;
      const len = ex * ex + ey * ey;
      const t = len ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / len)) : 0;
      const dx = px - ax - ex * t;
      const dy = py - ay - ey * t;
      best = Math.min(best, dx * dx + dy * dy);
      if (ay <= py !== by <= py) {
        const side = ex * (py - ay) - (px - ax) * ey;
        if (by > ay && side > 0) wind++;
        else if (by < ay && side < 0) wind--;
      }
    }
  }
  return (wind ? 1 : -1) * Math.sqrt(best);
}

export function inflate(d, { step = 0.016, puff = 1.25 } = {}) {
  const loops = outline(d);
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (const l of loops) for (const [x, y] of l) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  x0 -= step * 1.5;
  y0 -= step * 1.5;
  const W = Math.ceil((x1 - x0) / step) + 3;
  const H = Math.ceil((y1 - y0) / step) + 3;
  const f = new Float32Array(W * H);
  // the rim sits a touch outside the outline and its corners are rounded off
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) f[j * W + i] = field(loops, x0 + i * step, y0 + j * step);
  const soft = new Float32Array(f);
  for (let k = 0; k < 2; k++) {
    const src = new Float32Array(soft);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const n = j * W + i;
      soft[n] = (src[n] * 4 + (src[n - 1] + src[n + 1] + src[n - W] + src[n + W]) * 2 + src[n - W - 1] + src[n - W + 1] + src[n + W - 1] + src[n + W + 1]) / 16;
    }
  }
  for (let n = 0; n < f.length; n++) f[n] = soft[n] + step * 0.35;
  // the membrane
  const u = new Float32Array(W * H);
  const push = step * step;
  for (let k = 0; k < 200; k++) {
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const n = j * W + i;
      if (f[n] <= 0) continue;
      const v = (u[n - 1] + u[n + 1] + u[n - W] + u[n + W] + push) / 4;
      u[n] += (v - u[n]) * 1.7;
    }
  }
  // the solve is stair-stepped at the rim: there, slope down along the distance
  const flat = new Float32Array(u);
  const lim = step * 1.7;
  for (let j = 2; j < H - 2; j++) for (let i = 2; i < W - 2; i++) {
    const n = j * W + i;
    if (f[n] <= 0 || f[n] >= lim) continue;
    let sum = 0;
    let c = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const m = n + b * W + a;
      if (f[m] < lim) continue;
      sum += flat[m] / f[m];
      c++;
    }
    if (c) u[n] = (f[n] * sum) / c;
  }
  // iron it: creases at tight corners catch the light
  for (let k = 0; k < 5; k++) {
    const src = new Float32Array(u);
    for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
      const n = j * W + i;
      if (f[n] < step * 0.9) continue;
      u[n] = (src[n] * 2 + (src[n - 1] + src[n + 1] + src[n - W] + src[n + W])) / 6;
    }
  }
  const pos = [];
  const idx = [];
  const memo = new Map();
  const inner = (n, s) => {
    const key = n * 2 + (s > 0 ? 1 : 0);
    if (memo.has(key)) return memo.get(key);
    const z = Math.sqrt(Math.max(0, u[n])) * puff;
    pos.push(x0 + (n % W) * step - cx, y0 + Math.floor(n / W) * step - cy, s * z);
    memo.set(key, pos.length / 3 - 1);
    return pos.length / 3 - 1;
  };
  const rim = (a, b) => {
    const key = 'r' + Math.min(a, b) + '_' + Math.max(a, b);
    if (memo.has(key)) return memo.get(key);
    const t = f[a] / (f[a] - f[b]);
    const ax = a % W;
    const ay = Math.floor(a / W);
    pos.push(x0 + (ax + ((b % W) - ax) * t) * step - cx, y0 + (ay + (Math.floor(b / W) - ay) * t) * step - cy, 0);
    memo.set(key, pos.length / 3 - 1);
    return pos.length / 3 - 1;
  };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const q = [j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i];
    if (!q.some((n) => f[n] > 0)) continue;
    for (const s of [1, -1]) {
      const poly = [];
      for (let k = 0; k < 4; k++) {
        const a = q[k];
        const b = q[(k + 1) % 4];
        if (f[a] > 0) poly.push(inner(a, s));
        if (f[a] > 0 !== f[b] > 0) poly.push(rim(a, b));
      }
      for (let k = 1; k < poly.length - 1; k++) idx.push(...(s > 0 ? [poly[0], poly[k], poly[k + 1]] : [poly[0], poly[k + 1], poly[k]]));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

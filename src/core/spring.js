// Damped springs. Everything that returns home rides one of these.
// k = stiffness, d = damping. Under-damped on purpose so things overshoot
// a little and settle, which reads as weight rather than easing.

import { env } from './env.js';

export class Spring {
  constructor(value = 0, { k = 220, d = 16 } = {}) {
    this.x = value;
    this.v = 0;
    this.target = value;
    this.k = k;
    this.d = d;
  }
  set(v) {
    this.x = this.target = v;
    this.v = 0;
  }
  step(dt) {
    if (env.reduced) {
      // settle instantly: no overshoot, no wobble
      this.x = this.target;
      this.v = 0;
      return this.x;
    }
    // fixed substeps keep stiff springs stable on slow frames
    const n = Math.ceil(dt / (1 / 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -this.k * (this.x - this.target) - this.d * this.v;
      this.v += a * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  get idle() {
    return Math.abs(this.x - this.target) < 0.01 && Math.abs(this.v) < 0.01;
  }
}

// helper for a bundle of springs (x, y, rot, scale...)
export function springs(keys, opts) {
  const o = {};
  for (const k of keys) o[k] = new Spring(k.startsWith('s') ? 1 : 0, opts);
  return o;
}

export function stepAll(obj, dt) {
  let idle = true;
  for (const k in obj) {
    obj[k].step(dt);
    if (!obj[k].idle) idle = false;
  }
  return idle;
}

// One fixed, pointer-transparent canvas for every overlay effect
// (particles, ink, ghost trail, reel ripples). It only draws while
// something is alive, so an idle page costs nothing.

import { env, onEnvChange } from '../core/env.js';
import { addTick, wake } from '../core/loop.js';

let canvas = null;
let ctx = null;
const items = new Set();
let w = 0;
let h = 0;
let cleared = true;

export const theme = {
  accent: '#b5603a',
  fg: '#ede8df',
  bg: '#16130f',
  font: '"Anybody", sans-serif',
  refresh() {
    const cs = getComputedStyle(document.documentElement);
    this.accent = cs.getPropertyValue('--accent').trim() || this.accent;
    this.fg = cs.getPropertyValue('--fg').trim() || this.fg;
    this.bg = cs.getPropertyValue('--bg').trim() || this.bg;
  },
};

function size() {
  w = innerWidth;
  h = innerHeight;
  canvas.width = Math.round(w * env.dpr);
  canvas.height = Math.round(h * env.dpr);
  ctx.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
}

export function initFx() {
  canvas = document.createElement('canvas');
  canvas.className = 'fx';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');
  size();
  onEnvChange(size);
  addTick((dt) => {
    if (!items.size) {
      if (!cleared) {
        ctx.clearRect(0, 0, w, h);
        cleared = true;
      }
      return false;
    }
    ctx.clearRect(0, 0, w, h);
    cleared = false;
    for (const it of items) {
      if (it.update(dt) === false) items.delete(it);
      else it.draw(ctx);
    }
    return true;
  });
}

export function addFx(item) {
  if (!ctx) return;
  items.add(item);
  wake();
}

export function fxCount() {
  return items.size;
}

// Echo trail (26): ghost letters of the current chapter's word drop off
// behind the cursor (or a dragging finger) and fade.

import { addFx, theme } from './canvas.js';
import { env } from '../core/env.js';
import { input, on } from '../core/input.js';
import { find } from '../core/finds.js';

let spawned = 0;

let word = 'TOUCH';
let font = '"Anybody", sans-serif';
let idx = 0;
let lastX = null;
let lastY = null;
const ghosts = [];
let registered = false;
let enabled = true;

export function setTrailWord(w, f) {
  word = (w || 'TOUCH').replace(/[^A-Za-z0-9']/g, '') || 'TOUCH';
  if (f) font = f;
  idx = 0;
}

export function setTrailEnabled(v) {
  enabled = v;
}

function ensure() {
  if (registered) return;
  registered = true;
  addFx({
    update(dt) {
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const g = ghosts[i];
        g.t += dt;
        g.y += g.vy * dt;
        g.vy += 120 * dt;
        if (g.t > g.life) ghosts.splice(i, 1);
      }
      if (!ghosts.length) registered = false;
      return ghosts.length > 0;
    },
    draw(ctx) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const g of ghosts) {
        const k = 1 - g.t / g.life;
        ctx.globalAlpha = 0.5 * k * k;
        ctx.fillStyle = g.color;
        ctx.font = `900 ${g.size}px ${g.font}`;
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.rotate(g.rot);
        ctx.fillText(g.ch, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  });
}

on('move', (e) => {
  if (!enabled) return;
  if (e.pointerType !== 'mouse' && !input.down) return;
  if (lastX === null) {
    lastX = e.clientX;
    lastY = e.clientY;
    return;
  }
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  const step = env.compact ? 46 : 38;
  if (dx * dx + dy * dy < step * step) return;
  lastX = e.clientX;
  lastY = e.clientY;
  if (++spawned >= 30) find('trail');
  if (env.reduced) return; // no ghosts drawn, but the find still counts
  if (ghosts.length > 28) ghosts.shift();
  const fast = Math.min(1, input.speed / 2400);
  ghosts.push({
    ch: word[idx++ % word.length],
    x: e.clientX,
    y: e.clientY,
    vy: 10,
    rot: (Math.random() - 0.5) * 0.5,
    size: 22 + fast * 22,
    t: 0,
    life: 0.75,
    color: theme.accent,
    font,
  });
  ensure();
});

on('up', () => {
  lastX = lastY = null;
});

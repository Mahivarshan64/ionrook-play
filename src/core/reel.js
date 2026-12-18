// Reel mode (?reel=1): every touch leaves a soft ring so taps read on a
// screen recording. Fixed UI that would clutter a reel is hidden in CSS.

import { env } from './env.js';
import { on, input } from './input.js';
import { addFx, theme } from '../fx/canvas.js';

export function initReel() {
  if (!env.reel) return;

  on('down', (e) => {
    const x = e.clientX;
    const y = e.clientY;
    let t = 0;
    const color = theme.accent;
    addFx({
      update(dt) {
        t += dt;
        return t < 0.7;
      },
      draw(ctx) {
        const k = t / 0.7;
        const ease = 1 - Math.pow(1 - k, 3);
        ctx.globalAlpha = 0.55 * (1 - k);
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 14 + ease * 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 0.28 * (1 - k);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      },
    });

    // a soft dot follows the finger while it stays down
    const id = e.pointerId;
    let alive = true;
    let fade = 1;
    const off = on('up', (u) => {
      if (u.pointerId === id) {
        alive = false;
        off();
      }
    });
    addFx({
      update(dt) {
        if (!alive) fade -= dt * 5;
        return fade > 0;
      },
      draw(ctx) {
        const p = input.pointers.get(id) || { x: input.x, y: input.y };
        ctx.globalAlpha = 0.3 * Math.max(0, fade);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      },
    });
  });
}

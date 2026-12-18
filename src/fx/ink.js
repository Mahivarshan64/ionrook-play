// Ink drop (24): tap empty space and a blot lands, splashes, and soaks away.

import { addFx, theme } from './canvas.js';
import { env } from '../core/env.js';

const rand = (a, b) => a + Math.random() * (b - a);

export function inkDrop(x, y) {
  const color = theme.accent;
  const R = env.compact ? 26 : 34;
  const blob = { r: 0, v: 0, target: R };
  const lobes = Array.from({ length: 9 }, (_, i) => ({
    a: (i / 9) * Math.PI * 2 + rand(-0.2, 0.2),
    k: rand(0.82, 1.18),
  }));
  const drops = Array.from({ length: env.reduced ? 0 : 7 }, () => {
    const a = rand(0, Math.PI * 2);
    const d = R * rand(1.3, 2.6);
    return { a, d: 0, target: d, s: rand(2.5, 6.5), delay: rand(0, 0.06) };
  });
  let t = 0;
  const life = 1.6;

  addFx({
    update(dt) {
      t += dt;
      if (env.reduced) {
        blob.r = R;
      } else {
        const a = -900 * (blob.r - blob.target) - 22 * blob.v;
        blob.v += a * dt;
        blob.r = Math.max(0, blob.r + blob.v * dt);
      }
      for (const d of drops) {
        if (t > d.delay) d.d += (d.target - d.d) * Math.min(1, dt * 14);
      }
      return t < life;
    },
    draw(ctx) {
      const fade = t < 0.9 ? 1 : Math.max(0, 1 - (t - 0.9) / (life - 0.9));
      ctx.globalAlpha = fade;
      ctx.fillStyle = color;
      ctx.beginPath();
      lobes.forEach((l, i) => {
        const r = blob.r * l.k;
        const px = x + Math.cos(l.a) * r;
        const py = y + Math.sin(l.a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else {
          const prev = lobes[i - 1];
          const ma = (prev.a + l.a) / 2;
          const mr = blob.r * ((prev.k + l.k) / 2) * 1.08;
          ctx.quadraticCurveTo(x + Math.cos(ma) * mr, y + Math.sin(ma) * mr, px, py);
        }
      });
      ctx.closePath();
      ctx.fill();
      for (const d of drops) {
        if (t < d.delay) continue;
        ctx.beginPath();
        ctx.arc(x + Math.cos(d.a) * d.d, y + Math.sin(d.a) * d.d, d.s, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  });
}

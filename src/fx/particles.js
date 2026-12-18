// Particle bursts: pops, explosions, crumbs. Viewport coordinates.

import { addFx, theme } from './canvas.js';
import { env } from '../core/env.js';

const rand = (a, b) => a + Math.random() * (b - a);

export function burst(x, y, opts = {}) {
  const {
    count = 26,
    speed = 520,
    size = 7,
    gravity = 1300,
    color = theme.accent,
    life = 0.9,
    shape = 'mix', // 'square' | 'dot' | 'shard' | 'mix'
    spread = Math.PI * 2,
    angle = 0,
  } = opts;
  const n = env.compact ? Math.round(count * 0.7) : count;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed * rand(0.35, 1);
    parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - speed * 0.2,
      r: rand(0, Math.PI),
      vr: rand(-12, 12),
      s: size * rand(0.5, 1.4),
      t: 0,
      life: life * rand(0.6, 1.1),
      kind: shape === 'mix' ? ['square', 'dot', 'shard'][i % 3] : shape,
    });
  }
  addFx({
    update(dt) {
      let alive = false;
      for (const p of parts) {
        p.t += dt;
        if (p.t > p.life) continue;
        alive = true;
        p.vy += gravity * dt;
        p.vx *= 1 - 1.6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
      }
      return alive;
    },
    draw(ctx) {
      ctx.fillStyle = color;
      for (const p of parts) {
        if (p.t > p.life) continue;
        const k = 1 - p.t / p.life;
        const s = p.s * (0.4 + 0.6 * k);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        if (p.kind === 'dot') {
          ctx.beginPath();
          ctx.arc(0, 0, s * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'shard') {
          ctx.beginPath();
          ctx.moveTo(-s, -s * 0.3);
          ctx.lineTo(s, 0);
          ctx.lineTo(-s * 0.4, s * 0.5);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-s / 2, -s / 2, s, s);
        }
        ctx.restore();
      }
    },
  });
}

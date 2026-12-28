// Bubble wrap, the real kind: a clear sheet over a word. Every full bubble is
// a lens that magnifies what's under it; pop it and it goes flat and creased.
// Hold and drag to clear a path. Pop the lot and a new sheet comes down.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { find } from '../core/finds.js';
import { wake } from '../core/loop.js';
import { stageCanvas, palette, gesture, clamp } from './kit.js';
import { shine } from './gloss.js';

const WORDS = ['IONROOK', 'POP ME', 'ONE MORE', 'STOP IT', 'GO HOME'];

export default function bubbles(el) {
  const canvas = el.querySelector('canvas');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  let list = []; // { x, y, popped, t, seed }
  let r = 20;
  let under = null; // the word, drawn once
  let round = 0;
  let pops = 0;
  let refillAt = 0;
  let drop = 1; // 0 to 1: a new sheet settling
  let dirty = true;

  function print() {
    under = document.createElement('canvas');
    under.width = canvas.width;
    under.height = canvas.height;
    const c = under.getContext('2d');
    c.scale(cv.dpr, cv.dpr);
    c.fillStyle = col.accent;
    c.fillRect(0, 0, cv.w, cv.h);
    c.fillStyle = col.bg;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = WORDS[round % WORDS.length];
    const lines = cv.w < 520 && w.includes(' ') ? w.split(' ') : [w];
    c.font = '900 100px "Anybody"';
    try {
      c.fontStretch = 'expanded';
    } catch {
      /* older canvas */
    }
    // stretched to fill the sheet: big enough to read through the bubbles
    const wide = Math.max(...lines.map((l) => c.measureText(l).width));
    const sx = (cv.w * 0.93) / wide;
    const sy = Math.min((cv.h * 0.72) / (lines.length * 72), sx * 1.9);
    lines.forEach((l, i) => {
      c.save();
      c.translate(cv.w / 2, cv.h / 2 + (i - (lines.length - 1) / 2) * sy * 84);
      c.scale(sx, sy);
      c.fillText(l, 0, 4);
      c.restore();
    });
  }
  function build() {
    cv.fit();
    col = palette(el);
    const s = clamp(cv.w / (cv.w < 520 ? 8.2 : 15.5), 38, 60);
    r = s * 0.46;
    list = [];
    const cols = Math.floor((cv.w - s * 0.1) / s);
    const rows = Math.floor((cv.h - s * 0.2) / (s * 0.88));
    const ox = (cv.w - (cols - 1) * s) / 2;
    const oy = (cv.h - (rows - 1) * s * 0.88) / 2;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols - (j % 2 ? 1 : 0); i++) list.push({ x: ox + i * s + (j % 2 ? s / 2 : 0), y: oy + j * s * 0.88, popped: false, t: 1, seed: Math.random() * 7 });
    print();
    dirty = true;
  }

  function pop(b) {
    if (b.popped) return;
    b.popped = true;
    b.t = 0;
    sound.bubble();
    if (navigator.vibrate) navigator.vibrate(8);
    if (++pops === 5) find('bubble');
    if (pops % 5 === 0) ui.broke(1);
    if (list.every((q) => q.popped)) refillAt = performance.now() + 700;
    wake();
  }
  const at = (x, y) => list.find((b) => !b.popped && Math.hypot(b.x - x, b.y - y) < r * 1.12);
  let last = null;
  gesture(canvas, {
    down(p) {
      if (refillAt) return false;
      const b = at(p.x, p.y);
      last = p;
      if (b) pop(b);
      return !!b || !env.touch;
    },
    move(p) {
      // a fast finger must not skip bubbles
      const n = Math.max(1, Math.ceil(Math.hypot(p.x - last.x, p.y - last.y) / (r * 0.8)));
      for (let i = 1; i <= n; i++) {
        const b = at(last.x + ((p.x - last.x) * i) / n, last.y + ((p.y - last.y) * i) / n);
        if (b) pop(b);
      }
      last = p;
    },
  });

  function draw() {
    cv.clear();
    const D = cv.dpr;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(0, 0, cv.w, cv.h, 14) : ctx.rect(0, 0, cv.w, cv.h);
    ctx.clip();
    ctx.drawImage(under, 0, 0, cv.w, cv.h);
    // the film between the bubbles
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, 0, cv.w, cv.h);
    const oy = (1 - drop) * -cv.h * 0.2;
    ctx.translate(0, oy);
    ctx.globalAlpha = drop;
    for (const b of list) {
      ctx.save();
      ctx.translate(b.x, b.y);
      if (!b.popped) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.save();
        ctx.clip();
        // the lens: what's underneath, bigger
        const z = r / 1.2;
        ctx.drawImage(under, (b.x - z) * D, (b.y - z) * D, z * 2 * D, z * 2 * D, -r, -r, r * 2, r * 2);
        const g = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
        g.addColorStop(0, 'rgba(255,255,255,0.34)');
        g.addColorStop(0.55, 'rgba(255,255,255,0.04)');
        g.addColorStop(0.86, 'rgba(40,20,0,0.16)');
        g.addColorStop(1, 'rgba(40,20,0,0.5)');
        ctx.fillStyle = g;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
        shine(ctx, -r * 0.36, -r * 0.46, r * 0.32, r * 0.17, -0.65, 0.95);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.82, 0.35, 1.25);
        ctx.stroke();
      } else {
        // flat, with creases; a quick puff as it goes
        const k = b.t < 1 ? 1 + Math.sin(b.t * Math.PI) * 0.22 : 1;
        ctx.scale(k, k);
        ctx.fillStyle = 'rgba(40,20,0,0.13)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const a = b.seed + i * 1.31;
          ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,0.6)' : 'rgba(40,20,0,0.34)';
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r * 0.84, Math.sin(a) * r * 0.84);
          ctx.quadraticCurveTo(Math.cos(a + 0.7) * r * 0.3, Math.sin(a + 0.7) * r * 0.3, Math.cos(a + 1.2) * r * 0.36, Math.sin(a + 1.2) * r * 0.36);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(40,20,0,0.2)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    activate() {
      if (!list.length || canvas.clientWidth !== cv.w) build();
      dirty = true;
    },
    update(dt, now) {
      if (!list.length) build();
      let busy = dirty;
      dirty = false;
      for (const b of list) {
        if (b.t < 1) {
          b.t = Math.min(1, b.t + dt * 6);
          busy = true;
        }
      }
      if (refillAt && now > refillAt) {
        refillAt = 0;
        round++;
        build();
        drop = env.reduced ? 1 : 0;
        sound.whoosh(0.3, true);
        rebuilt();
      }
      if (drop < 1) {
        drop = Math.min(1, drop + dt * 3);
        busy = true;
      }
      if (busy) draw();
      return busy || !!refillAt;
    },
    keyboard() {
      list.filter((b) => !b.popped).slice(0, 7).forEach((b, i) => setTimeout(() => pop(b), i * 60));
    },
    resize(reason) {
      if (reason === 'resize') build();
    },
    reset() {
      round = 0;
      build();
    },
  };
}

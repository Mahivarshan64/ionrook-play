// SATISFYING: a pop-it shaped like the rook. Tap a bubble, or drag across a
// row, to pop them. Pop every one and it flips itself over; the button flips
// it whenever you like. Flipping turns every bubble inside out, like the real
// thing: what was popped is a fresh bubble on the other side.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { wake } from '../core/loop.js';
import { stageCanvas, palette, gesture, clamp } from './kit.js';
import { mix, shine, floorShadow } from './gloss.js';

// silicone rainbow, top to bottom: every colour the site owns
const BANDS = ['#ff4a2b', '#ff7eb6', '#ffd02e', '#ede8df', '#2d4bff'];

// the rook, in a 0..1 box: battlements, neck, body, foot
const ROOK = [
  [0.08, 0], [0.3, 0], [0.3, 0.11], [0.4, 0.11], [0.4, 0], [0.6, 0], [0.6, 0.11], [0.7, 0.11], [0.7, 0], [0.92, 0],
  [0.92, 0.24], [0.78, 0.33], [0.8, 0.74], [0.95, 0.84], [0.95, 1], [0.05, 1], [0.05, 0.84], [0.2, 0.74], [0.22, 0.33], [0.08, 0.24],
];
const FLIP_S = 0.55;

export default function popit(el) {
  const canvas = el.querySelector('canvas');
  const flipBtn = el.querySelector('.popit-flip');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  let shape = []; // polygon in CSS px
  let box = { x: 0, y: 0, w: 0, h: 0 };
  let bubbles = []; // { x, y, popped, sq }
  let r = 18;
  let flip = null; // { t, swapped }
  let dragging = false;
  let fullFlip = false; // the flip that follows popping them all

  function inShape(x, y) {
    let c = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const a = shape[i];
      const b = shape[j];
      if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  function distToEdge(x, y) {
    let d = Infinity;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const [ax, ay] = shape[j];
      const [bx, by] = shape[i];
      const dx = bx - ax;
      const dy = by - ay;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t));
    }
    return d;
  }

  function build() {
    cv.fit();
    col = palette(el);
    const H = cv.h * 0.92;
    const W = Math.min(cv.w * 0.94, H * 0.82);
    box = { x: (cv.w - W) / 2, y: (cv.h - H) / 2, w: W, h: H };
    shape = ROOK.map(([u, v]) => [box.x + u * W, box.y + v * H]);
    // hex-packed bubbles, as many as fit with a margin from the edge
    const s = clamp(Math.sqrt((W * H * 0.6) / 34), env.touch ? 42 : 36, 56);
    r = s * 0.42;
    const prev = bubbles;
    bubbles = [];
    const rowH = s * 0.88;
    for (let y = box.y + r * 1.25, row = 0; y < box.y + H - r; y += rowH, row++) {
      for (let x = box.x + r * 1.2 + (row % 2 ? s / 2 : 0); x < box.x + W - r; x += s) {
        if (inShape(x, y) && distToEdge(x, y) > r * 1.08) bubbles.push({ x, y, popped: false, sq: 0, c: BANDS[clamp(Math.floor(((y - box.y) / H) * BANDS.length), 0, BANDS.length - 1)] });
      }
    }
    // a resize keeps what was popped, as far as the count allows
    prev.forEach((b, i) => bubbles[i] && (bubbles[i].popped = b.popped));
  }

  function popAt(x, y) {
    if (flip) return;
    for (const b of bubbles) {
      if (b.popped || Math.hypot(b.x - x, b.y - y) > r * 1.15) continue;
      b.popped = true;
      b.sq = 1;
      sound.pop(140 + Math.random() * 60);
      wake();
      if (bubbles.every((q) => q.popped)) {
        find('popall');
        ui.broke(1);
        fullFlip = true;
        setTimeout(() => startFlip(), env.reduced ? 0 : 500);
      }
      return;
    }
  }

  function startFlip(byHand = false) {
    if (flip) return;
    flip = { t: env.reduced ? 1 : 0, swapped: false };
    if (byHand) find('flipit');
    sound.whoosh(0.35, true);
    wake();
  }
  function swapSides() {
    for (const b of bubbles) {
      b.popped = !b.popped;
      b.sq = 0;
    }
    flip.swapped = true;
    sound.thud(90, 0.3);
  }

  gesture(canvas, {
    down(p) {
      // anywhere on or beside the rook: a drag can start next to it
      // with a mouse, anywhere on the canvas; on touch, only at the rook, so
      // the page still scrolls past it
      if (flip) return false;
      if (env.touch && (p.x < box.x - 20 || p.x > box.x + box.w + 20 || p.y < box.y - 10 || p.y > box.y + box.h + 10)) return false;
      dragging = true;
      popAt(p.x, p.y);
      return true;
    },
    move(p) {
      if (dragging) popAt(p.x, p.y);
    },
    up() {
      dragging = false;
    },
  });
  flipBtn.addEventListener('click', () => startFlip(true));

  // keyboard: Enter pops the next bubble
  el.tabIndex = 0;
  el.setAttribute('aria-label', 'Pop-it shaped like a rook. Press Enter to pop the next bubble.');
  el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target === el) {
      e.preventDefault();
      const b = bubbles.find((q) => !q.popped);
      if (b) popAt(b.x, b.y);
    }
  });

  // ---------- drawing ----------
  function draw() {
    cv.clear();
    if (!shape.length) return;
    const popped = bubbles.filter((b) => b.popped).length;
    canvas.dataset.left = String(bubbles.length - popped);
    const sx = flip ? Math.max(0.04, Math.abs(Math.cos(Math.PI * flip.t))) : 1;
    ctx.save();
    ctx.translate(cv.w / 2, 0);
    ctx.scale(sx, 1);
    ctx.translate(-cv.w / 2, 0);
    const board = new Path2D();
    shape.forEach(([x, y], i) => (i ? board.lineTo(x, y) : board.moveTo(x, y)));
    board.closePath();
    ctx.lineJoin = 'round';
    floorShadow(ctx, cv.w / 2 + 10, box.y + box.h + 8, box.w * 0.6, 14, 0.9);
    // its thickness, then the face in bands
    ctx.save();
    ctx.translate(4, 7);
    ctx.fillStyle = ctx.strokeStyle = '#4a1712';
    ctx.lineWidth = 14;
    ctx.fill(board);
    ctx.stroke(board);
    ctx.restore();
    const g = ctx.createLinearGradient(0, box.y - 7, 0, box.y + box.h + 7);
    BANDS.forEach((c, i) => {
      const a = i / BANDS.length;
      const b = (i + 1) / BANDS.length;
      g.addColorStop(a + (i ? 0.012 : 0), mix(c, '#2a0d00', 0.08));
      g.addColorStop(b - 0.012, mix(c, '#2a0d00', 0.16));
    });
    ctx.fillStyle = ctx.strokeStyle = g;
    ctx.lineWidth = 14;
    ctx.fill(board);
    ctx.stroke(board);
    // a lit edge along the top left
    ctx.save();
    ctx.translate(-1.5, -2);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.stroke(board);
    ctx.restore();
    for (const b of bubbles) {
      const rr = r * (1 - 0.18 * b.sq);
      const dark = mix(b.c, '#2a0d00', 0.55);
      if (b.popped) {
        // pushed in: dark at the lamp's side, light on the far wall
        const k = ctx.createRadialGradient(b.x + rr * 0.3, b.y + rr * 0.36, rr * 0.05, b.x, b.y, rr);
        k.addColorStop(0, mix(b.c, '#ffffff', 0.12));
        k.addColorStop(0.55, mix(b.c, '#2a0d00', 0.26));
        k.addColorStop(1, dark);
        ctx.fillStyle = k;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rr, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rr, 0.25, 1.5);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(20,5,0,0.34)';
        ctx.beginPath();
        ctx.arc(b.x + 2, b.y + 3.5, rr * 1.04, 0, Math.PI * 2);
        ctx.fill();
        const k = ctx.createRadialGradient(b.x - rr * 0.34, b.y - rr * 0.4, rr * 0.05, b.x, b.y, rr * 1.05);
        k.addColorStop(0, mix(b.c, '#ffffff', 0.55));
        k.addColorStop(0.45, b.c);
        k.addColorStop(1, dark);
        ctx.fillStyle = k;
        ctx.beginPath();
        ctx.arc(b.x, b.y, rr, 0, Math.PI * 2);
        ctx.fill();
        shine(ctx, b.x - rr * 0.34, b.y - rr * 0.44, rr * 0.28, rr * 0.16, -0.6, 0.95);
      }
    }
    ctx.restore();
  }

  return {
    activate() {
      if (!bubbles.length || canvas.clientWidth !== cv.w) build();
      draw();
    },
    resize() {
      build();
      draw();
    },
    update(dt) {
      if (!bubbles.length) build();
      let busy = false;
      for (const b of bubbles) {
        if (b.sq > 0) {
          b.sq = env.reduced ? 0 : Math.max(0, b.sq - dt * 6);
          busy = true;
        }
      }
      if (flip) {
        flip.t = Math.min(1, flip.t + dt / FLIP_S);
        if (!flip.swapped && flip.t >= 0.5) swapSides();
        if (flip.t >= 1) {
          if (!flip.swapped) swapSides();
          flip = null;
          if (fullFlip) {
            fullFlip = false;
            // after popping them all, the other side is fresh: start over clean
            for (const b of bubbles) b.popped = false;
          }
        }
        busy = true;
      }
      draw();
      return busy;
    },
    deactivate() {
      dragging = false;
    },
    reset() {
      flip = null;
      fullFlip = false;
      for (const b of bubbles) {
        b.popped = false;
        b.sq = 0;
      }
      draw();
    },
  };
}

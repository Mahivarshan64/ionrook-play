// Small shared kit for the canvas toys (v3): a crisp canvas sized to its box,
// the chapter's colours read from CSS (Ink, Bone and the one accent), and a
// pointer helper that claims the gesture and captures it.

import { env } from '../core/env.js';
import { wake } from '../core/loop.js';

// A canvas that fills its own CSS box at devicePixelRatio (capped at 2).
// Drawing uses CSS pixels: the context is pre-scaled.
export function stageCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const s = { ctx, w: 0, h: 0, dpr: 1 };
  s.fit = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return false;
    if (w === s.w && h === s.h && dpr === s.dpr) return false;
    s.w = w;
    s.h = h;
    s.dpr = dpr;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  };
  s.clear = () => ctx.clearRect(0, 0, s.w, s.h);
  return s;
}

// The chapter's palette, read from the element's own CSS variables.
export function palette(el) {
  const cs = getComputedStyle(el);
  const v = (n, d) => cs.getPropertyValue(n).trim() || d;
  return { fg: v('--fg', '#16130F'), bg: v('--bg', '#EDE8DF'), accent: v('--accent', '#FF4A2B') };
}

// Pointer gestures on an element, in its own CSS-pixel coordinates. Only a
// press the toy takes (down returns truthy) blocks scrolling on touch.
// handlers: down(p, e) -> truthy to take the gesture; move(p, e); up(p, e)
// Each point carries t (ms) and a smoothed velocity vx, vy (px/s).
export function gesture(el, { down, move, up }) {
  let id = null;
  let last = null;
  const at = (e) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), vx: 0, vy: 0 };
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || id !== null) return;
    const p = at(e);
    if (!down || !down(p, e)) return;
    e.playClaimed = true;
    id = e.pointerId;
    last = p;
    try {
      el.setPointerCapture(id);
    } catch {
      /* capture is a nicety */
    }
    wake();
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const p = at(e);
    const dt = Math.max(1, p.t - last.t) / 1000;
    p.vx = last.vx * 0.4 + ((p.x - last.x) / dt) * 0.6;
    p.vy = last.vy * 0.4 + ((p.y - last.y) / dt) * 0.6;
    last = p;
    move?.(p, e);
    wake();
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    const p = at(e);
    p.vx = last.vx;
    p.vy = last.vy;
    // a release long after the last move is not a flick
    if (p.t - last.t > 90) p.vx = p.vy = 0;
    up?.(p, e);
    wake();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // the canvas lets the page scroll (touch-action: pan-y); a touch that took
  // the toy stops the scroll here. pointerdown fires before touchstart.
  el.addEventListener(
    'touchstart',
    (e) => {
      if (id !== null && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );
  return { get held() {
    return id !== null;
  } };
}

// Particle cap per toy: 300 on phone, 700 above.
export const PARTICLE_CAP = () => (env.breakpoint === 'phone' ? 300 : 700);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// Read-safe localStorage (private mode, blocked storage).
export const store = {
  get(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage blocked: lasts for this visit */
    }
  },
};

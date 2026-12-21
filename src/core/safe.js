// HUD safe zones. The broken/found counter (top-left), the sound toggle
// (top-right), the chapter label (bottom-left) and "skip to the button"
// (bottom-right) must never be covered by a prop, the rook, a loose letter or
// a toy. Each zone is the element's box plus PAD on every side.
//
// The HUD is fixed to the screen and chapters scroll, so zonesFor(section)
// pins the top zones to the section's top and the bottom zones to its bottom:
// exactly where they sit when a one-screen chapter fills the screen.
// Physics stages turn these into static blocks (src/objects/stage.js).

import { env } from './env.js';

export const PAD = 21;
const SEL = ['.ui-counter', '.ui-mute', '.ui-chaos', '.ui-chapter', '.ui-skip'];

// The HUD's boxes on screen, inflated by PAD. Hidden parts (reel mode) are
// skipped. Cached for a quarter second: callers may ask every frame.
let cache = null;
let cacheAt = 0;
addEventListener('resize', () => (cache = null));
export function hudRects() {
  const now = performance.now();
  if (cache && now - cacheAt < 250) return cache;
  cacheAt = now;
  cache = measureHud();
  return cache;
}

function measureHud() {
  const out = [];
  for (const s of SEL) {
    const el = document.querySelector(s);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
    out.push({
      id: s.slice(4),
      x: r.left - PAD,
      y: r.top - PAD,
      w: r.width + PAD * 2,
      h: r.height + PAD * 2,
      top: r.top + r.height / 2 < innerHeight / 2,
    });
  }
  return out;
}

// The same zones in a section's own coordinates (top zones from its top,
// bottom zones from its bottom). Sections are full width, so x is unchanged.
export function zonesFor(section) {
  const H = section.clientHeight;
  return hudRects().map((z) => ({ ...z, y: z.top ? z.y : H - (innerHeight - z.y) }));
}

// Is a point (screen px) inside any zone?
export function inZone(x, y, rects = hudRects()) {
  return rects.some((z) => x > z.x && x < z.x + z.w && y > z.y && y < z.y + z.h);
}

// Where a box of size w x h centred at (x, y) has to move to clear every zone
// (screen px): the smallest push out of each zone it overlaps, or null.
export function pushOut(x, y, w, h, rects = hudRects(), bw = innerWidth, bh = innerHeight) {
  let dx = 0;
  let dy = 0;
  for (const z of rects) {
    const l = x - w / 2;
    const r = x + w / 2;
    const t = y - h / 2;
    const b = y + h / 2;
    if (r < z.x || l > z.x + z.w || b < z.y || t > z.y + z.h) continue;
    const opts = [
      { dx: z.x + z.w - l, dy: 0 },
      { dx: z.x - r, dy: 0 },
      { dx: 0, dy: z.y + z.h - t },
      { dx: 0, dy: z.y - b },
    ];
    // never push off the screen
    const ok = opts.filter((o) => x + o.dx - w / 2 >= 0 && x + o.dx + w / 2 <= bw && y + o.dy - h / 2 >= 0 && y + o.dy + h / 2 <= bh);
    const best = (ok.length ? ok : opts).reduce((a, c) => (Math.abs(c.dx) + Math.abs(c.dy) < Math.abs(a.dx) + Math.abs(a.dy) ? c : a));
    dx += best.dx;
    dy += best.dy;
  }
  return dx || dy ? { dx, dy } : null;
}

// Layout padding that keeps big words clear of the HUD strips (px).
export function safeInsets() {
  const r = hudRects();
  const top = Math.max(0, ...r.filter((z) => z.top).map((z) => z.y + z.h));
  const bottom = Math.max(0, ...r.filter((z) => !z.top).map((z) => innerHeight - z.y));
  return { top, bottom, reel: env.reel };
}

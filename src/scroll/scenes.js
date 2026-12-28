// Scroll-story scenes: what scrolling does in each gap between chapters.
// Every scene is scrubbed by the gap's progress p (see gaps.js):
//   p 0 to 0.5  chapter A slides up off the scene: the scene shows from the bottom up
//   p 0.5       the scene fills the screen
//   p 0.5 to 1  chapter B slides up over it: the scene shows from the top down
// so each scene does its early work low on the screen and its late work high.
// Transforms, opacity and SVG only. Under reduced motion gaps.js skips all of
// this and fades A's colour into B's.

import { env, onEnvChange } from '../core/env.js';
import { on, input, motion } from '../core/input.js';
import { sound } from '../core/sound.js';
import { setScene, gaps, hudNow } from './gaps.js';
import { CHAPTER_PROPS } from '../objects/registry.js';
import { addTick, wake } from '../core/loop.js';
import { Spring } from '../core/spring.js';
import { makeImage, shapeOf } from '../objects/assets.js';
import { harp, needles, orbits, curtain } from './lines.js';

const NS = 'http://www.w3.org/2000/svg';
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const rand = (a, b) => a + Math.random() * (b - a);

function el(tag, cls, parent, css) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (css) e.style.cssText = css;
  parent?.appendChild(e);
  return e;
}
function svgEl(tag, parent, attrs = {}) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent?.appendChild(e);
  return e;
}
// fire fn once each time p passes mark going forward
function crossing(mark, fn) {
  let last = 0;
  return (p) => {
    if (last < mark && p >= mark) fn();
    last = p;
  };
}
const V = () => ({ w: innerWidth, h: innerHeight });

// ---------- 1. ARRIVAL -> GRAVITY: the floor gives way ----------
function floorGivesWay(sc) {
  sc.style.background = 'var(--gap-b)';
  const cols = env.compact ? 4 : 7;
  const rows = env.compact ? 7 : 5;
  const tiles = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const t = el('div', 's-tile', sc, `left:${(c / cols) * 100}%;top:${(r / rows) * 100}%;width:${100 / cols + 0.3}%;height:${100 / rows + 0.3}%`);
      // the bottom row goes first, then the floor above it
      tiles.push({ t, t0: 0.08 + ((rows - 1 - r) / rows) * 0.3 + rand(0, 0.06), spin: rand(-1, 1), drift: rand(-0.06, 0.06) });
    }
  }
  const letters = [...'ANYTHING'].map((ch, i) => ({
    e: el('span', 's-fall-letter', sc, `left:${8 + i * 11}%`),
    t0: 0.16 + rand(0, 0.2),
    spin: rand(-1.4, 1.4),
    ch,
  }));
  letters.forEach((l) => (l.e.textContent = l.ch));
  const thud = crossing(0.2, () => sound.thud(160, 0.6));
  return {
    progress(p) {
      const { h, w } = V();
      thud(p);
      for (const x of tiles) {
        const k = Math.max(0, p - x.t0);
        const crack = seg(p, x.t0 - 0.05, x.t0);
        const y = k * k * h * 10;
        x.t.style.transform = `translate3d(${(x.drift * k * w).toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(x.spin * (crack * 0.03 + k * 3)).toFixed(3)}rad)`;
      }
      for (const l of letters) {
        const k = Math.max(0, p - l.t0);
        const y = -0.3 * h + k * k * h * 12;
        l.e.style.transform = `translate3d(0,${y.toFixed(1)}px,0) rotate(${(l.spin * k * 4).toFixed(3)}rad)`;
      }
    },
    // A's colour wherever a floor tile still is (their small spin ignored)
    back(p, px, py) {
      const { h, w } = V();
      for (let i = 0; i < tiles.length; i++) {
        const x = tiles[i];
        const k = Math.max(0, p - x.t0);
        const left = ((i % cols) / cols) * w + x.drift * k * w;
        const top = (Math.floor(i / cols) / rows) * h + k * k * h * 10;
        if (px >= left && px < left + w / cols && py >= top && py < top + h / rows) return false;
      }
      return true;
    },
  };
}

// ---------- 2. GRAVITY -> RUBBER: the whole chapter stretches like a sheet, snaps, RUBBER bounces in ----------
// The real GRAVITY section is the sheet: scrolling pulls it longer (scale from
// its top edge, a little narrower as it thins). At SNAP it lets go: a spring
// takes it back past its rest length and wobbles out. RUBBER, arriving next,
// gets the bounce. Individual `scale` / `translate` properties, so nothing
// else's transform is touched.
function rubberStretch(sc, g) {
  sc.style.background = 'var(--gap-b)';
  const A = g.prev || g.a; // what sits right above the gap: the chapter, or its tray
  const B = g.b;
  const SNAP = 0.44;
  const MAX = 0.6; // up to 60% longer before it gives
  const sheet = new Spring(0, { k: 340, d: 9 });
  const bounce = new Spring(0, { k: 230, d: 9 });
  const twang = crossing(SNAP, () => {
    sound.boing(180, 0.9);
    sheet.v -= 4; // let go: it flies back past its length
  });
  const land = crossing(0.5, () => {
    bounce.v -= 1100; // RUBBER comes in with too much bounce
    sound.boing(120, 0.5);
  });
  const strings = harp(sc); // the space the sheet leaves behind is strung
  let on = false;
  function paint() {
    const s = sheet.x;
    if (Math.abs(s) < 0.0005) {
      A.style.scale = '';
      A.style.zIndex = '';
    } else {
      A.style.transformOrigin = '50% 0';
      A.style.scale = `${(1 - s * 0.07).toFixed(4)} ${(1 + s).toFixed(4)}`;
      A.style.zIndex = '2'; // the stretched sheet hangs over the gap
    }
    B.style.translate = Math.abs(bounce.x) < 0.3 ? '' : `0 ${bounce.x.toFixed(1)}px`;
    if (on) hudNow(); // the sheet moves on its spring between scroll events
  }
  const stop = addTick((dt) => {
    if (!on && sheet.idle && bounce.idle) return false;
    sheet.step(dt);
    bounce.step(dt);
    if (sheet.idle) sheet.set(sheet.target);
    if (bounce.idle) bounce.set(0);
    paint();
    return !(sheet.idle && bounce.idle);
  });
  return {
    progress(p) {
      twang(p);
      land(p);
      strings.progress(p);
      // held: the sheet follows the scroll; past SNAP it springs home
      sheet.target = p < SNAP ? easeIn(seg(p, 0.04, SNAP)) * MAX : 0;
      if (env.reduced) {
        sheet.set(0);
        bounce.set(0);
        paint();
      }
      wake();
    },
    toggle(v) {
      on = v;
      strings.toggle(v);
      wake();
    },
    // the stretched sheet (A) hangs over the gap; below it, B's colour
    back(p, x, y) {
      return y > A.getBoundingClientRect().bottom;
    },
    dispose() {
      stop();
      strings.dispose();
      sheet.set(0);
      bounce.set(0);
      paint();
    },
  };
}

// ---------- 3. RUBBER -> MAGNET: everything is pulled to the centre, then let go ----------
function pullToCentre(sc) {
  const glyphs = [...'RUBBERYOURSRUBBERYOURSRU'].slice(0, env.compact ? 14 : 24).map((ch) => {
    const e = el('span', 's-glyph', sc);
    e.textContent = ch;
    e.style.fontSize = rand(4, 11).toFixed(1) + 'vmin';
    e.style.fontFamily = Math.random() < 0.5 ? 'var(--f-hand)' : 'var(--f-magnet)';
    return { e, x: rand(0.05, 0.95), y: rand(0.45, 0.98), spin: rand(-2, 2) };
  });
  const disc = el('div', 's-disc', sc);
  const snap = crossing(0.42, () => sound.pop(140));
  return {
    progress(p) {
      snap(p);
      const { w, h } = V();
      const cx = w / 2;
      const cy = h * 0.55;
      const a = easeIn(seg(p, 0.06, 0.42));
      const b = seg(p, 0.42, 0.62);
      for (const g of glyphs) {
        const sx = g.x * w - cx;
        const sy = g.y * h - cy;
        const r0 = Math.hypot(sx, sy);
        const th = Math.atan2(sy, sx) + a * 2.2 * (g.spin < 0 ? -1 : 1);
        const r = r0 * (1 - a * 0.94) + b * Math.max(w, h) * 1.2;
        g.e.style.transform = `translate3d(${(cx + Math.cos(th) * r).toFixed(1)}px,${(cy + Math.sin(th) * r).toFixed(1)}px,0) translate(-50%,-50%) rotate(${(g.spin * a).toFixed(2)}rad)`;
        g.e.style.opacity = (1 - b).toFixed(3);
      }
      // released: B's colour bursts out of the knot
      const R = Math.hypot(w, h);
      disc.style.transform = `translate3d(${cx}px,${cy}px,0) translate(-50%,-50%) scale(${(easeOut(b) * R / 50).toFixed(4)})`;
    },
    // B's colour is wherever the disc has reached (radius = easeOut(b) * R)
    back(p, x, y) {
      const { w, h } = V();
      const r = easeOut(seg(p, 0.42, 0.62)) * Math.hypot(w, h);
      return Math.hypot(x - w / 2, y - h * 0.55) < r;
    },
    rook(t, A, B) {
      // dragged into the knot with everything else, then flung on
      const p = 0.3 + t * 0.4;
      const { w, h } = V();
      const a = easeIn(seg(p, 0.3, 0.42));
      const b = easeOut(seg(p, 0.42, 0.7));
      const c = { x: w / 2, y: h * 0.55 };
      const x = A.x + (c.x - A.x) * a + (B.x - c.x) * b;
      const y = A.y + (c.y - A.y) * a + (B.y - c.y) * b;
      return { x, y, a: (A.a || 0) * (1 - a) + a * 3 + b * 4, s: 1 - a * 0.3 + b * 0.3 };
    },
  };
}

// ---------- 4. MAGNET -> CHAOS: the page cracks into tiles that flip over ----------
function flipTiles(sc) {
  sc.style.background = 'var(--gap-b)';
  const wrap = el('div', 's-flip', sc);
  const cols = env.compact ? 4 : 8;
  const rows = env.compact ? 7 : 5;
  const tiles = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const t = el('div', 's-ftile', wrap, `left:${(c / cols) * 100}%;top:${(r / rows) * 100}%;width:${100 / cols}%;height:${100 / rows}%`);
      el('i', 's-face s-front', t);
      el('i', 's-face s-back', t);
      // a wave from the bottom-left corner, up and across
      const d = (c / cols + (rows - 1 - r) / rows) / 2;
      tiles.push({ t, t0: 0.12 + d * 0.42 });
    }
  }
  const crack = crossing(0.08, () => sound.crack());
  return {
    progress(p) {
      crack(p);
      const split = seg(p, 0.04, 0.1);
      for (const x of tiles) {
        const f = easeInOut(seg(p, x.t0, x.t0 + 0.1));
        x.t.style.transform = `scale(${(1 - split * 0.02).toFixed(4)}) rotateY(${(f * 180).toFixed(1)}deg)`;
      }
    },
    // A's colour only while the tile's front face, narrowing as it turns,
    // still covers the point; around it and on its back face, B's
    back(p, x, y) {
      const { w, h } = V();
      const c = Math.min(cols - 1, Math.max(0, Math.floor((x / w) * cols)));
      const r = Math.min(rows - 1, Math.max(0, Math.floor((y / h) * rows)));
      const f = easeInOut(seg(p, tiles[r * cols + c].t0, tiles[r * cols + c].t0 + 0.1));
      if (f >= 0.5) return true;
      const half = w / cols / 2;
      return Math.abs(x - (c + 0.5) * (w / cols)) > half * Math.cos(f * Math.PI);
    },
  };
}

// ---------- 5. CHAOS -> WORLD: zoom out until the chapter is a tiny planet ----------
function tinyPlanet(sc) {
  sc.style.background = 'var(--gap-b)';
  const planet = el('div', 's-planet', sc);
  const word = el('span', 's-planet-word', planet);
  word.textContent = 'CHAOS';
  const geo = (p) => {
    const { w, h } = V();
    const R0 = Math.min(w, h) * 0.14;
    const z = easeInOut(seg(p, 0.08, 0.46));
    const R = R0 + (Math.hypot(w, h) * 0.75 - R0) * (1 - z);
    const lift = easeIn(seg(p, 0.55, 0.85)) * h * 0.7;
    return { x: w / 2, y: h * 0.52 - lift, R, R0, z };
  };
  const rings = orbits(sc, geo);
  return {
    toggle: rings.toggle,
    dispose: rings.dispose,
    progress(p) {
      rings.progress(p);
      const g = geo(p);
      planet.style.width = planet.style.height = (g.R0 * 2).toFixed(1) + 'px';
      planet.style.transform = `translate3d(${g.x.toFixed(1)}px,${g.y.toFixed(1)}px,0) translate(-50%,-50%) scale(${(g.R / g.R0).toFixed(4)}) rotate(${(-g.z * 40).toFixed(1)}deg)`;
      word.style.fontSize = (g.R0 * 0.42).toFixed(1) + 'px';
    },
    // A's colour inside the planet, B's outside
    back(p, x, y) {
      const g = geo(p);
      return Math.hypot(x - g.x, y - g.y) >= g.R;
    },
    rook(t, A, B, rook) {
      const p = 0.3 + t * 0.4;
      const g = geo(p);
      // standing on top of the planet while it is small
      const stand = { x: g.x, y: g.y - g.R - (rook.h - rook.cy) + 2, a: 0 };
      if (p < 0.44) {
        const k = easeIn(seg(p, 0.3, 0.44));
        return { x: A.x + (stand.x - A.x) * k, y: A.y + (stand.y - A.y) * k, a: A.a * (1 - k) + k * Math.PI * 2 };
      }
      if (p < 0.58) return stand;
      const k = easeIn(seg(p, 0.58, 0.7));
      return { x: stand.x + (B.x - stand.x) * k, y: stand.y + (B.y - stand.y) * k, a: k * 0.6 };
    },
  };
}

// ---------- 6. WORLD -> SATISFYING: the page peels off like a sticker ----------
function peel(sc) {
  sc.style.background = 'var(--gap-b)';
  const svg = svgEl('svg', sc, { class: 's-full' });
  const sheet = svgEl('polygon', svg, { fill: 'var(--gap-a)' });
  const flap = svgEl('polygon', svg, { class: 's-flap' });
  // keep the part of poly where f(X) >= 0 (one Sutherland-Hodgman pass)
  function clip(poly, f) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const fa = f(a);
      const fb = f(b);
      if (fa >= 0) out.push(a);
      if (fa >= 0 !== fb >= 0) {
        const t = fa / (fa - fb);
        out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return out;
  }
  const str = (poly) => poly.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
  const shape = (p) => {
    const { w, h } = V();
    const len = Math.hypot(w, h);
    const u = { x: w / len, y: h / len };
    const s = easeIn(seg(p, 0.06, 0.52)) * len * 1.02;
    // distance from the bottom-right corner, along the diagonal
    const d = (q) => (w - q.x) * u.x + (h - q.y) * u.y;
    const rect = [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }];
    const keep = clip(rect, (q) => d(q) - s);
    const gone = clip(rect, (q) => s - d(q));
    // the peeled part folds back over the sheet: mirror it across the fold
    const mirror = gone.map((q) => {
      const k = 2 * (s - d(q));
      return { x: q.x + k * u.x, y: q.y + k * u.y };
    });
    return { w, h, s, d, keep, mirror };
  };
  // even-odd point in polygon
  const inside = (poly, x, y) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i];
      const b = poly[j];
      if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
    }
    return hit;
  };
  return {
    progress(p) {
      const { w, h, keep, mirror } = shape(p);
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      sheet.setAttribute('points', str(keep));
      flap.setAttribute('points', str(mirror));
    },
    // A's colour on the sheet and on its folded flap, B's where it has come away
    back(p, x, y) {
      const { s, d, mirror } = shape(p);
      if (d({ x, y }) >= s) return false;
      return mirror.length < 3 || !inside(mirror, x, y);
    },
  };
}

// ---------- 7. SATISFYING -> BAD WEBSITE: slime wipe, then a loader that won't finish ----------
function slimeAndLoader(sc) {
  const svg = svgEl('svg', sc, { class: 's-full' });
  const goo = svgEl('path', svg, { fill: 'var(--gap-b)' });
  const nDrips = env.compact ? 6 : 10;
  const drips = Array.from({ length: nDrips }, (_, i) => ({
    x: (i + rand(0.2, 0.8)) / nDrips,
    w: rand(0.03, 0.07),
    len: rand(0.25, 0.6),
    delay: rand(0, 0.06),
  }));
  const box = el('div', 's-loader', sc);
  const label = el('p', 's-loader-label', box);
  const bar = el('div', 's-loader-bar', box);
  const fill = el('i', '', bar);
  const note = el('p', 's-loader-note', box);
  const done = crossing(0.76, () => sound.chime());
  return {
    progress(p) {
      const { w, h } = V();
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      // the slime front comes down; drips run ahead of it
      const base = easeIn(seg(p, 0.02, 0.44)) * h * 1.15;
      let d = `M0,0 H${w} `;
      const N = 64;
      for (let i = N; i >= 0; i--) {
        const x = (i / N) * w;
        let y = base;
        for (const k of drips) {
          const reach = easeOut(seg(p, 0.02 + k.delay, 0.36)) * k.len * h;
          const dx = (x / w - k.x) / k.w;
          if (dx > -1 && dx < 1) y += reach * Math.sqrt(1 - dx * dx);
        }
        d += `L${x.toFixed(1)},${y.toFixed(1)} `;
      }
      goo.setAttribute('d', d + 'Z');
      // the loader: fast to 99%, then stuck, then done only if you keep scrolling
      const show = seg(p, 0.4, 0.46);
      box.style.opacity = show.toFixed(3);
      const pct = p < 0.76 ? Math.round(seg(p, 0.44, 0.6) * 99) : 100;
      fill.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
      label.textContent = pct < 100 ? `loading ${pct}%` : 'loaded.';
      note.textContent = pct >= 99 && pct < 100 ? 'nearly. keep scrolling.' : pct === 100 ? 'fine.' : '';
      done(p);
    },
    // B's colour is above the slime front, drips included
    back(p, x, y) {
      const { w, h } = V();
      let front = easeIn(seg(p, 0.02, 0.44)) * h * 1.15;
      for (const k of drips) {
        const dx = (x / w - k.x) / k.w;
        if (dx > -1 && dx < 1) front += easeOut(seg(p, 0.02 + k.delay, 0.36)) * k.len * h * Math.sqrt(1 - dx * dx);
      }
      return y < front;
    },
  };
}

// ---------- 8. BAD WEBSITE -> DON'T PRESS: every popup slams shut ----------
function popupsSlam(sc) {
  const lines = [
    ['Subscribe', 'Get emails you will not read.'],
    ['50% off', 'Today only. Also tomorrow.'],
    ['Allow notifications?', 'We have so much to tell you.'],
    ['We use cookies', 'Accept, or accept.'],
    ['Chat with us', 'A bot is typing.'],
    ['Rate this page', 'Before you have seen it.'],
    ['Leaving already?', 'Here is one more popup.'],
  ].slice(0, env.compact ? 5 : 7);
  const cards = lines.map(([t, c], i) => {
    const e = el('div', 's-pop', sc);
    const bar = el('p', 's-pop-bar', e);
    bar.textContent = t;
    el('span', 's-pop-x', bar).textContent = 'x';
    el('p', 's-pop-copy', e).textContent = c;
    // stacked across the lower screen, where the scene shows first
    const x = env.compact ? rand(4, 22) : rand(6, 58);
    const y = 38 + (i / lines.length) * 44 + rand(-4, 4);
    e.style.left = x + '%';
    e.style.top = y + '%';
    return { e, t0: 0.16 + i * (0.3 / lines.length), r: rand(-4, 4), slammed: false };
  });
  const dark = el('div', 's-dark', sc);
  const ticks = cards.map((c) => crossing(c.t0, () => sound.click()));
  return {
    progress(p) {
      let jolt = 0;
      cards.forEach((c, i) => {
        ticks[i](p);
        const k = seg(p, c.t0, c.t0 + 0.025);
        const since = p - c.t0;
        if (since > 0 && since < 0.04) jolt = Math.max(jolt, (0.04 - since) * 120);
        c.e.style.transform = `rotate(${c.r}deg) translateY(${(-k * 30).toFixed(1)}%) scaleY(${(1 - k).toFixed(3)})`;
        c.e.style.opacity = k >= 1 ? '0' : '1';
      });
      sc.style.transform = jolt ? `translateY(${jolt.toFixed(1)}px)` : '';
      // the last one shuts and the lights go off
      dark.style.opacity = seg(p, 0.48, 0.54).toFixed(3);
    },
    // A's colour until the lights go off, halfway through the fade
    back(p) {
      return p >= 0.51;
    },
  };
}

// ---------- YOURS -> MAGNET: a field of needles, all looking at you ----------
function needleField(sc) {
  sc.style.background = 'var(--gap-a)';
  const n = needles(sc);
  return {
    ...n,
    back(p, x, y) {
      const { w, h } = V();
      return Math.hypot(x - w / 2, y - h * 0.55) < easeOut(seg(p, 0.42, 0.62)) * Math.hypot(w, h);
    },
  };
}

// ---------- THE BOARD -> DON'T PRESS: cords to brush through, and the lights go ----------
function lightsOut(sc) {
  sc.style.background = 'var(--gap-a)';
  return { ...curtain(sc), back: (p) => p >= 0.42 };
}

// ---------- floating objects from the next chapter ----------
// Parallax depths, a slight tilt with the mouse or the phone. On phone: fewer,
// smaller, and only at the sides, so nothing covers text.
// One of each object. Props belong to their chapter: these are only a preview,
// shown while the gap fills most of the screen and gone before either
// chapter is in view, so nothing appears to fall out of one chapter into another.
const FLOAT = {
  gravity: ['bowling-ball', 'feather', 'apple'],
  rubber: ['rubber-duck', 'balloon', 'elastic-band'],
  // three paperclips on purpose: a magnet needs something to pull
  magnet: ['horseshoe-magnet', 'paperclip', 'paperclip', 'paperclip'],
  chaos: ['paint-tube', 'rubber-stamp', 'broken-mug'],
  world: ['planet', 'moon', 'paper-plane'],
  satisfying: ['slime-jar', 'bubble-wrap-roll', 'sand-timer'],
  bad: ['cookie', 'popup-stack', 'loading-wheel'],
  // balloons on the way to the balloons
  yours: ['balloon', 'balloon', 'balloon'],
  board: [],
  press: ['red-button'],
};
// visible window (gap progress): the gap covers 80% of the screen or more
const F_IN = [0.3, 0.4];
const F_OUT = [0.6, 0.7];

function floaters(sc, to) {
  const all = FLOAT[to] || CHAPTER_PROPS[to] || [];
  // DON'T PRESS is one button alone: the gap shows just the one
  const n = all.length < 2 ? all.length : env.compact ? Math.min(3, all.length) : all.length;
  const items = [];
  for (let i = 0; i < n && all.length; i++) {
    const name = all[i];
    const depth = n === 1 ? 1.3 : rand(0.45, 1.15);
    const { w: iw, h: ih } = shapeOf(name);
    const side = i % 2 ? 1 : -1;
    const x = n === 1 ? 0.5 : env.compact ? (side < 0 ? rand(0.06, 0.2) : rand(0.8, 0.94)) : rand(0.06, 0.94);
    const e = el('div', 's-float', sc);
    e.style.zIndex = Math.round(depth * 10);
    // spread down the screen so no two stack on top of each other
    const y = n === 1 ? 0.5 : 0.3 + ((i + rand(0.15, 0.85)) / n) * 0.4;
    items.push({ e, name, depth, iw, ih, x, y, rot: rand(-0.5, 0.5), spin: rand(-1, 1), img: null });
  }
  function size(it) {
    const { w, h } = V();
    const s = Math.min(w, h) * (env.compact ? 0.15 : 0.13) * (0.6 + it.depth * 0.6);
    const k = s / Math.max(it.iw, it.ih);
    return { w: it.iw * k, h: it.ih * k };
  }
  let lastP = 0;
  function apply(p) {
    lastP = p;
    // pictures load only once this gap is on screen
    if (p <= F_IN[0] || p >= F_OUT[1]) {
      for (const it of items) it.e.style.opacity = '0';
      return;
    }
    const { w, h } = V();
    const lean = motion.enabled && env.touch ? motion.tiltX : input.present ? input.x / w - 0.5 : 0;
    const show = seg(p, F_IN[0], F_IN[1]) * (1 - seg(p, F_OUT[0], F_OUT[1]));
    for (const it of items) {
      if (!it.img) {
        const s = size(it);
        it.img = makeImage(it.name, s.w, s.h);
        it.e.appendChild(it.img);
      }
      // nearer things slide faster, and drift up with the scroll
      const y = it.y * h - (p - 0.5) * it.depth * h * 0.9;
      const x = it.x * w + lean * 30 * it.depth;
      const r = it.rot + it.spin * p * 1.2 + lean * 0.2 * it.depth;
      it.e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${r.toFixed(3)}rad) scale(${(0.85 + show * 0.15).toFixed(3)})`;
      it.e.style.opacity = show.toFixed(3);
    }
  }
  return {
    progress: apply,
    tilt() {
      apply(lastP);
    },
    resize() {
      for (const it of items) {
        it.img?.remove();
        it.img = null;
      }
    },
  };
}

const SCENES = {
  arrival: floorGivesWay,
  gravity: rubberStretch,
  rubber: pullToCentre,
  yours: needleField,
  magnet: flipTiles,
  chaos: tinyPlanet,
  world: peel,
  satisfying: slimeAndLoader,
  bad: popupsSlam,
  board: lightsOut,
};

export function initScenes() {
  const live = [];
  function build() {
    for (const g of gaps) {
      const make = SCENES[g.from];
      if (!make) continue;
      // clear an earlier build (resize), keep the plain fade
      for (const n of [...g.scene.children]) if (n !== g.fade) n.remove();
      g.scene.style.cssText = '';
      const stage = el('div', 's-stage', g.scene);
      let scene;
      let fl;
      try {
        scene = make(stage, g);
        fl = floaters(g.scene, g.to);
      } catch (err) {
        if (import.meta.env.DEV) console.error(err);
        stage.remove();
        continue;
      }
      const impl = {
        progress(p) {
          scene.progress(p);
          fl.progress(p);
        },
        toggle: scene.toggle,
        dispose: scene.dispose,
        rook: scene.rook,
        back: scene.back,
        tilt: fl.tilt,
      };
      setScene(g.from, impl);
      live.push({ g, impl });
    }
  }
  build();
  // the mouse or the phone's tilt leans the floating objects of the gap on screen
  on('move', () => {
    for (const { g, impl } of live) if (g.on) impl.tilt();
  });
  onEnvChange((reason) => {
    if (reason !== 'resize') return;
    for (const { impl } of live) impl.dispose?.();
    live.length = 0;
    build();
  });
}

// Scroll story: a one-screen gap between chapters where scrolling does
// something. The gap holds a fixed, full-screen scene clipped to the gap's
// box (clip-path on the gap), so chapter A slides up off it and chapter B
// slides up over it. progress runs 0 (gap's top at the screen's bottom) to
// 1 (gap's bottom at the screen's top); 0.5 is the gap filling the screen.
//
// The scenes themselves (scenes.js) are a lazy chunk. Until one loads, or
// under reduced motion, a gap is a plain crossfade from A's colour to B's.

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { env, onEnvChange } from '../core/env.js';
import { wake } from '../core/loop.js';
import { manager } from '../core/chapters.js';

gsap.registerPlugin(ScrollTrigger);

// the rook rides the gap between these two progress marks: it leaves a
// chapter once that chapter has mostly scrolled away, not at the first nudge
export const PA = 0.3;
export const PB = 0.7;

export const gaps = [];
const listeners = new Set();
export function onGapProgress(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Called before the chapter manager, so deep links land with gaps in place.
export function initGaps() {
  const secs = [...document.querySelectorAll('main > .chapter')];
  for (let i = 0; i < secs.length - 1; i++) {
    const a = secs[i];
    const b = secs[i + 1];
    if (b.id === 'end') continue; // DON'T PRESS hands over to the ending through the glass
    const el = document.createElement('div');
    el.className = 'gap';
    el.dataset.from = a.id;
    el.dataset.to = b.id;
    el.setAttribute('aria-hidden', 'true');
    const scene = document.createElement('div');
    scene.className = 'gap-scene';
    scene.dataset.from = a.id;
    scene.dataset.to = b.id;
    // the plain version: A's colour fades to B's
    const fade = document.createElement('div');
    fade.className = 'gap-fade';
    scene.append(fade);
    el.appendChild(scene);
    // a chapter's tray (v3 toys) belongs to it: the gap comes after the tray
    let prev = a;
    while (prev.nextElementSibling?.classList.contains('tray')) prev = prev.nextElementSibling;
    prev.after(el);
    gaps.push({ el, scene, fade, from: a.id, to: b.id, a, b, prev, p: 0, on: false, impl: null });
  }
}

// ---------- HUD labels over a gap ----------
// The fixed labels follow the active chapter's theme, but a gap's backdrop is
// often the colour of A's text, so the labels vanish into it. While a gap is
// on screen, each label takes the theme of whatever is behind its own spot:
// A above the gap's box, B below it, and inside the box the scene's backdrop
// (impl.back(p, x, y) says where it is B's colour; without it, B throughout;
// the plain fade turns at its midpoint).
const HUD = '.ui-counter, .ui-mute, .ui-chaos, .ui-chapter, .ui-skip';
let hud = null;

function measureHud() {
  hud = [...document.querySelectorAll(HUD)].map((el) => {
    const r = el.getBoundingClientRect();
    return { el, x: r.left + r.width / 2, y: r.top + r.height / 2, over: '' };
  });
}

function backIsB(g, x, y) {
  if (g.impl && !env.reduced) return g.impl.back ? g.impl.back(g.p, x, y) : true;
  return g.p >= 0.5;
}

function paintHud(g) {
  if (!hud) measureHud();
  const r = g.el.getBoundingClientRect();
  for (const h of hud) {
    let id;
    if (h.y < r.top) id = g.from;
    else if (h.y > r.bottom) id = g.to;
    else id = backIsB(g, h.x, h.y) ? g.to : g.from;
    if (id !== h.over) {
      h.over = id;
      h.el.dataset.over = id;
    }
  }
}

// for a scene that moves between scroll events (a spring)
export function hudNow() {
  const g = gaps.find((x) => x.on);
  if (g) paintHud(g);
}

function clearHud() {
  if (!hud || gaps.some((g) => g.on)) return;
  for (const h of hud) {
    h.over = '';
    delete h.el.dataset.over;
  }
}

function setProgress(g, p) {
  g.p = p;
  // B's colour wipe (23) is now played by the gap itself
  if (p > 0.5) manager.markWiped(g.b);
  if (g.impl && !env.reduced) g.impl.progress(p);
  else g.fade.style.opacity = Math.min(1, Math.max(0, (p - 0.3) / 0.4)).toFixed(3);
  if (g.on) paintHud(g);
  for (const fn of listeners) fn(g);
  wake();
}

export function startGaps() {
  for (const g of gaps) {
    g.st = ScrollTrigger.create({
      trigger: g.el,
      start: 'top bottom',
      end: 'bottom top',
      onToggle: (self) => {
        g.on = self.isActive;
        g.el.classList.toggle('is-on', g.on);
        g.impl?.toggle?.(g.on);
        if (g.on) {
          measureHud(); // the chaos toggle may have appeared since
          paintHud(g);
        } else clearHud();
        wake();
      },
      onUpdate: (self) => setProgress(g, self.progress),
    });
  }
  onEnvChange((reason) => {
    if (reason === 'resize') hud = null;
  });
  // Chapters and trays grow after load (lazy toys, a form that adds rows), and
  // ScrollTrigger only re-measures on a window resize: without this, every
  // gap below the growth turns on and off at the old scroll positions.
  let t = 0;
  new ResizeObserver(() => {
    clearTimeout(t);
    t = setTimeout(() => ScrollTrigger.refresh(), 200);
  }).observe(document.querySelector('main'));
  if (import.meta.env.DEV) window.__gaps = gaps; // QA handle, dev server only
}

// Plug a scene in: impl = { progress(p), toggle?(on), rook?(t, A, B), back?(p, x, y) }
export function setScene(from, impl) {
  const g = gaps.find((x) => x.from === from);
  if (!g) return;
  g.impl = impl;
  g.el.classList.add('has-scene');
  impl.progress(g.p);
}

// The gap the rook is riding right now, if any.
export function gapNow() {
  for (const g of gaps) if (g.on && g.p > PA && g.p < PB) return g;
  return null;
}

// Page scroll at which gap g sits at progress p.
export function scrollAt(g, p) {
  const top = g.el.getBoundingClientRect().top + scrollY;
  return top - innerHeight + p * (g.el.offsetHeight + innerHeight);
}

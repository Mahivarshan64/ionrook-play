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
import { env } from '../core/env.js';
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

function setProgress(g, p) {
  g.p = p;
  // B's colour wipe (23) is now played by the gap itself
  if (p > 0.5) manager.markWiped(g.b);
  if (g.impl && !env.reduced) g.impl.progress(p);
  else g.fade.style.opacity = Math.min(1, Math.max(0, (p - 0.3) / 0.4)).toFixed(3);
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
        wake();
      },
      onUpdate: (self) => setProgress(g, self.progress),
    });
  }
}

// Plug a scene in: impl = { progress(p), toggle?(on), rook?(t, A, B) }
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

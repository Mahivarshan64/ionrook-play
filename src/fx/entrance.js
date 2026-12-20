// Chapter entrances: the first time a chapter becomes active, its headline
// arrives the way that chapter behaves. GRAVITY drops in, RUBBER stretches,
// MAGNET flies in from the cursor's side, CHAOS scrambles, WORLD swings,
// SATISFYING pops like bubbles, BAD WEBSITE loads behind a fake progress bar,
// DON'T PRESS fades in slowly, in silence.
//
// Animations use the individual translate / scale / rotate properties, which
// compose with the transform the physics writes, and offset-based measuring
// ignores them. The first touch inside the chapter finishes the entrance at
// once, so nothing is ever mid-flight under a finger.

import { onActiveChange, onChapterReady } from '../core/chapters.js';
import { env } from '../core/env.js';
import { input } from '../core/input.js';
import { sound } from '../core/sound.js';

const played = new Set();
const ready = new Map(); // id -> section, once its instance exists
const running = new Map(); // id -> Animation[]
let pending = null;

const letters = (section) => [...section.querySelectorAll('.headline .ltr')];

function anim(list, el, frames, opts) {
  if (!el.animate) return;
  const a = el.animate(frames, { fill: 'backwards', ...opts });
  list.push(a);
  return a;
}

const STYLES = {
  gravity(section, list) {
    letters(section).forEach((l, i) => {
      const delay = i * 70;
      anim(list, l, [
        { translate: '0 -75vh', scale: '0.9 1.15', easing: 'cubic-bezier(0.55, 0, 1, 0.45)' },
        { translate: '0 0', scale: '1.14 0.86', offset: 0.62, easing: 'cubic-bezier(0, 0.55, 0.45, 1)' },
        { translate: '0 -0.08em', scale: '0.97 1.03', offset: 0.8 },
        { translate: '0 0', scale: '1 1' },
      ], { duration: 820, delay });
      setTimeout(() => sound.thud(120, 0.35), delay + 820 * 0.62);
    });
  },
  rubber(section, list) {
    const h = section.querySelector('.headline');
    if (!h) return;
    h.style.transformOrigin = '50% 100%';
    anim(list, h, [
      { scale: '0.55 2.3', easing: 'cubic-bezier(0.5, 0, 0.75, 0)' },
      { scale: '1.22 0.78', offset: 0.34, easing: 'ease-in-out' },
      { scale: '0.9 1.12', offset: 0.56, easing: 'ease-in-out' },
      { scale: '1.04 0.97', offset: 0.78, easing: 'ease-in-out' },
      { scale: '1 1' },
    ], { duration: 1050 });
    setTimeout(() => sound.boing(160, 0.5), 300);
  },
  magnet(section, list) {
    const ls = letters(section);
    const fromLeft = input.x < innerWidth / 2;
    const dir = fromLeft ? -1 : 1;
    const order = fromLeft ? ls : [...ls].reverse();
    order.forEach((l, i) => {
      anim(list, l, [
        { translate: `${dir * 70}vw ${(i % 2 ? 1 : -1) * 6}vh`, rotate: `${dir * -18}deg`, easing: 'cubic-bezier(0.3, 0.6, 0.4, 1)' },
        { translate: `${-dir * 0.12}em 0`, rotate: `${dir * 3}deg`, offset: 0.72, easing: 'ease-in-out' },
        { translate: '0 0', rotate: '0deg' },
      ], { duration: 900, delay: i * 70 });
    });
    setTimeout(() => sound.whoosh(0.45, !fromLeft), 0);
  },
  chaos(section, list) {
    // scramble: each letter cycles through junk glyphs, then lands on itself
    const JUNK = 'ACHOSXZ#%&?!@*';
    letters(section).forEach((l, i) => {
      const real = l.textContent;
      let n = 0;
      const stop = 7 + i * 2;
      const t = setInterval(() => {
        if (++n >= stop || l.classList.contains('is-loose')) {
          clearInterval(t);
          l.textContent = real;
          return;
        }
        l.textContent = JUNK[(Math.random() * JUNK.length) | 0];
      }, 55);
      list.push({ finish: () => (clearInterval(t), (l.textContent = real)), cancel() {} });
    });
    sound.tick(20);
  },
  world(section, list) {
    const h = section.querySelector('.headline');
    if (!h) return;
    h.style.transformOrigin = '50% -60%';
    anim(list, h, [
      { rotate: '-16deg' },
      { rotate: '9deg', offset: 0.3 },
      { rotate: '-4.5deg', offset: 0.55 },
      { rotate: '2deg', offset: 0.78 },
      { rotate: '0deg' },
    ].map((k, i, a) => (i < a.length - 1 ? { ...k, easing: 'ease-in-out' } : k)), { duration: 1600 });
  },
  satisfying(section, list) {
    letters(section).forEach((l, i) => {
      const delay = 60 + i * 45;
      anim(list, l, [
        { scale: '0', easing: 'cubic-bezier(0.3, 0.7, 0.5, 1)' },
        { scale: '1.22', offset: 0.55, easing: 'ease-in-out' },
        { scale: '0.94', offset: 0.78, easing: 'ease-in-out' },
        { scale: '1' },
      ], { duration: 460, delay });
      setTimeout(() => sound.pop(70 + i * 6), delay + 230);
    });
  },
  bad(section, list) {
    // a fake progress bar that stalls at 99, then the page pops in all at once
    const head = section.querySelector('.toys-head');
    if (!head) return;
    const bar = document.createElement('div');
    bar.className = 'fake-load';
    bar.setAttribute('aria-hidden', 'true');
    bar.innerHTML = '<span class="fake-load-bar"></span><span class="fake-load-pct">loading 0%</span>';
    head.prepend(bar);
    head.classList.add('is-loading');
    const pct = bar.querySelector('.fake-load-pct');
    const fill = bar.querySelector('.fake-load-bar');
    const steps = [[0, 0], [180, 12], [420, 37], [520, 38], [760, 81], [900, 99], [1500, 99], [1620, 100]];
    const timers = steps.map(([t, v]) =>
      setTimeout(() => {
        pct.textContent = `loading ${v}%`;
        fill.style.transform = `scaleX(${v / 100})`;
      }, t)
    );
    const done = () => {
      timers.forEach(clearTimeout);
      head.classList.remove('is-loading');
      bar.remove();
    };
    const end = setTimeout(() => {
      done();
      sound.click();
    }, 1750);
    list.push({ finish: () => (clearTimeout(end), done()), cancel() {} });
  },
  press(section, list) {
    const parts = section.querySelectorAll('.press-hint, .big-red');
    parts.forEach((el) => anim(list, el, [{ opacity: 0 }, { opacity: 1 }], { duration: 2200, easing: 'ease-in' }));
  },
};

function play(id) {
  if (played.has(id) || !STYLES[id]) return;
  const section = ready.get(id);
  if (!section) {
    pending = id;
    return;
  }
  played.add(id);
  if (env.reduced) return;
  const list = [];
  STYLES[id](section, list);
  running.set(id, list);
  // the first touch inside the chapter ends it at once
  const stop = () => {
    for (const a of list) a.finish?.();
    running.delete(id);
  };
  section.addEventListener('pointerdown', stop, { once: true, capture: true });
  // a letter knocked loose mid-flight (GRAVITY drops on hover) lands on its
  // physics at once, not on the animation's offset
  const t0 = performance.now();
  const watch = () => {
    if (!running.has(id) || performance.now() - t0 > 2500) return;
    for (const a of list) {
      const el = a.effect?.target;
      if (el?.classList?.contains('is-loose') && a.playState === 'running') a.finish();
    }
    requestAnimationFrame(watch);
  };
  requestAnimationFrame(watch);
}

export function initEntrances() {
  onChapterReady((id, section) => {
    ready.set(id, section);
    if (pending === id) {
      pending = null;
      play(id);
    }
  });
  onActiveChange((id) => {
    // leaving a chapter mid-entrance: finish it, never leave it half-built
    for (const [rid, list] of running) {
      if (rid === id) continue;
      for (const a of list) a.finish?.();
      running.delete(rid);
    }
    play(id);
  });
}

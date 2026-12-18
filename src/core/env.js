// Environment flags: reel mode, reduced motion, touch, breakpoint, caps.

const params = new URLSearchParams(location.search);
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const touchQuery = matchMedia('(hover: none), (pointer: coarse)');

export const env = {
  reel: params.get('reel') === '1',
  startChapter: (params.get('ch') || '').toLowerCase() || null,
  reduced: reducedQuery.matches,
  touch: touchQuery.matches,
  dpr: Math.min(window.devicePixelRatio || 1, 2),
  width: innerWidth,
  height: innerHeight,

  get breakpoint() {
    const w = this.width;
    if (w < 640) return 'phone';
    if (w < 1024) return 'tablet';
    if (w < 1440) return 'laptop';
    return 'large';
  },
  get compact() {
    return this.width < 1024;
  },
  // physics body caps from the brief
  get bodyCap() {
    return this.width < 640 ? 60 : 140;
  },
};

const listeners = new Set();
export function onEnvChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit(reason) {
  for (const fn of listeners) fn(reason);
}

function syncClasses() {
  const root = document.documentElement;
  root.classList.toggle('is-reel', env.reel);
  root.classList.toggle('is-reduced', env.reduced);
  root.classList.toggle('is-touch', env.touch);
  root.dataset.bp = env.breakpoint;
}

reducedQuery.addEventListener('change', (e) => {
  env.reduced = e.matches;
  syncClasses();
  emit('reduced');
});
touchQuery.addEventListener('change', (e) => {
  env.touch = e.matches;
  syncClasses();
  emit('touch');
});

// A real touch on a hybrid laptop flips us into touch mode until the mouse moves.
window.addEventListener(
  'pointerdown',
  (e) => {
    const isTouch = e.pointerType === 'touch';
    if (isTouch !== env.touch && e.pointerType !== 'pen') {
      env.touch = isTouch;
      syncClasses();
      emit('touch');
    }
  },
  { capture: true, passive: true }
);

let resizeTimer = 0;
let lastW = innerWidth;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    // Mobile browsers fire resize when the URL bar slides; ignore pure height
    // nudges under 15% so physics floors don't jump mid-play.
    const dw = Math.abs(innerWidth - lastW);
    const dh = Math.abs(innerHeight - env.height) / env.height;
    env.dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (dw < 1 && dh < 0.15) {
      env.height = innerHeight;
      emit('viewport');
      return;
    }
    lastW = innerWidth;
    env.width = innerWidth;
    env.height = innerHeight;
    syncClasses();
    emit('resize');
  }, 140);
});

syncClasses();

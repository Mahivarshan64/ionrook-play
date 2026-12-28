// Chapter manager.
// - lazy: a chapter's fonts + module load when it is within ~1 screen
// - active: only the most-visible chapter runs; the rest are paused
// - wipe (23): the first time a chapter arrives, its colour sweeps in
// - deep links: ?ch=gravity etc. jumps straight there

import gsap from 'gsap';
import { env, onEnvChange } from './env.js';
import { addTick, wake } from './loop.js';
import { loadFonts } from './fonts.js';
import { ui } from './ui.js';
import { theme } from '../fx/canvas.js';
import { setTrailWord } from '../fx/trail.js';
import { showHints, primeHints } from './hints.js';
import { find } from './finds.js';
import { path } from './path.js';

export const CHAPTERS = [
  { id: 'arrival', name: 'arrival', fonts: ['anybody', 'hand'], font: '"Anybody"', load: () => import('../chapters/arrival.js') },
  { id: 'gravity', name: 'gravity', fonts: ['anybody'], font: '"Anybody"', load: () => import('../chapters/gravity.js') },
  { id: 'rubber', name: 'rubber', fonts: ['hand'], font: '"Shantell Sans"', load: () => import('../chapters/rubber.js') },
  { id: 'yours', name: 'yours', fonts: ['anybody', 'hand'], font: '"Anybody"', load: () => import('../chapters/yours.js') },
  { id: 'magnet', name: 'magnet', fonts: ['magnet'], font: '"Bricolage Grotesque"', load: () => import('../chapters/magnet.js') },
  { id: 'chaos', name: 'chaos', fonts: ['chaos'], font: '"Climate Crisis"', load: () => import('../chapters/chaos.js') },
  { id: 'world', name: 'world', fonts: ['world'], font: '"Fraunces"', load: () => import('../chapters/world.js') },
  { id: 'satisfying', name: 'satisfying', fonts: ['anybody', 'hand'], font: '"Anybody"', load: () => import('../chapters/satisfying.js') },
  { id: 'bad', name: 'bad website', fonts: ['magnet', 'serif', 'hand'], font: '"Bricolage Grotesque"', load: () => import('../chapters/bad.js') },
  { id: 'board', name: 'the board', fonts: ['anybody', 'hand'], font: '"Anybody"', load: () => import('../chapters/board.js') },
  { id: 'press', name: "don't press", fonts: ['serif', 'anybody'], font: '"Instrument Serif"', load: () => import('../chapters/press.js') },
  { id: 'end', name: 'behind the glass', fonts: ['serif', 'anybody'], font: '"Instrument Serif"', load: () => import('../chapters/ending.js') },
];

const state = new Map(); // id -> { def, section, instance, loading, ratio }
let active = null;
let wipedSeen = 0; // chapters whose wipe actually played this visit
const readyFns = new Set(); // (id, section, instance) once a chapter's module is built
const activeFns = new Set(); // (id) when the active chapter changes
const resetFns = new Set(); // after "Play again" resets the chapters
export function onResetAll(fn) {
  resetFns.add(fn);
}

// The object layer hangs off these, so chapters never import it.
export function onChapterReady(fn) {
  readyFns.add(fn);
  for (const [id, s] of state) if (s.instance) fn(id, s.section, s.instance);
}
export function onActiveChange(fn) {
  activeFns.add(fn);
  if (active) fn(active);
}

function word(section) {
  return section.querySelector('.headline')?.getAttribute('aria-label') || section.dataset.word || '';
}

async function ensure(id) {
  const s = state.get(id);
  if (!s || s.instance || s.loading) return s?.loading;
  s.loading = (async () => {
    await loadFonts(s.def.fonts);
    const mod = await s.def.load();
    s.instance = mod.default(s.section, manager);
    if (active === id) s.instance.activate?.();
    for (const fn of readyFns) fn(id, s.section, s.instance);
    wireKeyboard(s);
    wake();
  })();
  return s.loading;
}

// Keyboard play: Tab to a chapter's word, Enter or Space breaks it the way
// that chapter breaks things.
function wireKeyboard(s) {
  const h = s.section.querySelector('.headline');
  if (!h || !s.instance.keyboard) return;
  h.tabIndex = 0;
  h.setAttribute('aria-describedby', 'kbd-help');
  h.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    s.instance.keyboard();
    wake();
  });
}

function setActive(id) {
  if (id === active) return;
  const prev = active && state.get(active);
  prev?.section.classList.remove('is-active');
  prev?.instance?.deactivate?.();
  active = id;
  const s = state.get(id);
  s.section.classList.add('is-active');
  document.documentElement.dataset.active = id;
  theme.refresh();
  const idx = CHAPTERS.findIndex((c) => c.id === id);
  ui.setChapter(idx + 1, CHAPTERS.length, s.def.name, CHAPTERS[idx + 1]?.name);
  path.set(idx);
  setTrailWord(word(s.section), s.def.font + ', sans-serif');
  showHints(id, s.section);
  if (s.instance) s.instance.activate?.();
  else ensure(id);
  for (const fn of activeFns) fn(id);
  wake();
}

function wipe(section, instant = false) {
  if (section.classList.contains('is-wiped')) return;
  section.classList.add('is-wiped');
  if (!instant && ++wipedSeen >= 4) find('wipe');
  const layer = section.querySelector('.wipe');
  if (!layer) return;
  if (instant || env.reduced) {
    gsap.set(layer, { scaleY: 0 });
    return;
  }
  gsap.fromTo(layer, { scaleY: 1 }, { scaleY: 0, duration: 0.75, ease: 'power3.inOut' });
}

export const manager = {
  get active() {
    return active;
  },
  instance(id) {
    return state.get(id)?.instance;
  },
  section(id) {
    return state.get(id)?.section;
  },
  goTo(id, { instant = false } = {}) {
    const s = state.get(id);
    if (!s) return;
    const i = CHAPTERS.findIndex((c) => c.id === id);
    CHAPTERS.slice(0, i + 1).forEach((c) => wipe(state.get(c.id).section, true));
    ensure(id);
    s.section.scrollIntoView({ behavior: instant || env.reduced ? 'auto' : 'smooth', block: 'start' });
  },
  wipe,
  // A scroll-story gap played the colour change already: no sweep, but it
  // still counts toward "still scrolling" (23).
  markWiped(section) {
    if (section.classList.contains('is-wiped')) return;
    section.classList.add('is-wiped');
    if (++wipedSeen >= 4) find('wipe');
    const layer = section.querySelector('.wipe');
    if (layer) gsap.set(layer, { scaleY: 0 });
  },
  // "Play again": re-arm wipes, reset chapters, back to the top
  resetAll() {
    for (const s of state.values()) {
      s.instance?.reset?.();
      if (s.def.id !== 'arrival') {
        s.section.classList.remove('is-wiped');
        const layer = s.section.querySelector('.wipe');
        if (layer) gsap.set(layer, { scaleY: 1 });
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    for (const fn of resetFns) fn();
  },
};

// Toys above the target grow as they load and push it down the page: land
// again a few times, until the visitor does anything at all.
function settle(land) {
  let mine = true;
  for (const ev of ['pointerdown', 'wheel', 'touchstart', 'keydown']) addEventListener(ev, () => (mine = false), { once: true, passive: true });
  const go = () => mine && land();
  setTimeout(go, 400);
  const ro = new ResizeObserver(go);
  ro.observe(document.querySelector('main'));
  setTimeout(() => ro.disconnect(), 9000);
}

export function initChapters() {
  primeHints();
  for (const def of CHAPTERS) {
    const section = document.getElementById(def.id);
    if (section) state.set(def.id, { def, section, instance: null, loading: null, ratio: 0 });
  }

  // 1) preload when near
  const near = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && ensure(e.target.id)),
    { rootMargin: '120% 0px 120% 0px' }
  );
  // 2) pick the active chapter by visible area
  const vis = new IntersectionObserver(
    (entries) => {
      for (const e of entries) state.get(e.target.id).ratio = e.intersectionRect.height;
      let best = null;
      let bestH = 0;
      for (const [id, s] of state) {
        if (s.ratio > bestH) {
          bestH = s.ratio;
          best = id;
        }
      }
      if (best) setActive(best);
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] }
  );
  // 3) wipe once the chapter's top passes 70% of the screen
  const wiper = new IntersectionObserver(
    (entries) => entries.forEach((e) => e.isIntersecting && wipe(e.target)),
    { rootMargin: '0px 0px -30% 0px' }
  );

  path.init(CHAPTERS, (id) => manager.goTo(id));

  for (const s of state.values()) {
    near.observe(s.section);
    vis.observe(s.section);
    wiper.observe(s.section);
  }

  addTick((dt, now) => {
    const s = active && state.get(active);
    if (!s?.instance?.update) return false;
    return s.instance.update(dt, now) !== false;
  });

  onEnvChange((reason) => {
    for (const s of state.values()) s.instance?.resize?.(reason);
    wake();
  });

  // deep link
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const map = { chess: 'board', bowling: 'board', name: 'yours', balloons: 'yours', end: 'end', ending: 'end', press: 'press', button: 'press', bad: 'bad', 'bad-website': 'bad' };
  // a link that carries a name (?word=MAHI) opens on the balloons
  const start = env.startChapter ? map[env.startChapter] || env.startChapter : new URLSearchParams(location.search).get('word') ? 'yours' : null;
  // a single toy: ?ch=sand, ?ch=cookie ... lands on that station, centred
  const TOYS = { robot: 'captcha', sound: 'volume',  close: 'closex', x: 'closex', bubble: 'bubbles', bubblewrap: 'bubbles', popup: 'popups', cookies: 'cookie', loading: 'loader', heavy: 'rope', slingshot: 'sling', stressball: 'stress', playdough: 'dough', 'pop-it': 'popit', rate: 'stars' };
  const toy = start && !state.has(start) && /^[a-z-]+$/.test(start) && document.querySelector(`[data-toy="${TOYS[start] || start}"]`);
  if (toy) {
    const id = toy.closest('.chapter, .tray').dataset.chapter;
    // filming one toy: its neighbours step out of the shot
    if (env.reel) {
      toy.classList.add('is-solo');
      document.documentElement.classList.add('is-solo-toy');
    }
    const centre = () => {
      CHAPTERS.slice(0, CHAPTERS.findIndex((c) => c.id === id) + 1).forEach((c) => wipe(state.get(c.id).section, true));
      toy.scrollIntoView({ behavior: 'auto', block: 'center' });
    };
    ensure(id).then(centre);
    settle(centre);
  } else if (start && state.has(start)) {
    ensure(start).then(() => manager.goTo(start, { instant: true }));
    // fonts may shift layout once more after load
    settle(() => manager.goTo(start, { instant: true }));
  } else {
    window.scrollTo(0, 0);
  }
}

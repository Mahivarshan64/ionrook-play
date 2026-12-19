// Object layer manager.
// - each chapter's object setup loads with the chapter (its own small module)
// - only the active chapter's stage runs
// - frame budget: if frames stay slow, drop props until they don't
// - the rook travels between stages (rook.js)

import { addTick, wake, loopStats } from '../core/loop.js';
import { env, onEnvChange } from '../core/env.js';
import { manager, onChapterReady, onActiveChange, onResetAll } from '../core/chapters.js';
import { preload } from './assets.js';
import { propList } from './kit.js';
import { initRook, rook } from './rook.js';

const SETUP = {
  arrival: () => import('./chapters/arrival.js'),
  gravity: () => import('./chapters/gravity.js'),
  rubber: () => import('./chapters/rubber.js'),
  magnet: () => import('./chapters/magnet.js'),
  chaos: () => import('./chapters/chaos.js'),
  world: () => import('./chapters/world.js'),
  satisfying: () => import('./chapters/satisfying.js'),
  bad: () => import('./chapters/bad.js'),
  press: () => import('./chapters/press.js'),
  end: () => import('./chapters/end.js'),
};

const kits = new Map(); // id -> chapter kit
const waiting = new Map(); // id -> promise

export const objects = {
  kit: (id) => kits.get(id),
  ready: (id) => waiting.get(id),
  get kits() {
    return kits;
  },
};

// ---------- frame budget ----------
// Literal 14ms of work per frame, or frames arriving slower than ~48fps,
// held for 1.5s: take one prop away (never the rook, never below one, and
// never a prop a find depends on while there's another one to drop).
const VITAL = new Set(['bowling-ball', 'rubber-duck', 'balloon', 'horseshoe-magnet', 'paint-tube', 'rubber-stamp', 'paper-plane', 'bubble-wrap-roll', 'cookie']);
function vital(p, list) {
  if (VITAL.has(p.name)) return true;
  // the magnet's find needs at least one paperclip
  return p.name === 'paperclip' && list.filter((x) => x.name === 'paperclip').length < 2;
}
const budget = { work: 0, dt: 1 / 60, over: 0, cut: 0 };
function checkBudget(dt, work) {
  budget.work += (work - budget.work) * 0.1;
  budget.dt += (dt - budget.dt) * 0.1;
  const slow = budget.work > 14 || budget.dt > 0.021;
  budget.over = slow ? budget.over + dt : 0;
  if (budget.over < 1.5) return;
  budget.over = 0;
  const k = kits.get(manager.active);
  const p = k?.props.filter((x) => x.stage && !x.keep);
  if (p && p.length > 1) {
    const spare = p.filter((x) => !vital(x, p));
    const last = spare[spare.length - 1];
    if (!last) return;
    k.stage.remove(last);
    k.props = k.props.filter((x) => x !== last);
    budget.cut++;
  }
}

export function initObjects() {
  if (import.meta.env.DEV) window.__objects = objects; // QA handle, dev server only
  preload(['rook']);
  initRook(objects);

  onChapterReady((id, section, instance) => {
    if (!SETUP[id] || waiting.has(id)) return;
    preload(propList(id));
    const p = SETUP[id]().then((mod) => {
      const kit = mod.default({ id, section, instance, manager });
      kits.set(id, kit);
      kit.stage.active = manager.active === id;
      if (kit.stage.active) kit.start?.();
      rook.chapterReady(id);
      wake();
      return kit;
    });
    waiting.set(id, p);
  });

  onActiveChange((id) => {
    for (const [k, kit] of kits) {
      const on = k === id;
      kit.stage.active = on;
      if (on) kit.start?.();
      kit.activeChanged?.(on);
    }
  });

  onEnvChange((reason) => {
    if (reason === 'viewport') return;
    for (const kit of kits.values()) kit.resize();
    rook.resize();
  });

  onResetAll(resetObjects);

  addTick((dt) => {
    const kit = kits.get(manager.active);
    let busy = kit ? kit.update(dt) : false;
    busy = rook.update(dt) || busy;
    if (busy) checkBudget(dt, loopStats.work);
    return busy;
  });
}

// "Play again"
export function resetObjects() {
  for (const kit of kits.values()) kit.reset();
  rook.reset();
}

export { budget };

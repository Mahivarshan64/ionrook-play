// Trays (v3): a toy box straight after a physics chapter (GRAVITY, RUBBER,
// CHAOS). A tray is its own element, so the chapter's floor, HUD zones and
// letters are untouched; it wears the chapter's colours through its
// data-chapter attribute. Its toys load when near and run only while on
// screen, like the toys in SATISFYING and BAD WEBSITE.

import { onResetAll } from './chapters.js';
import { onEnvChange } from './env.js';
import { addTick, wake } from './loop.js';

const LOADERS = {
  slinky: () => import('../toys/slinky.js'),
  stress: () => import('../toys/stress.js'),
  sling: () => import('../toys/sling.js'),
  dough: () => import('../toys/dough.js'),
};

export function initTrays() {
  const toys = [];
  for (const tray of document.querySelectorAll('.tray')) {
    for (const el of tray.querySelectorAll('[data-toy]')) {
      if (LOADERS[el.dataset.toy]) toys.push({ el, api: null, loading: null, visible: false, on: false });
    }
  }
  if (!toys.length) return;
  const byEl = (el) => toys.find((t) => t.el === el);

  function sync(t) {
    const on = !!t.api && t.visible;
    if (on && !t.on) t.api.activate?.();
    if (!on && t.on) t.api.deactivate?.();
    t.on = on;
  }
  function load(t) {
    t.loading ||= LOADERS[t.el.dataset.toy]()
      .then((m) => {
        t.api = m.default(t.el);
        sync(t);
        wake();
      })
      .catch((e) => import.meta.env.DEV && console.error(e));
    return t.loading;
  }

  const near = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && load(byEl(e.target))), { rootMargin: '100% 0px' });
  const vis = new IntersectionObserver(
    (es) => {
      for (const e of es) {
        const t = byEl(e.target);
        t.visible = e.isIntersecting;
        sync(t);
      }
      wake();
    },
    { rootMargin: '5% 0px' }
  );
  for (const t of toys) {
    near.observe(t.el);
    vis.observe(t.el);
  }

  onEnvChange((reason) => toys.forEach((t) => t.api?.resize?.(reason)));
  onResetAll(() => toys.forEach((t) => t.api?.reset?.()));
  addTick((dt, now) => {
    let busy = false;
    for (const t of toys) if (t.on && t.api.update(dt, now)) busy = true;
    return busy;
  });
}

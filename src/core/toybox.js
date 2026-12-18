// Shared frame for the toy chapters (SATISFYING, BAD WEBSITE): a headline
// whose letters squash when tapped, plus a set of toys. Only toys that are on
// screen run; a toy is a module returning { update, activate, deactivate,
// resize, reset, keyboard }.

import { headline, paint } from './letters.js';
import { Spring } from './spring.js';
import { sound } from './sound.js';
import { wake } from './loop.js';

function squish(section, fitOpts) {
  const head = headline(section, fitOpts);
  for (const l of head.letters) {
    l.sy = new Spring(1, { k: 380, d: 12 });
    l.rot = new Spring(0, { k: 200, d: 10 });
    l.hotT = 0;
  }
  function hit(l, dir) {
    l.sy.v -= 5;
    l.rot.v += dir * 4;
    l.hotT = 0.6;
    l.el.classList.add('is-hot');
    sound.thud(l.size * 0.8, 0.45);
    wake();
  }
  head.el.addEventListener('pointerdown', (e) => {
    const l = head.letters.find((x) => x.el === e.target || x.el.contains(e.target));
    if (!l) return;
    e.playClaimed = true;
    const r = l.el.getBoundingClientRect();
    hit(l, e.clientX < r.left + r.width / 2 ? 1 : -1);
  });
  return {
    keyboard() {
      head.letters.forEach((l, i) => setTimeout(() => hit(l, i % 2 ? 1 : -1), i * 40));
    },
    update(dt) {
      let busy = false;
      for (const l of head.letters) {
        l.sy.step(dt);
        l.rot.step(dt);
        const sy = l.sy.x;
        paint(l, 0, 0, l.rot.x, 2 - sy, sy);
        if (l.hotT > 0) {
          l.hotT -= dt;
          if (l.hotT <= 0) l.el.classList.remove('is-hot');
          busy = true;
        }
        if (!(l.sy.idle && l.rot.idle)) busy = true;
      }
      return busy;
    },
    resize(reason) {
      if (reason !== 'viewport') head.layout();
    },
  };
}

export function toyChapter(section, makers, fitOpts) {
  const head = squish(section, fitOpts);
  let active = false;
  const toys = [...section.querySelectorAll('[data-toy]')]
    .filter((el) => makers[el.dataset.toy])
    .map((el) => ({ el, api: makers[el.dataset.toy](el, section), visible: false }));

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const t = toys.find((x) => x.el === e.target);
        const was = t.visible;
        t.visible = e.isIntersecting;
        if (t.visible && !was && active) t.api.activate?.();
        if (!t.visible && was) t.api.deactivate?.();
      }
      wake();
    },
    { rootMargin: '5% 0px' }
  );
  toys.forEach((t) => io.observe(t.el));

  return {
    activate() {
      active = true;
      toys.forEach((t) => t.visible && t.api.activate?.());
      wake();
    },
    deactivate() {
      active = false;
      toys.forEach((t) => t.api.deactivate?.());
    },
    keyboard() {
      head.keyboard();
    },
    update(dt, now) {
      let busy = head.update(dt);
      if (!active) return busy;
      for (const t of toys) if (t.visible && t.api.update(dt, now)) busy = true;
      return busy;
    },
    resize(reason) {
      head.resize(reason);
      toys.forEach((t) => t.api.resize?.(reason));
    },
    reset() {
      toys.forEach((t) => t.api.reset?.());
    },
  };
}

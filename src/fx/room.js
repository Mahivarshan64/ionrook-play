// THE ROOM WE DON'T TALK ABOUT (unlock at 40 finds). A small dark room over
// the page; every prop on the site falls into it at once. Grab and throw them
// like anywhere else. Leave quietly (button or Escape) and it's empty again.

import { env } from '../core/env.js';
import { addTick, wake } from '../core/loop.js';
import { sound } from '../core/sound.js';
import { createStage } from '../objects/stage.js';
import { OBJECTS } from '../objects/registry.js';
import { preload } from '../objects/assets.js';
import { loadFonts } from '../core/fonts.js';

// everything but the rook (it has its own job) and the fixed red button
const NAMES = Object.keys(OBJECTS).filter((n) => n !== 'rook' && !OBJECTS[n].static);

export function createRoom() {
  const el = document.querySelector('.room');
  const host = el.querySelector('.room-stage');
  const leave = el.querySelector('.room-leave');
  preload(NAMES);
  loadFonts(['serif', 'hand']);
  let stage = null;
  let open = false;
  let back = null;
  let timers = [];

  function fill() {
    stage.clear();
    const W = stage.width;
    const H = stage.height;
    const order = [...NAMES].sort(() => Math.random() - 0.5);
    order.forEach((name, i) => {
      // all at once: a cloud of them above the room, falling in together
      const x = W * (0.12 + 0.76 * Math.random());
      const y = -H * (0.1 + 0.9 * (i / order.length)) - 40;
      // reduced motion: no long fall, they start just above the floor
      const p = stage.add(name, x, env.reduced ? H * 0.75 - (i % 6) * 40 : y, {
        angle: (Math.random() - 0.5) * 1.4,
        scale: env.compact ? 0.8 : 1,
      });
      p.homing = false; // nothing here goes home
    });
    wake();
  }

  function show(from) {
    if (open) return;
    open = true;
    back = from;
    el.hidden = false;
    document.documentElement.classList.add('is-room');
    stage ||= createStage(el, { host, hud: false, gravity: 2.2, floor: () => host.clientHeight - 4 });
    stage.resize();
    stage.active = true;
    fill();
    leave.focus({ preventScroll: true });
    sound.whoosh(0.6, false);
    // the props land in a heap: a couple of extra thuds sell it
    if (!env.reduced) timers = [300, 520, 700].map((ms, i) => setTimeout(() => sound.thud(70 - i * 8, 0.7), ms));
  }
  function hide() {
    if (!open) return;
    open = false;
    timers.forEach(clearTimeout);
    stage.active = false;
    stage.clear();
    el.hidden = true;
    document.documentElement.classList.remove('is-room');
    sound.click();
    (back || document.querySelector('#end .end-line'))?.focus({ preventScroll: true });
  }

  leave.addEventListener('click', hide);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
    // keep focus inside the room: the leave button is its only control
    if (e.key === 'Tab') {
      e.preventDefault();
      leave.focus();
    }
  });
  addEventListener('resize', () => open && stage.resize());
  addTick((dt) => (open ? stage.update(dt) : false));

  return { open: show, close: hide };
}

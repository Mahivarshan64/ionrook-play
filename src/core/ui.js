// Fixed UI: broken counter, found counter, mute toggle, chapter counter,
// skip link, the "fixed it. again." line, and the find toasts.

import { sound } from './sound.js';
import { env } from './env.js';
import { onFind, finds, TOTAL } from './finds.js';

const $ = (s) => document.querySelector(s);

let broken = 0;
let counterNum = null;
let foundNum = null;
let toastEl = null;
let toastTimer = 0;
let bumpAnim = null;

function bump(el) {
  if (env.reduced || !el?.animate) return null;
  return el.animate(
    [{ transform: 'translateY(-3px) scale(1.35)' }, { transform: 'translateY(0) scale(1)' }],
    { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  );
}

// ---- find toasts: one at a time, queued, so a burst of finds stays readable ----
const queue = [];
let findEl = null;
let showing = false;

function nextFind() {
  if (showing || !queue.length || !findEl) return;
  showing = true;
  const { f, n } = queue.shift();
  findEl.querySelector('.find-name').textContent = f.name;
  findEl.querySelector('.find-count').textContent = `found ${n} of ${TOTAL}`;
  findEl.classList.add('is-on');
  sound.chime();
  setTimeout(() => {
    findEl.classList.remove('is-on');
    setTimeout(() => {
      showing = false;
      nextFind();
    }, 320);
  }, queue.length ? 1700 : 2600);
}

export const ui = {
  broke(n = 1) {
    if (n <= 0) return;
    broken += n;
    if (!counterNum) return;
    counterNum.textContent = broken;
    bumpAnim?.cancel();
    bumpAnim = bump(counterNum);
  },
  get broken() {
    return broken;
  },

  toast(text, ms = 2200) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), ms);
  },

  setChapter(index, total, name) {
    const el = $('.ui-chapter');
    if (el) el.textContent = `${name}, ${index} of ${total}`;
  },
};

export function initUI() {
  counterNum = $('.ui-counter .n-broke');
  foundNum = $('.ui-counter .n-found');
  toastEl = $('.ui-toast');
  findEl = $('.ui-find');
  if (foundNum) foundNum.textContent = finds.count;
  $('.ui-counter .n-total').textContent = TOTAL;

  onFind((f, n) => {
    if (foundNum) {
      foundNum.textContent = n;
      bump(foundNum);
    }
    queue.push({ f, n });
    nextFind();
  });

  const mute = $('.ui-mute');
  const sync = () => {
    const on = !sound.muted;
    mute.setAttribute('aria-pressed', String(on));
    mute.setAttribute('aria-label', on ? 'Sound is on. Mute' : 'Sound is off. Turn sound on');
  };
  mute.addEventListener('click', () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    sound.click();
  });
  sound.onMute(sync);
  sync();
}

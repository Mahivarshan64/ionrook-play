// Fixed UI: broken counter, mute toggle, chapter counter, skip link, toast.

import { sound } from './sound.js';
import { env } from './env.js';

const $ = (s) => document.querySelector(s);

let broken = 0;
let counterNum = null;
let toastEl = null;
let toastTimer = 0;
let bumpAnim = null;

export const ui = {
  broke(n = 1) {
    if (n <= 0) return;
    broken += n;
    if (!counterNum) return;
    counterNum.textContent = broken;
    if (!env.reduced && counterNum.animate) {
      bumpAnim?.cancel();
      bumpAnim = counterNum.animate(
        [{ transform: 'translateY(-3px) scale(1.35)' }, { transform: 'translateY(0) scale(1)' }],
        { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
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
  counterNum = $('.ui-counter b');
  toastEl = $('.ui-toast');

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

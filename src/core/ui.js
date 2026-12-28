// Fixed UI: broken counter, found counter, mute toggle, chapter counter,
// skip link, the "fixed it. again." line, and the find toasts.

import { sound } from './sound.js';
import { env } from './env.js';
import { onFind, finds, TOTAL } from './finds.js';
import { odometer } from '../fx/odometer.js';

const $ = (s) => document.querySelector(s);

let broken = 0;
let counterNum = null;
let foundNum = null;
let bumpAnim = null;
let setBroke = null; // odometer setters
let setFound = null;

function bump(el) {
  if (env.reduced || !el?.animate) return null;
  return el.animate(
    [{ transform: 'translateY(-3px) scale(1.35)' }, { transform: 'translateY(0) scale(1)' }],
    { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
  );
}

// ---- toasts: one stack at the top centre (phone: just under the counter).
// At most two on screen; a third pushes the oldest out early. Finds get the
// solid pill, the rebuild line ("fixed it. again.") a quiet one. ----
// one at a time: two stacked covered the very thing being played with
const OUT_MS = 260;
const SHOW_IN_REEL = new URLSearchParams(location.search).get('toasts') === '1';
let stackEl = null;
const live = []; // { el, key, timer }

function dismiss(t) {
  const i = live.indexOf(t);
  if (i < 0) return;
  live.splice(i, 1);
  clearTimeout(t.timer);
  t.el.classList.remove('is-on');
  t.el.classList.add('is-out');
  setTimeout(() => t.el.remove(), env.reduced ? 0 : OUT_MS);
}

function pushToast(build, { key, ms, quiet = false }) {
  // filming: nothing slides over the shot (?toasts=1 brings them back)
  if (!stackEl || (env.reel && !SHOW_IN_REEL)) return null;
  // the same line again: keep the one on screen up a little longer
  const same = key && live.find((t) => t.key === key);
  if (same) {
    clearTimeout(same.timer);
    same.timer = setTimeout(() => dismiss(same), ms);
    return same;
  }
  while (live.length >= 1) dismiss(live[0]);
  const el = document.createElement('p');
  el.className = 'toast' + (quiet ? ' is-quiet' : '');
  build(el);
  stackEl.appendChild(el);
  const t = { el, key, timer: 0 };
  live.push(t);
  // next frame: slide in from above
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-on')));
  t.timer = setTimeout(() => dismiss(t), ms);
  return t;
}

function findToast(f, n) {
  pushToast(
    (el) => {
      const name = document.createElement('b');
      name.className = 'find-name';
      name.textContent = f.name;
      const count = document.createElement('span');
      count.className = 'find-count';
      count.textContent = `found ${n} of ${TOTAL}`;
      el.append(name, ' ', count);
    },
    { key: 'find:' + f.id, ms: live.length ? 2300 : 2800 }
  );
  sound.chime();
}

// The rebuild line, in rotation, never the same one twice running.
const REBUILT = ['fixed it. again.', 'good as new. ish.', 'we’ll pretend that didn’t happen.', 'rebuilt. you’re welcome.'];
let rebuiltAt = -1;
export function rebuilt(ms = 2200) {
  rebuiltAt = (rebuiltAt + 1 + Math.floor(Math.random() * (REBUILT.length - 1))) % REBUILT.length;
  // one quiet line at a time: a newer rebuild replaces the older one
  for (const t of [...live]) if (t.key?.startsWith('rebuilt')) dismiss(t);
  pushToast((el) => (el.textContent = REBUILT[rebuiltAt]), { key: 'rebuilt' + rebuiltAt, ms, quiet: true });
}

export const ui = {
  broke(n = 1) {
    if (n <= 0) return;
    broken += n;
    if (!counterNum) return;
    setBroke(broken);
    bumpAnim?.cancel();
    bumpAnim = bump(counterNum);
  },
  get broken() {
    return broken;
  },

  toast(text, ms = 2200) {
    pushToast((el) => (el.textContent = text), { key: 'line:' + text, ms, quiet: true });
  },
  // a found-style pill for one-off news (unlocks): { title, note }
  announce(title, note = '', ms = 3200) {
    pushToast(
      (el) => {
        const b = document.createElement('b');
        b.className = 'find-name';
        b.textContent = title;
        el.append(b);
        if (note) {
          const s = document.createElement('span');
          s.className = 'find-count';
          s.textContent = note;
          el.append(' ', s);
        }
      },
      { key: 'news:' + title, ms }
    );
  },

  setChapter(index, total, name, next) {
    const el = $('.ui-chapter');
    if (el) el.textContent = next ? `${index} of ${total}. next: ${next}` : `${name}, ${index} of ${total}`;
  },
};

export function initUI() {
  counterNum = $('.ui-counter .n-broke');
  foundNum = $('.ui-counter .n-found');
  stackEl = $('.ui-toasts');
  setBroke = odometer(counterNum);
  setBroke(broken);
  if (foundNum) {
    setFound = odometer(foundNum);
    setFound(finds.count);
  }
  $('.ui-counter .n-total').textContent = TOTAL;

  onFind((f, n) => {
    if (foundNum) {
      setFound(n);
      bump(foundNum);
    }
    findToast(f, n);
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

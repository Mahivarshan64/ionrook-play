// Rotating hint: each chapter's small line names one interaction the visitor
// hasn't found yet, and moves on every few seconds or as soon as it's found.

import { env, onEnvChange } from './env.js';
import { onFind, unfound, hintText, finds, TOTAL } from './finds.js';

const ROTATE_MS = 6500;
let el = null; // the active chapter's .howto
let chapter = null;
let current = null;
let i = 0;
let timer = 0;

function write(text) {
  if (!el || el.textContent === text) return;
  if (env.reduced || !el.animate) {
    el.textContent = text;
    return;
  }
  // hold this line: the active chapter can change (or have none) mid-fade
  const line = el;
  line.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in' }).onfinish = () => {
    line.textContent = text;
    line.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], {
      duration: 260,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    });
  };
}

function render() {
  if (!el) return;
  const list = unfound(chapter);
  if (!list.length) {
    current = null;
    write(finds.count >= TOTAL ? 'you found all of them. we should talk.' : 'you found everything here.');
    return;
  }
  current = list[i % list.length];
  write(hintText(current));
}

function schedule() {
  clearInterval(timer);
  timer = setInterval(() => {
    i++;
    render();
  }, ROTATE_MS);
}

// fill every chapter's line at boot so none scrolls in empty
export function primeHints() {
  document.querySelectorAll('.chapter[data-chapter]').forEach((s) => {
    const h = s.querySelector('.howto');
    const first = unfound(s.dataset.chapter)[0];
    if (h) h.textContent = first ? hintText(first) : 'you found everything here.';
  });
}

export function showHints(id, section) {
  chapter = id;
  el = section.querySelector('.howto');
  i = 0;
  if (!el) {
    clearInterval(timer);
    return;
  }
  // start on a different hint each visit so returning visitors see new ones
  i = (Math.random() * 6) | 0;
  render();
  schedule();
}

onFind((f) => {
  if (current && f.id === current.id) {
    render();
    schedule();
  }
});
onEnvChange((reason) => reason === 'touch' && render());

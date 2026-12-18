// Scramble (25): small UI words decode themselves on hover and focus.

import { env } from '../core/env.js';
import { find } from '../core/finds.js';

let runs = 0;

const GLYPHS = 'abcdefghijkmnopqrstuvwxyz/\\_-=+*';

function run(el) {
  if (el._scr) return;
  if (++runs >= 3) find('scramble');
  if (env.reduced) return;
  const text = el.dataset.text;
  const w = el.getBoundingClientRect().width;
  el.style.display = 'inline-block';
  el.style.minWidth = w + 'px';
  let frame = 0;
  const total = Math.max(8, text.length * 1.6);
  el._scr = setInterval(() => {
    frame++;
    const reveal = Math.floor((frame / total) * text.length);
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      out += i < reveal || c === ' ' || c === '.' ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    el.textContent = out;
    if (reveal >= text.length) {
      clearInterval(el._scr);
      el._scr = 0;
      el.textContent = text;
      el.style.minWidth = '';
    }
  }, 32);
}

export function initScramble(root = document) {
  root.querySelectorAll('[data-scramble]').forEach((host) => {
    // scramble a dedicated inner span so aria-labels and icons stay intact
    const target = host.querySelector('.scr') || host;
    target.dataset.text = target.textContent;
    const go = () => run(target);
    host.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && go());
    // touch has no hover: the word decodes as the finger lands
    host.addEventListener('pointerdown', (e) => e.pointerType !== 'mouse' && go());
    host.addEventListener('focus', go);
  });
}

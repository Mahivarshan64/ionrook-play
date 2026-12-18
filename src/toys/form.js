// 37. Endless form. One field, and the questions never stop. Enter (or
// "next") sends each card flying; answers are optional, nothing is kept or
// sent anywhere. Hit Enter fast and the cards go faster. Reach the end and
// it's "submitted", then it starts over.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';

const QUESTIONS = [
  'your name',
  'confirm your name',
  'confirm your confirmation',
  'your name, but louder',
  'how did you hear about this form',
  'rate this form out of 10',
  'are you a robot',
  'are you sure',
  'why are you like this',
  'type yes to agree to the terms you didn’t read',
];

export default function form(el) {
  const card = el.querySelector('.form-card');
  const label = el.querySelector('.form-label');
  const field = el.querySelector('.form-field');
  const step = el.querySelector('.form-step');
  const next = el.querySelector('.form-next');
  let i = 0;
  let times = [];
  let resetAt = 0;

  function show() {
    label.textContent = QUESTIONS[i];
    step.textContent = `question ${i + 1} of ${QUESTIONS.length}`;
    field.value = '';
  }

  function advance() {
    if (resetAt) return;
    const now = performance.now();
    times = times.filter((t) => now - t < 2500);
    times.push(now);
    const fast = times.length >= 3;
    // the card flies off, harder when you're blasting
    if (!env.reduced) {
      const dir = i % 2 ? 1 : -1;
      card.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: `translateX(${dir * (fast ? 140 : 60)}%) rotate(${dir * (fast ? 18 : 6)}deg)`, opacity: 0, offset: 0.5 },
          { transform: `translateX(${-dir * 30}%)`, opacity: 0, offset: 0.51 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: fast ? 260 : 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
    sound.whoosh(fast ? 0.4 : 0.2, true);
    i++;
    if (i >= QUESTIONS.length) {
      label.textContent = 'submitted. nobody will read it.';
      step.textContent = 'thank you for your patience';
      field.value = '';
      field.disabled = true;
      next.disabled = true;
      ui.broke(1);
      find('form');
      sound.cheer();
      resetAt = now + 3200;
      return;
    }
    setTimeout(show, env.reduced ? 0 : fast ? 120 : 180);
  }

  card.addEventListener('submit', (e) => {
    e.preventDefault();
    advance();
  });
  card.addEventListener('pointerdown', (e) => (e.playClaimed = true));

  show();

  return {
    update(dt, now) {
      if (resetAt && now > resetAt) {
        resetAt = 0;
        i = 0;
        field.disabled = false;
        next.disabled = false;
        show();
        ui.toast('fixed it. again.');
      }
      return !!resetAt;
    },
    deactivate() {
      if (document.activeElement === field) field.blur();
    },
    reset() {
      resetAt = 0;
      i = 0;
      field.disabled = false;
      next.disabled = false;
      show();
    },
  };
}

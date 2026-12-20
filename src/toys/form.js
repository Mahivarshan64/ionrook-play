// 37. The endless form that answers back. One field; every answer gets a
// deadpan reply in a typing bubble above the card, and the next question
// depends on what you said (src/toys/formBrain.js: rules only, no network).
// Nothing typed is kept past this visit or sent anywhere. Mash the keyboard
// twice and it gives you a typing test; say no three times and it gives up.
// At the end, a "submitted" recap reads you back to yourself.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { createBrain } from './formBrain.js';

const DOTS_MS = 400; // the bubble "types" this long before each line
const LINE_GAP = 900;

export default function form(el) {
  const card = el.querySelector('.form-card');
  const label = el.querySelector('.form-label');
  const field = el.querySelector('.form-field');
  const step = el.querySelector('.form-step');
  const next = el.querySelector('.form-next');

  // the reply bubble, above the card
  const bubble = document.createElement('p');
  bubble.className = 'form-bubble';
  bubble.setAttribute('aria-live', 'polite');
  el.insertBefore(bubble, card);

  // the recap, swapped in for the question when the form is done
  const recap = document.createElement('div');
  recap.className = 'form-recap';
  recap.hidden = true;
  card.append(recap);

  let brain = createBrain();
  let times = [];
  let timers = [];
  let done = false;

  const later = (fn, ms) => timers.push(setTimeout(fn, env.reduced ? Math.min(ms, 60) : ms));
  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  function say(lines) {
    clearTimers();
    if (!lines.length) {
      bubble.classList.remove('is-on');
      return;
    }
    let t = 0;
    lines.forEach((line, i) => {
      later(() => {
        bubble.classList.add('is-on', 'is-typing');
        bubble.textContent = '';
      }, t);
      t += DOTS_MS;
      later(() => {
        bubble.classList.remove('is-typing');
        bubble.textContent = line;
        sound.tick(i ? 30 : 24);
      }, t);
      t += LINE_GAP;
    });
  }

  function show(question) {
    label.textContent = question;
    step.textContent = `question ${brain.step} of ${brain.total}`;
    field.value = '';
  }

  function fly(fast) {
    if (env.reduced) return;
    const dir = brain.step % 2 ? 1 : -1;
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

  function finish() {
    done = true;
    card.classList.add('is-done');
    field.disabled = true;
    next.disabled = true;
    recap.textContent = '';
    const h = document.createElement('p');
    h.className = 'form-recap-title';
    h.textContent = 'submitted. nobody will read it.';
    const list = document.createElement('ul');
    for (const line of brain.recap()) {
      const li = document.createElement('li');
      li.textContent = line;
      list.append(li);
    }
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'form-again';
    again.textContent = 'submit again';
    again.addEventListener('click', () => restart());
    recap.append(h, list, again);
    recap.hidden = false;
    ui.broke(1);
    sound.cheer();
    again.focus({ preventScroll: true });
  }

  function restart(focus = true) {
    clearTimers();
    brain = createBrain();
    done = false;
    card.classList.remove('is-done');
    recap.hidden = true;
    field.disabled = false;
    next.disabled = false;
    bubble.classList.remove('is-on', 'is-typing');
    show(brain.question);
    if (focus) field.focus({ preventScroll: true });
  }

  function answer() {
    if (done) return;
    const now = performance.now();
    times = times.filter((t) => now - t < 2500);
    times.push(now);
    const fast = times.length >= 3;
    const res = brain.respond(field.value);
    for (const id of res.finds) find(id);
    fly(fast);
    sound.whoosh(fast ? 0.4 : 0.2, true);
    say(res.lines);
    if (res.done) {
      later(finish, env.reduced ? 0 : 220);
      return;
    }
    later(() => show(res.question), fast ? 120 : 180);
  }

  card.addEventListener('submit', (e) => {
    e.preventDefault();
    answer();
  });
  card.addEventListener('pointerdown', (e) => (e.playClaimed = true));

  show(brain.question);

  return {
    update() {
      return false;
    },
    deactivate() {
      if (document.activeElement === field) field.blur();
    },
    reset() {
      restart(false);
    },
  };
}

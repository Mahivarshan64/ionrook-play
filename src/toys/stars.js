// BAD WEBSITE: "rate us". Stars one to four run from the pointer (and from a
// finger, the moment it lands). Five stays put. Rate five and it thanks you
// for your honest review.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { input } from '../core/input.js';
import { wake } from '../core/loop.js';
import { Spring } from '../core/spring.js';

const FLEE = 96; // px: how close the pointer gets before a star runs
const NOTES = ['that one’s broken. try five.', 'interesting choice. no.', 'the five is right there.', 'we’ll wait.'];
const RESTING = 'your honest opinion matters to us.';

export default function stars(el) {
  const list = [...el.querySelectorAll('.star')].map((b) => ({
    b,
    n: +b.dataset.n,
    x: new Spring(0, { k: 160, d: 14 }),
    y: new Spring(0, { k: 160, d: 14 }),
  }));
  const note = el.querySelector('.stars-note');
  const row = el.querySelector('.stars');
  let noteAt = -1;
  let done = 0; // seconds the thank-you stays
  let lit = 0;

  function light(n) {
    if (n === lit) return;
    lit = n;
    list.forEach((s) => s.b.classList.toggle('is-lit', s.n <= n));
  }
  function say(text) {
    note.textContent = text;
  }
  function nope() {
    noteAt = (noteAt + 1) % NOTES.length;
    say(NOTES[noteAt]);
    sound.duck(0.3);
  }

  // where a star would be with no offset, in viewport px
  function home(s) {
    const r = s.b.getBoundingClientRect();
    return { x: r.left + r.width / 2 - s.x.x, y: r.top + r.height / 2 - s.y.x };
  }
  // run from (px, py): pick an offset away from it, kept inside the toy
  function flee(s, px, py, hard = false) {
    const h = home(s);
    // they run inside the star row's own band, clear of the title and note
    const box = row.getBoundingClientRect();
    let dx = h.x + s.x.x - px;
    let dy = h.y + s.y.x - py;
    const d = Math.hypot(dx, dy) || 1;
    if (d > FLEE && !hard) return false;
    // run up or down out of the row (so they never pile onto the five),
    // a little sideways, away from the pointer
    const up = dy < 0 || (Math.abs(dy) < 4 && s.n % 2);
    let tx = Math.sign(dx || 1) * 34;
    let ty = (up ? -1 : 1) * (FLEE * 0.8);
    const m = 26;
    const clampX = (v) => Math.max(box.left + m - h.x, Math.min(box.right - m - h.x, v));
    const clampY = (v) => Math.max(box.top + m - h.y, Math.min(box.bottom - m - h.y, v));
    tx = clampX(tx);
    ty = clampY(ty);
    // cornered against the edge: go the other way
    if (Math.abs(h.y + ty - py) < FLEE * 0.5) ty = clampY(-ty);
    s.x.target = tx;
    s.y.target = ty;
    return true;
  }

  for (const s of list) {
    if (s.n === 5) {
      s.b.addEventListener('pointerenter', () => light(5));
      s.b.addEventListener('click', () => {
        if (done > 0) return;
        light(5);
        done = 4;
        say('thank you for your honest review.');
        find('review');
        ui.broke(1);
        sound.chime();
        wake();
      });
      continue;
    }
    s.b.addEventListener('pointerenter', () => light(s.n));
    // a finger lands on it: it's gone before the tap counts
    s.b.addEventListener('pointerdown', (e) => {
      e.playClaimed = true;
      flee(s, e.clientX, e.clientY, true);
      nope();
      wake();
    });
    s.b.addEventListener('click', (e) => {
      e.preventDefault();
      if (e.detail === 0) {
        // keyboard: it still runs, and focus goes to the five
        const r = s.b.getBoundingClientRect();
        flee(s, r.left + r.width / 2 - 1, r.top + r.height / 2, true);
        nope();
        list[4].b.focus();
        wake();
      }
    });
  }
  el.querySelector('.stars').addEventListener('pointerleave', () => done <= 0 && light(0));

  return {
    update(dt) {
      let busy = done > 0;
      // the pointer chases; the low stars keep their distance
      if (input.present && !env.touch && done <= 0) {
        for (const s of list) {
          if (s.n === 5) continue;
          if (!flee(s, input.x, input.y)) {
            // out of reach: drift home, slowly
            const h = home(s);
            if (Math.hypot(h.x - input.x, h.y - input.y) > FLEE * 2) {
              s.x.target = 0;
              s.y.target = 0;
            }
          }
        }
      }
      for (const s of list) {
        s.x.step(dt);
        s.y.step(dt);
        s.b.style.transform = s.x.x || s.y.x ? `translate(${s.x.x.toFixed(1)}px, ${s.y.x.toFixed(1)}px)` : '';
        if (!s.x.idle || !s.y.idle) busy = true;
      }
      if (done > 0) {
        done -= dt;
        if (done <= 0) {
          light(0);
          say(RESTING);
        }
      }
      // keep running only while the pointer is near enough to chase them
      if (input.present && !env.touch && !busy) {
        const r = el.getBoundingClientRect();
        busy = input.x > r.left - FLEE && input.x < r.right + FLEE && input.y > r.top - FLEE && input.y < r.bottom + FLEE;
      }
      return busy;
    },
    deactivate() {
      for (const s of list) {
        s.x.set(0);
        s.y.set(0);
        s.b.style.transform = '';
      }
    },
    reset() {
      done = 0;
      light(0);
      say(RESTING);
      this.deactivate();
    },
  };
}

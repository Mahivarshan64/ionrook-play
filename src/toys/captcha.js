// BAD WEBSITE: prove you're human. "Select every rook." Tick one and another
// tile quietly becomes something else. After a few rounds it lets you go.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';

const THINGS = ['rook', 'rubber-duck', 'broken-mug', 'sand-timer', 'paint-tube', 'cookie', 'rubber-stamp', 'apple', 'slime-jar', 'bowling-ball', 'horseshoe-magnet', 'moon'];
const ASK = [
  ['Select all the rooks', 'rook'],
  ['Select everything that squeaks', 'rubber-duck'],
  ['Select your lunch', 'cookie'],
  ['Select what your ex broke', 'broken-mug'],
];
const NO = ['you missed one. you always do.', 'close. for a robot.', 'interesting. try being human.', 'the duck saw that.'];

export default function captcha(el) {
  const grid = el.querySelector('.cap-grid');
  const ask = el.querySelector('.cap-ask');
  const go = el.querySelector('.cap-go');
  const say = el.querySelector('.cap-say');
  let round = 0;
  let wrong = 0;
  let want = 'rook';
  let cells = [];
  let done = false;

  const put = (c, name) => {
    c.name = name;
    c.img.src = `/objects/${name}.webp`;
    c.b.setAttribute('aria-label', name.replace('-', ' '));
  };
  function deal() {
    done = false;
    el.classList.remove('is-human');
    [ask.textContent, want] = ASK[round % ASK.length];
    const n = 3 + (round % 2);
    const names = [...Array(n).fill(want), ...Array.from({ length: 9 - n }, () => THINGS.filter((t) => t !== want)[(Math.random() * (THINGS.length - 1)) | 0])].sort(() => Math.random() - 0.5);
    cells.forEach((c, i) => {
      c.on = false;
      c.b.setAttribute('aria-pressed', 'false');
      put(c, names[i]);
      c.img.style.rotate = ((Math.random() - 0.5) * 30).toFixed(0) + 'deg';
    });
  }
  for (let i = 0; i < 9; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cap-cell';
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.loading = 'lazy';
    b.append(img);
    grid.append(b);
    const c = { b, img, on: false, name: '' };
    cells.push(c);
    b.addEventListener('click', () => {
      if (done) return;
      c.on = !c.on;
      b.setAttribute('aria-pressed', String(c.on));
      sound.click();
      // twice a round, while you're looking at your finger, another one turns
      if (c.on && Math.random() < 0.5 && wrong < 3) {
        const o = cells.filter((q) => q !== c && !q.on)[(Math.random() * 5) | 0];
        if (o)
          setTimeout(() => {
            put(o, Math.random() < 0.45 ? want : THINGS[(Math.random() * THINGS.length) | 0]);
            if (!env.reduced) o.img.animate([{ scale: '0 1' }, { scale: '1 1' }], { duration: 170 });
          }, 260);
      }
    });
  }
  go.addEventListener('click', () => {
    if (done) {
      round++;
      wrong = 0;
      say.textContent = '';
      go.textContent = 'verify';
      deal();
      return;
    }
    const right = cells.every((c) => c.on === (c.name === want));
    // the third wrong answer passes: being bad at these is the human part
    if (right || ++wrong >= 3) {
      done = true;
      el.classList.add('is-human');
      say.textContent = right ? 'human. unfortunately.' : 'nobody fails this badly on purpose. human.';
      go.textContent = 'again';
      sound.cheer();
      ui.broke(1);
      find('human');
    } else {
      say.textContent = NO[(wrong + round) % NO.length];
      sound.duck(0.5);
      if (!env.reduced) grid.animate([{ translate: '-7px 0' }, { translate: '7px 0' }, { translate: '-4px 0' }, { translate: '0 0' }], { duration: 260 });
    }
  });
  let dealt = false;
  return {
    activate() {
      if (!dealt) deal();
      dealt = true;
    },
    update: () => false,
    reset() {
      round = wrong = 0;
      deal();
    },
  };
}

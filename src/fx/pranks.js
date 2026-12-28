// Small, harmless annoyances. All of them can be got rid of, none of them
// blocks the page, none run while filming (unless asked: ?fly=1) or for
// people who asked for less motion.
//   the fly      turns up after a while, lands on things and on your pointer,
//                dodges, comes back
//   the limit    "you've run out of free scrolls", on the way into BAD WEBSITE
//   the peeker   the rook looks in from the side; tap it and it's gone
//   the tab      complains when you leave it

import { env } from '../core/env.js';
import { input, on } from '../core/input.js';
import { addTick, wake } from '../core/loop.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { onActiveChange } from '../core/chapters.js';
import { burst } from './particles.js';

const q = new URLSearchParams(location.search);

// ---------- the fly ----------
function fly() {
  const el = document.createElement('div');
  el.className = 'fly';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<svg viewBox="-24 -24 48 48"><g class="wings"><ellipse cx="-9" cy="3" rx="6" ry="13" transform="rotate(24 -9 3)"/><ellipse cx="9" cy="3" rx="6" ry="13" transform="rotate(-24 9 3)"/></g><g class="legs"><path d="M-5 -4 L-15 -10 M-5 1 L-16 2 M-4 5 L-13 13 M5 -4 L15 -10 M5 1 L16 2 M4 5 L13 13"/></g><ellipse class="body" cx="0" cy="4" rx="6" ry="10"/><path class="band" d="M-5 4 Q0 7 5 4 M-5 8 Q0 11 5 8"/><circle class="body" cy="-7" r="5.6"/><circle class="eye" cx="-3.6" cy="-9" r="3"/><circle class="eye" cx="3.6" cy="-9" r="3"/></svg>';
  document.body.append(el);
  const p = { x: -60, y: innerHeight * 0.3, vx: 0, vy: 0, a: 0 };
  let mode = 'away'; // away, fly, sit, dead
  let until = performance.now() + (q.get('fly') ? 1500 : 26000);
  let goal = { x: 0, y: 0 };
  let hits = 0;
  let misses = 0;
  let sitY = 0;
  const spot = () => {
    // it likes headlines, and it really likes your pointer
    if (!env.touch && input.present && Math.random() < 0.4) return { x: input.x + 14, y: input.y - 12, you: true };
    const seen = [...document.querySelectorAll('.headline .ltr, .btn, .hint-main, .rope-word, .star, .prop')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.top > 70 && r.bottom < innerHeight - 70 && r.width && r.left > 0 && r.right < innerWidth;
    });
    const e = seen[(Math.random() * seen.length) | 0];
    if (!e) return { x: innerWidth * (0.15 + Math.random() * 0.7), y: innerHeight * (0.2 + Math.random() * 0.6) };
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width * (0.25 + Math.random() * 0.5), y: r.top + r.height * (0.2 + Math.random() * 0.5) };
  };
  const go = (to) => {
    mode = 'fly';
    goal = to;
    until = performance.now() + 5200;
    el.classList.add('is-up');
  };
  on('down', (e) => {
    if (mode !== 'sit' && mode !== 'fly') return;
    const d = Math.hypot(e.clientX - p.x, e.clientY - p.y);
    if (d > (env.touch ? 46 : 34)) return;
    // fast twice, then you get it
    if (++hits < 3) {
      misses++;
      ui.toast(['missed.', 'missed again.', 'it’s faster than you.'][misses % 3], 1300);
      sound.fly(0.7, 0.25);
      p.vx = (Math.random() < 0.5 ? -1 : 1) * 900;
      p.vy = -500;
      go(spot());
      return;
    }
    mode = 'dead';
    el.classList.remove('is-up');
    el.classList.add('is-flat');
    sound.splat(0.9);
    burst(p.x, p.y, { color: '#6d8f1a', count: 12, speed: 260, size: 5, shape: 'dot', life: 0.6 });
    ui.broke(1);
    find('fly');
    until = performance.now() + 2600;
    if (navigator.vibrate) navigator.vibrate(30);
  });
  on('move', () => {
    // sat on something near a moving pointer: off again
    if (mode === 'sit' && input.speed > 500 && Math.hypot(input.x - p.x, input.y - p.y) < 90) go(spot());
  });
  addTick((dt) => {
    const now = performance.now();
    if (mode === 'away') {
      if (now < until) {
        return false;
      }
      p.x = Math.random() < 0.5 ? -40 : innerWidth + 40;
      p.y = innerHeight * (0.2 + Math.random() * 0.4);
      hits = 0;
      el.classList.remove('is-flat');
      go(spot());
    }
    if (mode === 'fly') {
      const dx = goal.x - p.x;
      const dy = goal.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx += ((dx / d) * 1500 + Math.sin(now / 61) * 2600) * dt;
      p.vy += ((dy / d) * 1500 + Math.cos(now / 47) * 2600) * dt;
      const m = 1 - 2.8 * dt;
      p.vx *= m;
      p.vy *= m;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a = Math.atan2(p.vy, p.vx) + Math.PI / 2;
      if (Math.random() < 0.1) sound.fly(0.35, 0.16);
      if (d < 26 || now > until) {
        mode = 'sit';
        sitY = scrollY;
        until = now + 1800 + Math.random() * 3600;
        el.classList.remove('is-up');
        p.a = Math.random() * 6;
        if (goal.you) ui.toast('it likes you.', 1500);
      }
    } else if (mode === 'sit') {
      p.y -= scrollY - sitY;
      sitY = scrollY;
      if (Math.random() < 0.02) p.a += (Math.random() - 0.5) * 1.6;
      if (now > until || p.y < -30 || p.y > innerHeight + 30) go(spot());
    } else if (mode === 'dead' && now > until) {
      mode = 'away';
      until = now + 50000; // it has relatives
      el.style.transform = 'translate(-99px,-99px)';
      return false;
    }
    el.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.a.toFixed(2)}rad)`;
    return true;
  });
  // the loop sleeps when nothing moves: knock when it's time
  setInterval(() => mode === 'away' && performance.now() > until && !document.hidden && wake(), 700);
}

// ---------- out of free scrolls ----------
function limit() {
  const el = document.createElement('div');
  el.className = 'limit';
  el.dataset.chapter = 'bad';
  el.hidden = true;
  el.innerHTML = `<div class="limit-card" role="dialog" aria-labelledby="limit-t"><p class="limit-t" id="limit-t">You’ve used all your free scrolls.</p><p class="limit-c">Upgrade to <b>Scroll Premium</b> to continue scrolling down. Scrolling up is still free, for now.</p><div class="limit-plans"><button type="button" class="limit-pay">₹0 / forever<small>best value</small></button><button type="button" class="limit-cry">cry about it<small>also free</small></button></div><p class="limit-n">or watch this ad: <b>5</b></p></div>`;
  document.body.append(el);
  const n = el.querySelector('.limit-n b');
  const line = el.querySelector('.limit-n');
  let shown = false;
  let timer = 0;
  let from = 0;
  const close = (msg) => {
    if (el.hidden) return;
    el.classList.remove('is-on');
    clearInterval(timer);
    setTimeout(() => (el.hidden = true), 260);
    if (msg) ui.toast(msg, 2000);
    sound.pop(90);
    find('premium');
  };
  function open() {
    if (shown) return;
    shown = true;
    el.hidden = false;
    from = scrollY;
    requestAnimationFrame(() => el.classList.add('is-on'));
    sound.duck(0.6);
    let t = 5;
    timer = setInterval(() => {
      t--;
      n.textContent = t;
      if (t === 1) {
        t = 6; // they always do this
        line.firstChild.textContent = 'or watch this longer ad: ';
      }
    }, 1000);
  }
  el.querySelector('.limit-pay').addEventListener('click', () => close('payment received. it was nothing.'));
  el.querySelector('.limit-cry').addEventListener('click', () => close('there, there. go on then.'));
  el.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    if (e.target === el) close();
  });
  addEventListener('keydown', (e) => e.key === 'Escape' && close());
  // scrolling on regardless is a perfectly good answer
  addEventListener('scroll', () => !el.hidden && Math.abs(scrollY - from) > innerHeight * 0.45 && close('that’s stealing.'), { passive: true });
  let at = '';
  onActiveChange((id) => {
    at = id;
    if (id === 'bad' && !env.startChapter) setTimeout(() => at === 'bad' && open(), 2600);
  });
  if (q.get('limit')) setTimeout(open, 1500);
}

// ---------- the rook looks in ----------
function peek() {
  const el = document.createElement('button');
  el.className = 'peek';
  el.type = 'button';
  el.tabIndex = -1;
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  const say = ['nope.', 'too slow.', 'i saw that.', 'boo.'];
  let i = 0;
  let out = 0;
  const hide = () => el.classList.remove('is-on');
  el.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    hide();
    ui.toast(say[i++ % say.length], 1300);
    sound.boing(80, 0.6);
    find('peek');
  });
  const show = () => {
    if (!document.hidden && scrollY > innerHeight * 0.6) {
      el.style.top = 24 + Math.random() * 44 + '%';
      el.classList.add('is-on');
      clearTimeout(out);
      out = setTimeout(hide, 2600);
    }
    setTimeout(show, 24000 + Math.random() * 20000);
  };
  setTimeout(show, q.get('peek') ? 1500 : 17000);
}

// ---------- the tab ----------
function tab() {
  const title = document.title;
  const lines = ['come back.', 'it’s dark in here.', 'the rook is crying.', 'fine. be like that.'];
  let t = 0;
  document.addEventListener('visibilitychange', () => {
    clearInterval(t);
    if (!document.hidden) {
      document.title = title;
      return;
    }
    let i = 0;
    document.title = lines[0];
    t = setInterval(() => (document.title = lines[++i % lines.length]), 2400);
  });
}

export function initPranks() {
  tab();
  if (env.reduced) return;
  if (!env.reel || q.get('fly')) fly();
  if (!env.reel || q.get('limit')) limit();
  if (!env.reel || q.get('peek')) peek();
}

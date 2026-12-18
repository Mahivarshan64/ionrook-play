// Secrets (38, 39, 40), for replay value.
// 38 Konami code (phone: tap the IONROOK name 7 times): every letter on
//    screen becomes a bouncing ball for 10 seconds, then they fly home.
// 39 Leave it alone for 20 seconds: the letters fall asleep, droop and
//    snore. Any move wakes them with a jolt.
// 40 Three hard shakes in a row: earthquake. The page shakes and
//    everything falls, then climbs back.

import { env } from './env.js';
import { on } from './input.js';
import { sound } from './sound.js';
import { ui } from './ui.js';
import { find } from './finds.js';
import { manager } from './chapters.js';
import { addFx, theme } from '../fx/canvas.js';

const rand = (a, b) => a + Math.random() * (b - a);
const activeSection = () => manager.section(manager.active);

// ---------------------------------------------------------------- 38 balls
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
const TEXT_HOSTS =
  '.headline, .bub, .rope-word, .slime-word, .hint-main, .end-line, .end-mark, .end-tag, .end-score, .bad-end, .press-hint, .popup b, .modal-title, .form-label, .loader-pct, .popup-score';
let balling = false;

function visibleGlyphs(limit) {
  const out = [];
  const hosts = [...document.querySelectorAll(TEXT_HOSTS)].filter((h) => {
    const r = h.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight && r.width > 0 && getComputedStyle(h).visibility !== 'hidden';
  });
  const range = document.createRange();
  for (const host of hosts) {
    const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const el = node.parentElement;
      if (el.closest('.is-gone, .is-loose, [hidden]')) continue;
      const cs = getComputedStyle(el);
      for (let i = 0; i < node.length; i++) {
        const ch = node.data[i];
        if (!ch.trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (r.width < 2 || r.bottom < 0 || r.top > innerHeight) continue;
        out.push({ ch, x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height, family: cs.fontFamily, style: cs.fontStyle, host });
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

function balls() {
  if (balling) return;
  const glyphs = visibleGlyphs(env.breakpoint === 'phone' ? 60 : 120);
  if (!glyphs.length) return;
  balling = true;
  find('cheat');
  sound.boing(160, 0.8);
  const hosts = new Set(glyphs.map((g) => g.host));
  hosts.forEach((h) => (h.style.visibility = 'hidden'));
  const bs = glyphs.map((g) => {
    const r = Math.max(10, Math.min(56, g.h * 0.42));
    return { ...g, r, hx: g.x, hy: g.y, vx: rand(-500, 500), vy: rand(-900, -300), home: 0 };
  });
  const LIFE = 10;
  let t = 0;
  const kick = (e) => {
    for (const b of bs) {
      if (Math.hypot(b.x - e.clientX, b.y - e.clientY) < b.r + 20) {
        b.vx += (b.x - e.clientX) * 30 + rand(-200, 200);
        b.vy -= 900;
        sound.boing(b.r * 4, 0.5);
      }
    }
  };
  const offKick = on('down', kick);
  addFx({
    update(dt) {
      t += dt;
      if (t < LIFE && !env.reduced) {
        for (const b of bs) {
          b.vy += 1800 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.y + b.r > innerHeight) {
            b.y = innerHeight - b.r;
            if (b.vy > 300) sound.tick(b.r * 3);
            b.vy *= -0.82;
            b.vx *= 0.98;
          }
          if (b.y - b.r < 0) {
            b.y = b.r;
            b.vy = Math.abs(b.vy) * 0.8;
          }
          if (b.x - b.r < 0 || b.x + b.r > innerWidth) {
            b.x = Math.max(b.r, Math.min(innerWidth - b.r, b.x));
            b.vx *= -0.85;
          }
        }
        // balls push each other apart (n <= 120, so pairs are cheap)
        for (let i = 0; i < bs.length; i++) {
          for (let j = i + 1; j < bs.length; j++) {
            const a = bs[i];
            const c = bs[j];
            const dx = c.x - a.x;
            const dy = c.y - a.y;
            const d = Math.hypot(dx, dy);
            const min = a.r + c.r;
            if (d > 0 && d < min) {
              const nx = dx / d;
              const ny = dy / d;
              const push = (min - d) / 2;
              a.x -= nx * push;
              a.y -= ny * push;
              c.x += nx * push;
              c.y += ny * push;
              const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
              if (rel < 0) {
                a.vx += rel * nx * 0.9;
                a.vy += rel * ny * 0.9;
                c.vx -= rel * nx * 0.9;
                c.vy -= rel * ny * 0.9;
              }
            }
          }
        }
        return true;
      }
      // fly home (reduced motion: straight away, no flight)
      const k = env.reduced ? 1 : 1 - Math.exp(-dt * 7);
      let done = true;
      for (const b of bs) {
        b.x += (b.hx - b.x) * k;
        b.y += (b.hy - b.y) * k;
        if (Math.hypot(b.hx - b.x, b.hy - b.y) > 1) done = false;
      }
      if (done || t > LIFE + 2 || (env.reduced && t > LIFE)) {
        hosts.forEach((h) => (h.style.visibility = ''));
        offKick();
        balling = false;
        return false;
      }
      return true;
    },
    draw(ctx) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const b of bs) {
        ctx.fillStyle = theme.accent;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.bg;
        ctx.font = `${b.style} 800 ${Math.round(b.r * 1.2)}px ${b.family}`;
        ctx.fillText(b.ch, b.x, b.y + b.r * 0.06);
      }
    },
  });
}

function initCheat() {
  let i = 0;
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    i = k === KONAMI[i] ? i + 1 : k === KONAMI[0] ? 1 : 0;
    if (i === KONAMI.length) {
      i = 0;
      balls();
    }
  });
  // phone: tap the IONROOK name seven times
  let taps = [];
  document.querySelectorAll('.end-mark').forEach((mark) =>
    mark.addEventListener('pointerdown', () => {
      const now = performance.now();
      taps = taps.filter((t) => now - t < 3000);
      taps.push(now);
      sound.tick(40 + taps.length * 6);
      if (taps.length >= 7) {
        taps = [];
        balls();
      }
    })
  );
}

// ---------------------------------------------------------------- 39 sleep
const IDLE_MS = 20000;
let lastAct = performance.now();
let asleep = null; // {section, stop}

function fallAsleep() {
  const section = activeSection();
  if (!section || document.hidden) return;
  const head = section.querySelector('.headline');
  section.classList.add('is-asleep');
  let alive = true;
  let t = 0;
  let next = 0.4;
  const zs = [];
  if (!env.reduced) {
    addFx({
      update(dt) {
        t += dt;
        if (alive && t > next) {
          next = t + 0.9;
          const r = head?.getBoundingClientRect();
          const onScreen = r && r.bottom > 40 && r.top < innerHeight - 40;
          zs.push({
            x: onScreen ? Math.min(innerWidth * 0.8, r.right - 20) : innerWidth * 0.7, // headlines can bleed off the edge
            y: onScreen ? Math.max(60, r.top + 10) : innerHeight * 0.45,
            t: 0,
            s: rand(16, 30),
          });
          if (zs.length % 3 === 1) sound.snore();
        }
        for (const z of zs) z.t += dt;
        while (zs.length && zs[0].t > 2.6) zs.shift();
        return alive || zs.length > 0;
      },
      draw(ctx) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const z of zs) {
          const k = z.t / 2.6;
          ctx.globalAlpha = Math.min(1, z.t * 3) * (1 - k);
          ctx.fillStyle = theme.accent;
          ctx.font = `700 ${Math.round(z.s * (0.7 + k * 0.8))}px "Shantell Sans", sans-serif`;
          ctx.fillText('z', z.x + Math.sin(z.t * 3) * 10 + k * 30, z.y - k * 90);
        }
        ctx.globalAlpha = 1;
      },
    });
  }
  asleep = {
    section,
    since: performance.now(),
    stop() {
      alive = false;
    },
  };
}

function wakeUp() {
  const { section, since, stop } = asleep;
  asleep = null;
  stop();
  section.classList.remove('is-asleep');
  if (performance.now() - since < 800) return; // barely dozed
  if (!env.reduced) {
    section.classList.add('is-waking');
    setTimeout(() => section.classList.remove('is-waking'), 520);
  }
  sound.thud(160, 0.6);
  find('sleep');
}

function initSleep() {
  const act = () => {
    lastAct = performance.now();
    if (asleep) wakeUp();
  };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((t) =>
    addEventListener(t, act, { passive: true, capture: true })
  );
  document.addEventListener('visibilitychange', () => !document.hidden && act());
  setInterval(() => {
    if (!asleep && !balling && !document.hidden && performance.now() - lastAct > IDLE_MS) fallAsleep();
  }, 1000);
}

// ---------------------------------------------------------------- 40 quake
const PHYSICS = new Set(['gravity', 'chaos', 'world']);
const FALLERS =
  '.hint, .bub, .popup, .modal, .form-card, .cookie, .loader-ring, .end-line, .end-brand, .end-actions, .end-score, .bad-end, .press-hint, .big-red, .arrival-count';
let quaking = false;

function quake() {
  if (quaking) return;
  quaking = true;
  find('quake');
  const id = manager.active;
  const section = activeSection();
  if (env.reduced) {
    ui.toast('earthquake. we skipped the shaking.');
    setTimeout(() => (quaking = false), 2000);
    return;
  }
  sound.thud(260, 1);
  sound.whoosh(0.6, false);
  document.documentElement.classList.add('is-quake');
  // physics chapters really drop their letters; everything else falls by CSS
  if (PHYSICS.has(id)) manager.instance(id)?.keyboard?.();
  const sel = PHYSICS.has(id) ? FALLERS : FALLERS + ', .headline .ltr';
  let n = 0;
  section?.querySelectorAll(sel).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    el.style.setProperty('--qy', Math.max(0, innerHeight - r.bottom - 6).toFixed(0) + 'px');
    el.style.setProperty('--qr', rand(-28, 28).toFixed(1) + 'deg');
    el.style.setProperty('--qd', rand(0, 0.25).toFixed(2) + 's');
    el.classList.add('is-falling');
    n++;
  });
  ui.broke(Math.max(1, Math.round(n / 3)));
  setTimeout(() => document.documentElement.classList.remove('is-quake'), 1300);
  setTimeout(() => {
    section?.querySelectorAll('.is-falling').forEach((el) => el.classList.remove('is-falling'));
    quaking = false;
  }, 3600);
}

function initQuake() {
  let shakes = [];
  on('shake', () => {
    const now = performance.now();
    shakes = shakes.filter((t) => now - t < 4000);
    shakes.push(now);
    if (shakes.length >= 3) {
      shakes = [];
      quake();
    }
  });
}

export function initSecrets() {
  initCheat();
  initSleep();
  initQuake();
}

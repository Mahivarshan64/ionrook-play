// 5. CHAOS (15, 16, 20, 21, 22)
// Double click / double tap: the word explodes and slowly regathers.
// Long-press: it melts (Climate Crisis YEAR axis 1979 -> 2048, plus goo).
// Shake the mouse or the phone: everything scatters.
// Type (phone: the "type" button): your letters rain into the pile.
// Scroll warp (22) is global, see fx/warp.js.

import Matter from 'matter-js';
import { headline, axes } from '../core/letters.js';
import { createRig } from '../core/physics.js';
import { input, on, motion, requestMotion } from '../core/input.js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { wake } from '../core/loop.js';
import { burst } from '../fx/particles.js';
import { gooFilter } from '../fx/goo.js';
import { find } from '../core/finds.js';

const { Bodies, Body } = Matter;
const YEAR_COLD = 1979;
const YEAR_HOT = 2048;
const MELT_HOLD = 520;

export default function create(section) {
  const head = headline(section, { fill: 0.92, maxVh: 0.2 });
  const { letters } = head;
  const typeBtn = section.querySelector('.type-btn');
  const tiltBtn = section.querySelector('.tilt-btn');
  const field = section.querySelector('.type-input');

  // typed letters live in their own layer, absolutely placed by their bodies
  const layer = document.createElement('div');
  layer.className = 'typed';
  layer.setAttribute('aria-hidden', 'true');
  section.appendChild(layer);
  const typed = []; // {el, body, w, h, born}
  let dropX = null; // the object layer can aim typed letters (at the rook)
  let typedCount = 0;

  const rig = createRig(section, letters, {
    gravity: 2.2,
    restitution: 0.22,
    friction: 0.5,
    density: 0.004,
    rebuildMs: 4200,
    returnSpring: { k: 55, d: 10 }, // "slowly regathers"
    onRebuild: clearTyped,
  });

  let active = false;
  let melt = { year: YEAR_COLD, v: 0, target: YEAR_COLD, counted: false };
  let press = null;
  let lastTap = { t: 0, x: 0, y: 0 };

  const localXY = (x, y) => {
    const r = section.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };

  // ---------- explode (15) ----------
  function explode(p) {
    find('explode');
    let n = 0;
    for (const l of letters) {
      const dx = l.hx - p.x;
      const dy = l.hy - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = 26 + Math.random() * 14;
      if (l.state === 'loose') {
        Body.setVelocity(l.body, { x: (dx / d) * f, y: (dy / d) * f - 10 });
      } else if (rig.loosen(l, { vx: (dx / d) * f, vy: (dy / d) * f - 12, spin: (Math.random() - 0.5) * 0.6 })) n++;
    }
    for (const t of typed) Body.setVelocity(t.body, { x: (Math.random() - 0.5) * 40, y: -20 - Math.random() * 12 });
    const r = section.getBoundingClientRect();
    burst(r.left + p.x, r.top + p.y, { count: 34, speed: 900, size: 8 });
    sound.pop(200);
    sound.whoosh(0.3, false);
    rig.poke();
    wake();
    return n;
  }

  // ---------- shake (20) ----------
  function scatter() {
    if (!active) return;
    find('shake');
    for (const l of letters) {
      const vx = (Math.random() - 0.5) * 46;
      const vy = -14 - Math.random() * 22;
      if (l.state === 'loose') Body.setVelocity(l.body, { x: vx, y: vy });
      else rig.loosen(l, { vx, vy, spin: (Math.random() - 0.5) * 0.8 });
    }
    for (const t of typed) Body.setVelocity(t.body, { x: (Math.random() - 0.5) * 46, y: -18 - Math.random() * 18 });
    sound.whoosh(0.4, true);
    rig.poke();
    wake();
  }
  on('shake', scatter);

  // ---------- melt (16) ----------
  function startMelt() {
    melt.target = YEAR_HOT;
    find('melt');
    head.el.style.filter = env.reduced ? '' : gooFilter();
    sound.melt();
    if (!melt.counted) {
      melt.counted = true;
      ui.broke(letters.filter((l) => l.state === 'home').length);
    }
    letters.forEach((l) => l.el.classList.add('is-hot'));
    wake();
  }
  function stopMelt() {
    if (melt.target !== YEAR_HOT) return;
    melt.target = YEAR_COLD;
    setTimeout(() => {
      if (melt.target === YEAR_COLD) ui.toast('fixed it. again.');
    }, 1400);
  }

  // ---------- pointer: double tap explodes, long press melts ----------
  section.addEventListener('pointerdown', (e) => {
    if (!active || e.button > 0 || e.propGrab || e.target.closest('button, input')) return;
    const p = localXY(e.clientX, e.clientY);
    const now = performance.now();
    if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 40) {
      lastTap.t = 0;
      e.playClaimed = true;
      explode(p);
      return;
    }
    lastTap = { t: now, x: p.x, y: p.y };
    const onWord = !!e.target.closest('.headline');
    if (onWord) e.playClaimed = true;
    press = { p, t: now, onWord, id: e.pointerId };
  });
  const release = () => {
    press = null;
    stopMelt();
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // ---------- typing (21) ----------
  function spawn(ch) {
    if (!active || !/^[a-z0-9]$/i.test(ch)) return;
    const cap = env.bodyCap - letters.length;
    while (typed.length >= Math.max(6, cap)) removeTyped(typed[0]);
    const size = Math.max(30, (letters[0]?.size || 120) * 0.42);
    const el = document.createElement('span');
    el.className = 'typed-ltr';
    el.textContent = ch.toUpperCase();
    el.style.fontSize = size + 'px';
    layer.appendChild(el);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const W = section.clientWidth;
    const x = dropX ? dropX() : W * 0.15 + Math.random() * W * 0.7;
    const y = section.clientHeight * 0.1;
    const body = Bodies.rectangle(x, y, w * 0.9, h * 0.85, {
      chamfer: { radius: 4 },
      restitution: 0.25,
      friction: 0.5,
      density: 0.004,
      label: 'typed',
    });
    Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.3);
    rig.addExtra(body);
    typed.push({ el, body, w, h });
    if (++typedCount >= 3) find('type');
    sound.tick(size);
    wake();
  }
  function removeTyped(t) {
    rig.removeExtra(t.body);
    t.el.remove();
    typed.splice(typed.indexOf(t), 1);
  }
  function clearTyped() {
    for (const t of [...typed]) {
      rig.removeExtra(t.body);
      const el = t.el;
      el.style.transition = 'opacity 400ms, transform 400ms';
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 420);
    }
    typed.length = 0;
  }

  window.addEventListener('keydown', (e) => {
    if (!active || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (document.activeElement === field) return; // handled by input event
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    if (e.key.length === 1 && /[a-z0-9]/i.test(e.key)) spawn(e.key);
  });
  field.addEventListener('input', () => {
    for (const ch of field.value) spawn(ch);
    field.value = '';
  });
  typeBtn.addEventListener('click', () => {
    if (document.activeElement === field) field.blur();
    else field.focus({ preventScroll: true });
  });
  field.addEventListener('focus', () => typeBtn.setAttribute('aria-pressed', 'true'));
  field.addEventListener('blur', () => typeBtn.setAttribute('aria-pressed', 'false'));
  typeBtn.setAttribute('aria-pressed', 'false');

  // iOS hides device motion behind a permission prompt
  if (motion.needsPermission && env.touch) {
    tiltBtn.hidden = false;
    tiltBtn.addEventListener('click', async () => {
      const ok = await requestMotion();
      tiltBtn.hidden = ok;
    });
  }

  return {
    rig,
    setDropX(fn) {
      dropX = fn;
    },
    letters: head.letters,
    activate() {
      active = true;
    },
    keyboard() {
      const cx = letters.reduce((s, l) => s + l.hx, 0) / letters.length;
      const cy = letters.reduce((s, l) => s + l.hy, 0) / letters.length;
      explode({ x: cx, y: cy + 30 });
    },
    deactivate() {
      active = false;
      rig.setCursor(null, false);
      release();
      field.blur();
    },
    update(dt, now) {
      // long press on the word melts it
      if (press && press.onWord && melt.target !== YEAR_HOT) {
        const p = localXY(input.x, input.y);
        if (Math.hypot(p.x - press.p.x, p.y - press.p.y) > 14) press.onWord = false;
        else if (now - press.t > MELT_HOLD) startMelt();
      }
      // YEAR axis spring (slow and gooey on the way down, slower refreeze)
      const k = melt.target === YEAR_HOT ? 6 : 3;
      const prev = melt.year;
      if (env.reduced) melt.year = melt.target;
      else {
        melt.v += (melt.target - melt.year) * k * dt - melt.v * 3.2 * dt;
        melt.year += melt.v * dt * 4;
        melt.year = Math.max(YEAR_COLD, Math.min(YEAR_HOT, melt.year));
      }
      const heat = (melt.year - YEAR_COLD) / (YEAR_HOT - YEAR_COLD);
      for (const l of letters) axes(l, { YEAR: melt.year });
      if (heat > 0.01) {
        // droop: the word sags and stretches as it melts
        head.el.style.transform = `translateY(${(heat * 18).toFixed(1)}px) scaleY(${(1 + heat * 0.18).toFixed(3)})`;
      } else if (head.el.style.transform) {
        head.el.style.transform = '';
        head.el.style.filter = '';
        melt.counted = false;
        letters.forEach((l) => l.state === 'home' && l.el.classList.remove('is-hot'));
      }

      const r = section.getBoundingClientRect();
      const p = { x: input.x - r.left, y: input.y - r.top };
      const live = active && (env.touch ? input.down : input.present) && input.y >= r.top && input.y <= r.bottom;
      rig.setCursor(p, live && rig.looseCount > 0);
      const busy = rig.step(dt);

      for (const t of typed) {
        const b = t.body;
        t.el.style.transform = `translate3d(${(b.position.x - t.w / 2).toFixed(1)}px,${(b.position.y - t.h / 2).toFixed(1)}px,0) rotate(${b.angle.toFixed(3)}rad)`;
      }
      return busy || Math.abs(melt.year - prev) > 0.01 || heat > 0.01 || !!press;
    },
    resize(reason) {
      if (reason === 'viewport') return;
      head.layout();
      clearTyped();
      rig.resize();
    },
    reset() {
      clearTyped();
      rig.resize();
      melt = { year: YEAR_COLD, v: 0, target: YEAR_COLD, counted: false };
    },
  };
}

// BAD WEBSITE: the worst volume control ever shipped. The knob is a ball and
// the bar is a see-saw. Tilt it and hope. It really does set the volume.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { input } from '../core/input.js';
import { stageCanvas, palette, gesture, clamp } from './kit.js';
import { mix, shine, floorShadow } from './gloss.js';

export default function volume(el) {
  const canvas = el.querySelector('canvas');
  const out = el.querySelector('.vol-num');
  const say = el.querySelector('.vol-say');
  const horn = el.querySelector('.vol-horn');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  let a = 0; // tilt
  let va = 0;
  let x = 0; // ball along the bar, -1 to 1
  let v = 0;
  let roll = 0;
  let held = null;
  let off = false; // rolled clean off the end
  let drop = { y: 0, v: 0 };
  let shown = -1;
  let fell = 0;
  let calm = 0;
  let L = 200;

  const pivot = () => ({ x: cv.w / 2, y: cv.h * 0.5 });
  gesture(canvas, {
    down(p) {
      const c = pivot();
      if (Math.abs(p.y - c.y) > cv.h * 0.42) return false;
      held = p;
      return true;
    },
    move(p) {
      held = p;
    },
    up() {
      held = null;
    },
  });
  el.tabIndex = 0;
  el.setAttribute('aria-label', 'Volume. Arrow keys tilt the bar.');
  el.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') va -= 1.6;
    else if (e.key === 'ArrowRight') va += 1.6;
    else return;
    e.preventDefault();
  });
  horn.addEventListener('click', () => {
    sound.horn();
    find('horn');
    ui.broke(1);
    if (!env.reduced) document.querySelector('main').animate([{ translate: '0 0' }, { translate: '-6px 3px' }, { translate: '5px -4px' }, { translate: '-3px 2px' }, { translate: '0 0' }], { duration: 420 });
  });

  function step(dt) {
    const c = pivot();
    if (held) {
      const side = clamp((held.x - c.x) / (L * 0.5), -1, 1);
      const want = clamp((held.y - c.y) / (L * 0.4), -1, 1) * 0.42 * (Math.abs(side) < 0.15 ? 0 : Math.sign(side));
      va += (want - a) * 60 * dt - va * 9 * dt;
    } else va += -a * 7 * dt - va * 1.4 * dt - x * -0.9 * dt;
    a = clamp(a + va * dt, -0.5, 0.5);
    if (off) {
      drop.v += 1900 * dt;
      drop.y += drop.v * dt;
      if (drop.y > cv.h) {
        off = false;
        x = 0;
        v = (Math.random() - 0.5) * 0.4;
        drop = { y: 0, v: 0 };
        sound.pop(60);
      }
      return;
    }
    v += Math.sin(a) * 5.2 * dt - v * 0.32 * dt;
    x += v * dt;
    roll += v * dt * 9;
    if (Math.abs(x) > 1.06) {
      off = true;
      fell++;
      sound.whoosh(0.3, false);
      ui.broke(1);
      say.textContent = ['it fell off. the volume, i mean.', 'again. steady hands.', 'you had one job.', 'some people just live with it.'][(fell - 1) % 4];
    }
  }
  function draw() {
    cv.clear();
    const c = pivot();
    L = Math.min(cv.w * 0.78, 560);
    const R = clamp(L * 0.055, 15, 26);
    floorShadow(ctx, c.x, c.y + 96, L * 0.4, 13, 0.3);
    // the stand
    const st = ctx.createLinearGradient(c.x - 36, 0, c.x + 36, 0);
    st.addColorStop(0, '#5b554c');
    st.addColorStop(0.35, '#2a2620');
    st.addColorStop(1, '#0e0c0a');
    ctx.fillStyle = st;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x + 38, c.y + 94);
    ctx.lineTo(c.x - 38, c.y + 94);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(a);
    const bar = (w, fill, y = 0, h = 14) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-L / 2, y - h / 2, w, h, h / 2) : ctx.rect(-L / 2, y - h / 2, w, h);
      ctx.fill();
    };
    bar(L, '#8f877b', 4);
    bar(L, '#d6cfc3');
    const lv = clamp((x + 1) / 2, 0, 1);
    if (!off) bar(Math.max(14, L * lv), col.accent);
    bar(L * 0.985, 'rgba(255,255,255,0.4)', -4, 3);
    ctx.restore();
    // the ball
    const bx = c.x + Math.cos(a) * x * (L / 2) + Math.sin(a) * (R + 5);
    const by = c.y + Math.sin(a) * x * (L / 2) - Math.cos(a) * (R + 5) + drop.y;
    const g = ctx.createRadialGradient(bx - R * 0.35, by - R * 0.45, R * 0.05, bx, by, R * 1.05);
    g.addColorStop(0, mix(col.accent, '#ffffff', 0.6));
    g.addColorStop(0.45, col.accent);
    g.addColorStop(1, mix(col.accent, '#2a0d00', 0.6));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(bx, by, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(42,13,0,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(bx, by, R * Math.abs(Math.cos(roll)), R * 0.98, 0, 0, Math.PI * 2);
    ctx.stroke();
    shine(ctx, bx - R * 0.34, by - R * 0.42, R * 0.3, R * 0.17, -0.6, 0.9);
    const n = off ? 0 : Math.round(lv * 100);
    if (n !== shown) {
      shown = n;
      out.textContent = n + '%';
      sound.level(n / 100);
      if (Math.abs(v) > 0.05) sound.tick(260 - n * 2.4);
    }
  }
  return {
    activate() {
      cv.fit();
      col = palette(el);
      if (Math.abs(v) < 0.01 && Math.abs(x) < 0.01) v = 0.35;
      draw();
    },
    // never leave anyone stuck with silence once they've scrolled on
    deactivate() {
      held = null;
      sound.level(0.8);
      shown = -1;
    },
    resize() {
      cv.fit();
      draw();
    },
    update(dt) {
      if (!cv.w) cv.fit();
      const n = Math.ceil(dt / (1 / 120));
      for (let i = 0; i < n; i++) step(dt / n);
      draw();
      // hold it between 48 and 52 for three seconds
      calm = !off && shown >= 45 && shown <= 55 && input.present ? calm + dt : 0;
      if (calm > 3) {
        calm = -999;
        find('balance');
        sound.cheer();
        say.textContent = 'fifty percent. nobody has ever done that.';
      }
      return true;
    },
    reset() {
      x = v = a = va = 0;
      off = false;
    },
  };
}

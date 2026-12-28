// RUBBER tray: a slingshot with the rook in the pouch. Pull it back (dots
// show where it will go), let go, and the band fires it across at the target.
// Hit the target and it reels. The rook comes back to the pouch on its own.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { Spring } from '../core/spring.js';
import { stageCanvas, palette, gesture, clamp } from './kit.js';
import { mix, shine, floorShadow } from './gloss.js';

const ROOK_RATIO = 466 / 768; // width / height of the rook art
const DOTS = 18;

export default function sling(el) {
  const canvas = el.querySelector('canvas');
  const cv = stageCanvas(canvas);
  const { ctx } = cv;
  let col = palette(el);
  const art = new Image();
  art.decoding = 'async';
  art.src = '/objects/rook.webp';
  art.onload = () => {
    bake();
    draw();
  };
  // the rook is dark art: on an Ink page it gets a Bone outline, baked once
  let baked = null;
  function bake() {
    if (!art.complete || !art.naturalWidth || !rookH) return;
    const pad = 3;
    const hh = Math.round(rookH * cv.dpr);
    const ww = Math.round(hh * ROOK_RATIO);
    const o = Math.max(2, Math.round(1.6 * cv.dpr));
    const c = document.createElement('canvas');
    c.width = ww + (pad + o) * 2;
    c.height = hh + (pad + o) * 2;
    const x = c.getContext('2d');
    // outline: the art stamped around a ring in the text colour
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      x.drawImage(art, pad + o + Math.cos(a) * o, pad + o + Math.sin(a) * o, ww, hh);
    }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = col.fg;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-over';
    x.drawImage(art, pad + o, pad + o, ww, hh);
    baked = { c, s: 1 / cv.dpr };
  }

  // layout (CSS px)
  let ground = 0;
  let fork = { x: 0, y: 0, gap: 0, h: 0 }; // fork centre between the prong tips
  let rest = { x: 0, y: 0 };
  let pullMax = 100;
  let g = 1400;
  let k = 8; // launch speed per px of pull
  let rookH = 60;
  let target = { x: 0, y: 0, r: 40 };
  const reel = new Spring(0, { k: 90, d: 7 }); // the target's tilt after a hit
  let flash = 0;

  // the rook: in the pouch, held, flying, landed
  let state = 'rest'; // rest | pull | fly | down
  const rook = { x: 0, y: 0, vx: 0, vy: 0, a: 0, va: 0 };
  let timer = 0;
  let hitThisShot = false;
  let grabOff = { x: 0, y: 0 };

  function layout() {
    cv.fit();
    col = palette(el);
    const { w, h } = cv;
    ground = h - 18;
    rookH = clamp(h * 0.21, 52, 104);
    fork = { x: w * (w < 520 ? 0.2 : 0.18), y: ground - clamp(h * 0.36, 90, 170), gap: rookH * 1.05, h: 0 };
    fork.h = ground - fork.y;
    rest = { x: fork.x, y: fork.y + rookH * 0.1 };
    pullMax = clamp(Math.min(w, h) * 0.3, 70, 150);
    g = 1500 * (h / 440);
    // full pull at 45 degrees carries well past the target
    target = { x: w * (w < 520 ? 0.8 : 0.82), y: ground - clamp(h * 0.42, 110, 200), r: clamp(Math.min(w, h) * 0.15, 40, 78) };
    // a three-quarter pull at 45 degrees lands on the target; more overshoots
    const aim = aimPull();
    const lx = rest.x - aim * Math.SQRT1_2;
    const ly = rest.y + aim * Math.SQRT1_2;
    const dx = target.x - lx;
    const dy = ly - target.y;
    k = Math.sqrt((g * dx * dx) / Math.max(dx * 0.2, dx - dy)) / aim;
    if (state === 'rest' || state === 'pull') home();
    bake();
  }
  const aimPull = () => pullMax * 0.75;
  function home() {
    state = 'rest';
    rook.x = rest.x;
    rook.y = rest.y;
    rook.vx = rook.vy = rook.va = 0;
    rook.a = 0;
  }

  // ---------- flight ----------
  function launch() {
    const px = rest.x - rook.x;
    const py = rest.y - rook.y;
    const d = Math.hypot(px, py);
    if (d < 18) {
      // not enough pull: it drops back into the pouch
      home();
      sound.tick(40);
      return;
    }
    state = 'fly';
    hitThisShot = false;
    rook.vx = px * k;
    rook.vy = py * k;
    rook.va = clamp(px * 0.08, -8, 8);
    find('launch');
    sound.boing(70 + d * 0.3, 0.9);
    sound.whoosh(0.5, true);
    if (env.reduced) {
      // no flight to watch: run it out at once and show where it ended
      for (let i = 0; i < 600 && state === 'fly'; i++) fly(1 / 120);
      rook.a = 0;
    }
  }
  function fly(dt) {
    rook.vy += g * dt;
    rook.x += rook.vx * dt;
    rook.y += rook.vy * dt;
    rook.a += rook.va * dt;
    // the target: a disc on a pole
    const rr = rookH * 0.36;
    if (!hitThisShot && Math.hypot(rook.x - target.x, rook.y - target.y) < target.r + rr) {
      hitThisShot = true;
      find('bullseye');
      ui.broke(1);
      sound.thud(70, 0.9);
      sound.chime();
      flash = 1;
      reel.v += clamp(rook.vx * 0.012, 2, 14);
      // bounce off the face of the target
      const nx = (rook.x - target.x) / (target.r + rr);
      const ny = (rook.y - target.y) / (target.r + rr);
      const dot = rook.vx * nx + rook.vy * ny;
      if (dot < 0) {
        rook.vx -= 1.6 * dot * nx;
        rook.vy -= 1.6 * dot * ny;
      }
      rook.vx *= 0.5;
      rook.va = -rook.va - 6;
    }
    // ground
    const foot = ground - rookH * 0.5;
    if (rook.y > foot) {
      rook.y = foot;
      if (Math.abs(rook.vy) > 160) {
        sound.thud(90, clamp(rook.vy / 1600, 0.2, 0.7));
        rook.vy *= -0.32;
        rook.vx *= 0.6;
        rook.va *= 0.5;
      } else {
        rook.vy = 0;
        rook.vx *= 0.8;
        rook.va = 0;
        rook.a *= 0.8;
        if (Math.abs(rook.vx) < 20) {
          state = 'down';
          timer = 1.4;
        }
      }
    }
    // off the stage: count it as down
    if (rook.x > cv.w + rookH * 2 || rook.x < -rookH * 2 || rook.y < -cv.h * 3) {
      state = 'down';
      timer = 0.9;
    }
  }

  // ---------- input ----------
  gesture(canvas, {
    down(p) {
      if (state !== 'rest') return false;
      if (Math.hypot(p.x - rook.x, p.y - rook.y) > rookH * 0.9) return false;
      state = 'pull';
      grabOff = { x: rook.x - p.x, y: rook.y - p.y };
      sound.squeak(0.25);
      return true;
    },
    move(p) {
      if (state !== 'pull') return;
      let dx = p.x + grabOff.x - rest.x;
      let dy = p.y + grabOff.y - rest.y;
      const d = Math.hypot(dx, dy);
      if (d > pullMax) {
        dx *= pullMax / d;
        dy *= pullMax / d;
      }
      rook.x = rest.x + dx;
      rook.y = Math.min(rest.y + dy, ground - rookH * 0.5);
      if (d > 12) sound.squeak(Math.min(1, d / pullMax) * 0.6);
    },
    up() {
      if (state === 'pull') launch();
    },
  });

  // keyboard: Enter fires a shot aimed at the target
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', 'Slingshot with the rook. Press Enter to fire it at the target.');
  el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target === el && state === 'rest') {
      e.preventDefault();
      // pull straight back-and-down at 45 degrees, by the amount that lands on the target
      const pull = aimPull();
      rook.x = rest.x - pull * Math.SQRT1_2;
      rook.y = rest.y + pull * Math.SQRT1_2;
      launch();
    }
  });

  // ---------- drawing ----------
  function drawRook(x, y, a) {
    const hh = rookH;
    const ww = hh * ROOK_RATIO;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    if (baked) {
      const bw = baked.c.width * baked.s;
      const bh = baked.c.height * baked.s;
      ctx.drawImage(baked.c, -bw / 2, -bh / 2, bw, bh);
    } else if (art.complete && art.naturalWidth) ctx.drawImage(art, -ww / 2, -hh / 2, ww, hh);
    else {
      ctx.fillStyle = col.fg;
      ctx.fillRect(-ww / 2, -hh / 2, ww, hh);
    }
    ctx.restore();
  }
  function trajectory() {
    const px = rest.x - rook.x;
    const py = rest.y - rook.y;
    if (Math.hypot(px, py) < 18) return;
    let x = rook.x;
    let y = rook.y;
    let vx = px * k;
    let vy = py * k;
    const step = 0.055;
    ctx.fillStyle = col.accent;
    for (let i = 1; i <= DOTS; i++) {
      vy += g * step;
      x += vx * step;
      y += vy * step;
      if (y > ground) break;
      ctx.globalAlpha = 1 - i / (DOTS + 2);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, 4.5 - i * 0.18), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function band(fromX, toX, toY) {
    const w = Math.max(6, rookH * 0.12);
    ctx.lineCap = 'round';
    for (const [c, k, o] of [[mix(col.accent, '#3a0018', 0.45), 1, 1.5], [col.accent, 0.82, 0], ['rgba(255,255,255,0.55)', 0.2, -w * 0.22]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w * k;
      ctx.beginPath();
      ctx.moveTo(fromX, fork.y + o);
      ctx.lineTo(toX, toY + o);
      ctx.stroke();
    }
  }
  // turned wood: a dark edge, the body, a lit side, grain
  function wood(points, w) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [c, k, o] of [['#5c3218', 1, 0], ['#a8693a', 0.8, -0.05], ['#cf9258', 0.42, -0.16], ['rgba(255,235,200,0.5)', 0.1, -0.25]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w * k;
      ctx.beginPath();
      points.forEach((q, i) => (i ? ctx.lineTo(q[0] + w * o, q[1]) : ctx.moveTo(q[0] + w * o, q[1])));
      ctx.stroke();
    }
  }
  function draw() {
    cv.clear();
    if (!cv.w) return;
    canvas.dataset.at = `${(rook.x / cv.w).toFixed(3)},${(rook.y / cv.h).toFixed(3)},${state}`;
    const lw = Math.max(12, rookH * 0.24);
    // the floor: a strip of light that fades into the dark
    const fl = ctx.createLinearGradient(0, ground, 0, cv.h);
    fl.addColorStop(0, 'rgba(237,232,223,0.3)');
    fl.addColorStop(1, 'rgba(237,232,223,0)');
    ctx.fillStyle = fl;
    ctx.fillRect(0, ground, cv.w, cv.h - ground);
    floorShadow(ctx, target.x, ground + 5, target.r * 0.8, 6, 0.9);
    floorShadow(ctx, fork.x, ground + 5, rookH * 0.6, 6, 0.9);
    wood([[target.x, ground], [target.x, target.y]], 10);
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.scale(Math.cos(clamp(reel.x * 0.12, -1.2, 1.2)), 1);
    // straw board with painted rings
    ctx.fillStyle = '#4a2a14';
    ctx.beginPath();
    ctx.arc(4, 5, target.r * 1.04, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 5; i >= 1; i--) {
      const rr = (target.r * i) / 5;
      const base = i % 2 ? col.fg : col.accent;
      const k = ctx.createRadialGradient(-target.r * 0.35, -target.r * 0.4, 0, 0, 0, target.r * 1.15);
      k.addColorStop(0, mix(base, '#ffffff', 0.4));
      k.addColorStop(0.5, base);
      k.addColorStop(1, mix(base, '#2a0d00', 0.5));
      ctx.fillStyle = k;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(42,13,0,0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    shine(ctx, -target.r * 0.42, -target.r * 0.55, target.r * 0.3, target.r * 0.14, -0.7, 0.5);
    ctx.fillStyle = flash > 0 ? '#ffffff' : '#ff2e1f';
    ctx.beginPath();
    ctx.arc(0, 0, target.r / 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // the fork: a Y in the text colour
    const L = fork.x - fork.gap / 2;
    const Rt = fork.x + fork.gap / 2;
    const joint = fork.y + fork.h * 0.45;
    // back prong
    wood([[fork.x, joint], [Rt, fork.y]], lw * 0.86);
    // pouch: back band, rook, front band
    const inPouch = state === 'rest' || state === 'pull';
    const pouch = inPouch ? { x: rook.x - (rook.x - rest.x) * 0.15, y: rook.y + rookH * 0.12 } : { x: fork.x, y: fork.y + 6 };
    band(Rt, pouch.x, pouch.y);
    if (state === 'pull') trajectory();
    drawRook(rook.x, rook.y, rook.a);
    band(L, pouch.x, pouch.y);
    // stem and front prong
    wood([[fork.x, ground], [fork.x, joint], [L, fork.y]], lw);
  }

  return {
    activate() {
      layout();
      draw();
    },
    resize() {
      layout();
      draw();
    },
    update(dt) {
      if (!cv.w) layout();
      let busy = state === 'pull';
      if (state === 'fly') {
        const n = Math.ceil(dt / (1 / 120));
        for (let i = 0; i < n && state === 'fly'; i++) fly(dt / n);
        busy = true;
      } else if (state === 'down') {
        timer -= dt;
        if (timer <= 0) {
          home();
          sound.pop(60);
        }
        busy = true;
      }
      if (!reel.idle) {
        reel.target = 0;
        reel.step(dt);
        busy = true;
      }
      if (flash > 0) {
        flash = Math.max(0, flash - dt * 2.5);
        busy = true;
      }
      draw();
      return busy;
    },
    deactivate() {
      if (state === 'pull') home();
    },
    reset() {
      home();
      reel.set(0);
      flash = 0;
      draw();
    },
  };
}

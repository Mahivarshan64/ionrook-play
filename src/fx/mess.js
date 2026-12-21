// "MY MESS": a 1080x1920 picture of the visit, drawn on a canvas in the
// browser. I BROKE {n} THINGS, found {x} of {TOTAL}, your slime (its name
// and colour) with the rook in it (gold if earned), your three newest finds
// as stickers, and the sign-off. Save it, or share it where the browser can
// share files. Nothing is uploaded anywhere.

import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find, finds, foundList, verdict, TOTAL } from '../core/finds.js';
import { modes } from '../core/chaosmode.js';
import { loadFonts } from '../core/fonts.js';

const W = 1080;
const H = 1920;
const INK = '#16130F';
const BONE = '#EDE8DF';
const COPPER = '#B5603A';
const BUTTER = '#FFD02E';
const GOLD = '#C8922E';
const ANY = '"Anybody", sans-serif';
const HAND = '"Shantell Sans", sans-serif';
const SERIF = '"Instrument Serif", Georgia, serif';

function slime() {
  try {
    return { colour: 'accent', glitter: false, name: '', ...JSON.parse(localStorage.getItem('ionrook-play-slime') || '{}') };
  } catch {
    return { colour: 'accent', glitter: false, name: '' };
  }
}

function loadImage(src) {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });
}

// a fixed random stream, so the same visit draws the same card
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

async function ready() {
  loadFonts(['anybody', 'hand', 'serif']);
  await Promise.all([
    document.fonts.load(`900 100px ${ANY}`),
    document.fonts.load(`700 100px ${HAND}`),
    document.fonts.load(`italic 100px ${SERIF}`),
  ]).catch(() => {});
  return loadImage('/objects/rook.webp');
}

// the biggest size (up to max) at which text fits the width
function fit(ctx, text, font, width, max) {
  ctx.font = font(100);
  return Math.min(max, (100 * width) / ctx.measureText(text).width);
}

function wrap(ctx, text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > width && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// the rook, tinted gold without ctx.filter (Safari): colour blend, then clip
function goldRook(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, w, h);
  x.globalCompositeOperation = 'color';
  x.fillStyle = GOLD;
  x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'overlay';
  x.fillStyle = 'rgba(255, 220, 140, 0.35)';
  x.fillRect(0, 0, w, h);
  x.globalCompositeOperation = 'destination-in';
  x.drawImage(img, 0, 0, w, h);
  return c;
}

// a Bone silhouette of the rook, drawn round it as an outline so the dark
// rook reads on Ink
function outline(img, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, w, h);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = BONE;
  x.fillRect(0, 0, w, h);
  return c;
}

function draw(rook) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const my = slime();
  // one accent: the slime's own if it's the butter one, else the brand's copper
  const accent = my.colour === 'accent' ? BUTTER : COPPER;
  const broke = ui.broken;
  const n = finds.count;
  const rand = rng(n * 977 + broke * 31 + 7);

  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  // I BROKE / {n} / THINGS
  const M = 80;
  const any = (s) => `900 ${s}px ${ANY}`;
  let y = 120;
  let s = fit(ctx, 'I BROKE', any, W - M * 2, 220);
  ctx.font = any(s);
  ctx.fillStyle = BONE;
  y += s * 0.78;
  ctx.fillText('I BROKE', M, y);
  const num = String(broke);
  s = fit(ctx, num, any, W - M * 2, 330);
  ctx.font = any(s);
  ctx.fillStyle = accent;
  y += s * 0.8 + 20;
  ctx.fillText(num, M - s * 0.03, y);
  const things = broke === 1 ? 'THING' : 'THINGS';
  s = fit(ctx, things, any, W - M * 2, 220);
  ctx.font = any(s);
  ctx.fillStyle = BONE;
  y += s * 0.78 + 20;
  ctx.fillText(things, M, y);

  // found x of TOTAL. the verdict.
  ctx.font = `700 54px ${HAND}`;
  y += 96;
  ctx.fillText(`found ${n} of ${TOTAL}.`, M, y);
  ctx.font = `400 48px ${HAND}`;
  ctx.globalAlpha = 0.85;
  for (const line of wrap(ctx, verdict(n), W - M * 2)) {
    y += 64;
    ctx.fillText(line, M, y);
  }
  ctx.globalAlpha = 1;

  // the slime, the rook in it, its name above
  // stacked down from the text: name, rook, blob (the rook stands in it)
  const RH = 220;
  const R = 175;
  const cx = W / 2;
  const nameY = y + 120;
  const cy = nameY + 30 + RH * 0.68 + R * 0.9;
  ctx.beginPath();
  const N = 48;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = R * (1 + 0.05 * Math.sin(a * 3) - 0.08 * Math.max(0, Math.sin(a)));
    pts.push([cx + Math.cos(a) * r * 1.12, cy + Math.sin(a) * r * 0.9]);
  }
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = my.colour === 'bone' ? BONE : my.colour === 'ink' ? INK : BUTTER;
  ctx.fill();
  if (my.colour === 'ink') {
    ctx.lineWidth = 6;
    ctx.strokeStyle = BONE;
    ctx.stroke();
  }
  if (my.glitter) {
    const specks = my.colour === 'accent' ? [BONE, INK] : my.colour === 'bone' ? [accent, INK] : [accent, BONE];
    for (let i = 0; i < 60; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 0.8;
      ctx.fillStyle = specks[i % 2];
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r * R * 1.1, cy + Math.sin(a) * r * R * 0.88, 3 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (rook) {
    const rh = RH;
    const rw = (rh * rook.naturalWidth) / rook.naturalHeight;
    const art = modes.gold ? goldRook(rook, Math.round(rw), rh) : rook;
    // standing in the slime: the bottom third is under the surface
    const top = cy - R * 0.9 - rh * 0.68;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - rw, top - 10, rw * 2, rh * 0.68 + 16);
    ctx.clip();
    if (!modes.gold) {
      const sil = outline(rook, Math.round(rw), rh);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.drawImage(sil, cx - rw / 2 + Math.cos(a) * 5, top + Math.sin(a) * 5, rw, rh);
      }
    }
    ctx.drawImage(art, cx - rw / 2, top, rw, rh);
    ctx.restore();
  }
  const name = my.name || 'unnamed slime';
  ctx.font = `700 52px ${HAND}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = BONE;
  ctx.fillText(name, cx, nameY);
  ctx.textAlign = 'left';

  // three stickers: the newest finds
  const newest = foundList().slice(-3).reverse();
  const stickers = newest.length ? newest : [{ n: 0, name: 'nothing yet. suspicious.' }];
  // around the slime: two stacked on the left, one on the right
  const spots = [
    { x: 50, y: cy - 170, a: -0.1 },
    { x: W - 60 - 330, y: cy - 20, a: 0.09 },
    { x: 80, y: cy + 30, a: 0.05 },
  ];
  stickers.forEach((f, i) => {
    const sp = spots[i];
    ctx.save();
    ctx.translate(sp.x + 165, sp.y);
    ctx.rotate(sp.a);
    ctx.font = `700 34px ${HAND}`;
    const lines = wrap(ctx, f.name, 290).slice(0, 3);
    const h = 70 + lines.length * 42;
    // a hard ink shadow, then the sticker
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, -165 + 8, -h / 2 + 10, 330, h, 22);
    ctx.fill();
    ctx.fillStyle = BONE;
    roundRect(ctx, -165, -h / 2, 330, h, 22);
    ctx.fill();
    ctx.fillStyle = accent === BUTTER ? INK : COPPER;
    ctx.font = `800 28px ${HAND}`;
    ctx.fillText(f.n ? `#${f.n}` : 'hm.', -140, -h / 2 + 44);
    ctx.fillStyle = INK;
    ctx.font = `700 34px ${HAND}`;
    lines.forEach((l, j) => ctx.fillText(l, -140, -h / 2 + 88 + j * 42));
    ctx.restore();
  });

  // sign-off
  ctx.fillStyle = BONE;
  ctx.font = `900 72px ${ANY}`;
  ctx.fillText('IONROOK.', M, H - 230);
  ctx.font = `italic 68px ${SERIF}`;
  ctx.fillText('We build systems that sell.', M, H - 150);
  ctx.font = `700 44px ${HAND}`;
  ctx.fillText('play.ionrook.com', M, H - 70);
  const tw = ctx.measureText('play.ionrook.com').width;
  ctx.fillStyle = accent;
  ctx.fillRect(M, H - 56, tw, 6);
  return c;
}

export function createMess() {
  const el = document.querySelector('.mess');
  const img = el.querySelector('.mess-card');
  const save = el.querySelector('.mess-save');
  const share = el.querySelector('.mess-share');
  const close = el.querySelector('.mess-close');
  let url = null;
  let file = null;
  let back = null;

  async function open(from) {
    back = from;
    const rook = await ready();
    const canvas = draw(rook);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    file = new File([blob], 'my-mess-ionrook.png', { type: 'image/png' });
    img.src = url;
    img.alt = `Your mess card: I broke ${ui.broken} things, found ${finds.count} of ${TOTAL}.`;
    save.href = url;
    share.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
    el.hidden = false;
    document.documentElement.classList.add('is-room');
    save.focus({ preventScroll: true });
    sound.pop(110);
  }
  function hide() {
    if (el.hidden) return;
    el.hidden = true;
    document.documentElement.classList.remove('is-room');
    back?.focus({ preventScroll: true });
  }

  save.addEventListener('click', () => {
    find('share');
    sound.chime();
  });
  share.addEventListener('click', async () => {
    try {
      await navigator.share({ files: [file], title: 'my mess', text: `I broke ${ui.broken} things. play.ionrook.com` });
      find('share');
    } catch {
      /* cancelled, or the browser said no: the save button still works */
    }
  });
  close.addEventListener('click', hide);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hide();
    if (e.key === 'Tab') {
      // keep focus in the sheet
      const f = [save, share, close].filter((b) => !b.hidden);
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
    }
  });
  return { open, close: hide };
}

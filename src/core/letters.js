// Headline type system.
// - split: turns <span class="word">GRAVITY</span> into one span per letter
// - fit:   on phone/tablet sizes each word so it fills 92% of the screen width
//          (canvas measureText, then one DOM correction pass)
// - measure: reads every letter's home box relative to its chapter section.
// Letters stay in normal flow; everything that moves them uses transforms.

import { env } from './env.js';

export function split(headline) {
  if (!headline.getAttribute('aria-label')) {
    headline.setAttribute('aria-label', headline.textContent.replace(/\s+/g, ' ').trim());
  }
  const letters = [];
  headline.querySelectorAll('.word').forEach((word, wi) => {
    const text = word.textContent.trim();
    word.textContent = '';
    word.setAttribute('aria-hidden', 'true');
    [...text].forEach((ch) => {
      const el = document.createElement('span');
      el.className = 'ltr';
      el.textContent = ch;
      word.appendChild(el);
      letters.push({ el, ch, word: wi, wordEl: word, index: letters.length });
    });
  });
  return letters;
}

let mctx = null;
function measureCtx() {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  return mctx;
}

// opts.fill: fraction of viewport width; opts.maxVh: cap so short words don't get absurdly tall
// opts.all: fit on laptop and up too (ARRIVAL: no line may run off the edge),
// with opts.wideMaxVh as the height cap there
export function fit(headline, { fill = 0.92, maxVh = 0.24, tabletFill = 0.86, all = false, wideMaxVh } = {}) {
  const words = [...headline.querySelectorAll('.word')];
  if (!env.compact && !all) {
    words.forEach((w) => (w.style.fontSize = ''));
    return;
  }
  if (!env.compact) maxVh = wideMaxVh ?? maxVh;
  // phone: stop short of the path down the right edge (not there when filming)
  const clear = env.breakpoint === 'phone' && !env.reel ? 0.945 : 1;
  const target = innerWidth * (env.breakpoint === 'tablet' ? tabletFill : fill * clear);
  const cs = getComputedStyle(headline);
  const ls = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) || 0; // em
  const ctx = measureCtx();
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`;
  const sizes = words.map((w) => {
    const text = w.textContent;
    const w100 = ctx.measureText(text).width + ls * 100 * text.length;
    return Math.min((target * 100) / w100, innerHeight * maxVh);
  });
  words.forEach((w, i) => (w.style.fontSize = sizes[i].toFixed(2) + 'px'));
  // DOM correction: font-variation axes and kerning are invisible to canvas
  const actual = words.map(inkWidth);
  words.forEach((w, i) => {
    const f = target / (actual[i] || target);
    if (Math.abs(1 - f) > 0.02) w.style.fontSize = Math.min(sizes[i] * f, innerHeight * maxVh).toFixed(2) + 'px';
  });
}

function inkWidth(word) {
  const first = word.firstElementChild;
  const last = word.lastElementChild;
  if (!first) return 0;
  return last.offsetLeft + last.offsetWidth - first.offsetLeft;
}

function offsetWithin(el, root) {
  let x = 0;
  let y = 0;
  let n = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  return { x, y };
}

// Two passes (reset, read, write) so we never interleave layout reads and writes.
export function measure(letters, root) {
  letters.forEach((l) => (l.el.style.width = ''));
  const reads = letters.map((l) => {
    const o = offsetWithin(l.el, root);
    return {
      x: o.x,
      y: o.y,
      w: l.el.offsetWidth,
      h: l.el.offsetHeight,
      size: parseFloat(getComputedStyle(l.wordEl).fontSize),
    };
  });
  letters.forEach((l, i) => {
    const r = reads[i];
    l.w = r.w;
    l.h = r.h;
    l.size = r.size;
    l.hx = r.x + r.w / 2; // home centre
    l.hy = r.y + r.h / 2;
    // lock width so variable-axis changes never reflow neighbours
    l.el.style.width = r.w + 'px';
  });
  return letters;
}

// Everything a chapter needs for its big word in one call.
export function headline(section, fitOpts) {
  const el = section.querySelector('.headline');
  const letters = split(el);
  const api = {
    el,
    letters,
    layout() {
      // unlock widths first: fit() corrects against live DOM widths, and
      // widths locked by the previous measure() would skew it on re-layout
      letters.forEach((l) => (l.el.style.width = ''));
      fit(el, fitOpts);
      measure(letters, section);
      return letters;
    },
  };
  api.layout();
  return api;
}

// Write a letter's transform only when it changed visibly.
export function paint(l, dx, dy, rot = 0, sx = 1, sy = 1) {
  const key =
    ((dx * 10) | 0) + ',' + ((dy * 10) | 0) + ',' + ((rot * 1000) | 0) + ',' + ((sx * 1000) | 0) + ',' + ((sy * 1000) | 0);
  if (key === l._paint) return;
  l._paint = key;
  if (dx === 0 && dy === 0 && rot === 0 && sx === 1 && sy === 1) {
    l.el.style.transform = '';
    return;
  }
  l.el.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) rotate(${rot.toFixed(4)}rad) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
}

// Throttled font-variation writes: only when the rounded value changes.
export function axes(l, settings) {
  let key = '';
  for (const k in settings) key += k + Math.round(settings[k]);
  if (key === l._axes) return;
  l._axes = key;
  let s = '';
  for (const k in settings) s += (s ? ', ' : '') + `"${k}" ${Math.round(settings[k])}`;
  l.el.style.fontVariationSettings = s;
}

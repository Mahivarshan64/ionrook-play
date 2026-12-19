// Marks left on a chapter's background: paint splats and rubber-stamp
// impressions. Plain DOM on a layer under the letters; each one fades out by
// itself, so the page never fills up. Colour is the chapter accent.

import { env } from '../core/env.js';

const MAX = 40;
const LIFE_MS = 9000;
const NS = 'http://www.w3.org/2000/svg';

export function marksLayer(section) {
  let layer = section.querySelector(':scope > .marks');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'marks';
    layer.setAttribute('aria-hidden', 'true');
    section.prepend(layer);
  }
  return layer;
}

function keep(layer, el) {
  layer.appendChild(el);
  while (layer.childElementCount > MAX) layer.firstElementChild.remove();
  setTimeout(() => el.classList.add('is-fading'), LIFE_MS);
  setTimeout(() => el.remove(), LIFE_MS + 1200);
}

// A splat: a lumpy blob with a few droplets, r px across.
export function splat(layer, x, y, r) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'mark splat');
  svg.setAttribute('viewBox', '-1.6 -1.6 3.2 3.2');
  svg.style.cssText = `left:${(x - r * 1.6).toFixed(1)}px;top:${(y - r * 1.6).toFixed(1)}px;width:${(r * 3.2).toFixed(1)}px;height:${(r * 3.2).toFixed(1)}px;transform:rotate(${(Math.random() * 360) | 0}deg)`;
  const n = 11;
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 0.75 + Math.random() * 0.45;
    const px = Math.cos(a) * k;
    const py = Math.sin(a) * k;
    d += (i ? 'L' : 'M') + px.toFixed(2) + ' ' + py.toFixed(2);
  }
  const blob = document.createElementNS(NS, 'path');
  blob.setAttribute('d', d + 'Z');
  blob.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(blob);
  for (let i = 0; i < 4; i++) {
    const c = document.createElementNS(NS, 'circle');
    const a = Math.random() * Math.PI * 2;
    const dist = 1.05 + Math.random() * 0.45;
    c.setAttribute('cx', (Math.cos(a) * dist).toFixed(2));
    c.setAttribute('cy', (Math.sin(a) * dist).toFixed(2));
    c.setAttribute('r', (0.08 + Math.random() * 0.12).toFixed(2));
    svg.appendChild(c);
  }
  if (!env.reduced) svg.animate([{ scale: 0.2 }, { scale: 1.08 }, { scale: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
  keep(layer, svg);
}

// A stamp impression: "MESS", slightly uneven, like real ink.
export function stampMark(layer, x, y, size, angle = 0) {
  const el = document.createElement('span');
  el.className = 'mark stamp-mark';
  el.textContent = 'MESS';
  el.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;font-size:${size.toFixed(1)}px;transform:translate(-50%,-50%) rotate(${angle.toFixed(3)}rad)`;
  keep(layer, el);
}

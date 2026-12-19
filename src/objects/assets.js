// Object images: WebP first, PNG fallback, then a clean SVG silhouette of the
// same physics shape if both are missing. Shapes come from shapes.json,
// written by scripts/objects.py.

import shapes from './shapes.json';
import { OBJECTS } from './registry.js';

const BASE = '/objects/';
const warm = new Map(); // name -> Promise (preloaded)

export function shapeOf(name) {
  // a missing image falls back to a square box (circle for round objects)
  return shapes[name] || { w: 256, h: 256, hull: null, missing: true };
}

export function preload(names) {
  for (const n of names) {
    if (warm.has(n) || !shapes[n]) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = BASE + n + '.webp';
    warm.set(n, img.decode().catch(() => {}));
  }
}

function silhouette(name, w, h) {
  const s = shapeOf(name);
  const def = OBJECTS[name] || {};
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.setAttribute('class', 'prop-ghost');
  let shape;
  if (def.shape === 'circle' || !s.hull) {
    shape = document.createElementNS(ns, 'ellipse');
    shape.setAttribute('cx', w / 2);
    shape.setAttribute('cy', h / 2);
    shape.setAttribute('rx', (w / 2) * 0.94);
    shape.setAttribute('ry', (h / 2) * 0.94);
  } else {
    shape = document.createElementNS(ns, 'polygon');
    shape.setAttribute('points', s.hull.map(([u, v]) => `${(u * w).toFixed(1)},${(v * h).toFixed(1)}`).join(' '));
  }
  svg.appendChild(shape);
  return svg;
}

// The image element for one object, sized w x h px.
export function makeImage(name, w, h) {
  const img = new Image();
  img.alt = '';
  img.draggable = false;
  img.decoding = 'async';
  img.width = Math.round(w);
  img.height = Math.round(h);
  if (!shapes[name]) {
    queueMicrotask(() => img.replaceWith(silhouette(name, w, h)));
    return img;
  }
  let tried = 0;
  img.addEventListener('error', () => {
    if (++tried === 1) img.src = BASE + name + '.png';
    else img.replaceWith(silhouette(name, w, h));
  });
  img.src = BASE + name + '.webp';
  return img;
}

// Swap an object's picture (cookie -> bitten cookie, button -> pressed).
export function swapImage(el, name) {
  const img = el.querySelector('img');
  if (img && shapes[name]) img.src = BASE + name + '.webp';
}

export function missing() {
  return Object.keys(OBJECTS).filter((n) => !shapes[n]);
}

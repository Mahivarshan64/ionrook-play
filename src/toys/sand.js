// 30. Sand: the word SAND is made of grains. Drag through it (mouse: just
// pass over it) and the grains you touch come loose, fall, pile up and slide
// off each other: a cellular sand sim on a small canvas, scaled up with
// crisp pixels. A few seconds after you stop, every grain flies back home.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { input } from '../core/input.js';
import { wake } from '../core/loop.js';

const HOME = 0;
const FALL = 1;
const BACK = 2;
const QUIET_MS = 2600;

export default function sand(el) {
  const canvas = el.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  let cols = 0;
  let rows = 0;
  let cell = 4;
  let grid = null; // Int32Array, grain index + 1, or 0
  let img = null;
  let px = null; // Uint32 view of img
  let g = null; // grains: {hx, hy, x, y, s, fx, fy, delay, shade}
  let n = 0;
  let falling = 0;
  let returning = 0;
  let lastStir = 0;
  let loosed = 0;
  let brokeAcc = 0;
  let still = 0; // frames with no grain moving
  let color = [0xff2ed0ff, 0xcc2ed0ff]; // butter, ABGR, two densities

  function readColor() {
    const c = getComputedStyle(el).getPropertyValue('--accent').trim() || '#ffd02e';
    const m = /^#?([0-9a-f]{6})$/i.exec(c);
    if (!m) return;
    const v = parseInt(m[1], 16);
    const r = v >> 16;
    const gg = (v >> 8) & 255;
    const b = v & 255;
    const abgr = (a) => ((a << 24) | (b << 16) | (gg << 8) | r) >>> 0;
    color = [abgr(255), abgr(190)];
  }

  function build() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    cell = env.breakpoint === 'phone' ? 3 : 4;
    cols = Math.floor(w / cell);
    rows = Math.floor(h / cell);
    canvas.width = cols;
    canvas.height = rows;
    grid = new Int32Array(cols * rows);
    img = ctx.createImageData(cols, rows);
    px = new Uint32Array(img.data.buffer);

    // rasterise the word at grid resolution, read it back as grain homes
    const off = document.createElement('canvas');
    off.width = cols;
    off.height = rows;
    const o = off.getContext('2d');
    const family = getComputedStyle(el).fontFamily;
    let size = rows * 0.5;
    o.font = `900 ${size}px ${family}`;
    const tw = o.measureText('SAND').width;
    size = Math.min(size, (size * cols * 0.9) / tw);
    o.font = `900 ${size}px ${family}`;
    o.textAlign = 'center';
    o.textBaseline = 'alphabetic';
    o.fillStyle = '#000';
    o.fillText('SAND', cols / 2, rows * 0.22 + size * 0.72);
    const data = o.getImageData(0, 0, cols, rows).data;
    const cap = env.breakpoint === 'phone' ? 4200 : 9000;
    const homes = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (data[(y * cols + x) * 4 + 3] > 110) homes.push(x, y);
    // over the cap: thin evenly rather than cut a letter off
    const stride = Math.max(1, homes.length / 2 / cap);
    g = [];
    for (let i = 0; i < homes.length / 2; i += stride) {
      const k = Math.floor(i) * 2;
      g.push({ i: g.length, hx: homes[k], hy: homes[k + 1], x: homes[k], y: homes[k + 1], s: HOME, fx: 0, fy: 0, delay: 0, shade: Math.random() < 0.3 ? 1 : 0 });
    }
    n = g.length;
    for (let i = 0; i < n; i++) grid[g[i].y * cols + g[i].x] = i + 1;
    falling = returning = 0;
    readColor();
    draw();
  }

  // loosen every resting word grain near a viewport point
  function stir(clientX, clientY) {
    if (returning || !g) return; // homes must stay free while grains fly back
    const r = canvas.getBoundingClientRect();
    const cx = ((clientX - r.left) / r.width) * cols;
    const cy = ((clientY - r.top) / r.height) * rows;
    if (cx < -8 || cy < -8 || cx > cols + 8 || cy > rows + 8) return;
    const rad = env.breakpoint === 'phone' ? 7 : 9;
    let freed = 0;
    for (let y = Math.max(0, Math.floor(cy - rad)); y <= Math.min(rows - 1, cy + rad); y++) {
      for (let x = Math.max(0, Math.floor(cx - rad)); x <= Math.min(cols - 1, cx + rad); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 > rad * rad) continue;
        const id = grid[y * cols + x];
        if (!id) continue;
        const gr = g[id - 1];
        if (gr.s !== HOME) continue;
        gr.s = FALL;
        falling++;
        freed++;
      }
    }
    if (!freed) return;
    lastStir = performance.now();
    still = 0;
    loosed += freed;
    brokeAcc += freed;
    if (brokeAcc > 120) {
      ui.broke(1);
      brokeAcc = 0;
    }
    if (loosed > 150) find('sand');
    sound.sand(Math.min(1, freed / 40));
    wake();
  }

  // one pass of the classic falling-sand rule, bottom up, alternating sweep
  let flip = false;
  function simPass() {
    let moved = 0;
    flip = !flip;
    for (let y = rows - 2; y >= 0; y--) {
      for (let k = 0; k < cols; k++) {
        const x = flip ? k : cols - 1 - k;
        const i = y * cols + x;
        const id = grid[i];
        if (!id) continue;
        const gr = g[id - 1];
        if (gr.s !== FALL) continue;
        let to = -1;
        const below = i + cols;
        if (!grid[below]) to = below;
        else {
          const dl = x > 0 && !grid[below - 1];
          const dr = x < cols - 1 && !grid[below + 1];
          if (dl && dr) to = Math.random() < 0.5 ? below - 1 : below + 1;
          else if (dl) to = below - 1;
          else if (dr) to = below + 1;
        }
        if (to < 0) continue;
        grid[to] = id;
        grid[i] = 0;
        gr.x = to % cols;
        gr.y = (to / cols) | 0;
        moved++;
      }
    }
    return moved;
  }

  function gatherHome() {
    lastStir = 0;
    for (const gr of g) {
      if (gr.s !== FALL) continue;
      grid[gr.y * cols + gr.x] = 0;
      gr.s = BACK;
      gr.fx = gr.x;
      gr.fy = gr.y;
      gr.delay = env.reduced ? 0 : Math.random() * 0.35 + (gr.hx / cols) * 0.25;
      returning++;
    }
    falling = 0;
    sound.whoosh(0.3, true);
  }

  function stepBack(dt) {
    const k = 1 - Math.exp(-dt * 9);
    for (const gr of g) {
      if (gr.s !== BACK) continue;
      if (gr.delay > 0) {
        gr.delay -= dt;
        continue;
      }
      gr.fx += (gr.hx - gr.fx) * k;
      gr.fy += (gr.hy - gr.fy) * k - (gr.fy > gr.hy ? 0.4 : 0);
      if (env.reduced || (Math.abs(gr.fx - gr.hx) < 0.6 && Math.abs(gr.fy - gr.hy) < 0.6)) {
        gr.s = HOME;
        gr.x = gr.hx;
        gr.y = gr.hy;
        grid[gr.hy * cols + gr.hx] = gr.i + 1;
        returning--;
      }
    }
    if (returning === 0) ui.toast('fixed it. again.');
  }

  function draw() {
    px.fill(0);
    for (const gr of g) {
      const x = gr.s === BACK ? Math.round(gr.fx) : gr.x;
      const y = gr.s === BACK ? Math.round(gr.fy) : gr.y;
      if (x >= 0 && y >= 0 && x < cols && y < rows) px[y * cols + x] = color[gr.shade];
    }
    ctx.putImageData(img, 0, 0);
  }

  // mouse: just passing over it; touch: a finger dragging through it
  el.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    stir(e.clientX, e.clientY);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse' || input.down) stir(e.clientX, e.clientY);
  });

  return {
    activate() {
      if (!g) build();
      readColor();
      draw();
    },
    update(dt, now) {
      if (!g) return false;
      let busy = false;
      if (falling) {
        // reduced motion: let it settle at once, no visible fall
        const passes = env.reduced ? 400 : 2;
        let moved = 0;
        for (let p = 0; p < passes; p++) {
          const m = simPass();
          moved += m;
          if (!m) break;
        }
        still = moved ? 0 : still + 1;
        if (moved) sound.sand(Math.min(0.6, moved / 600));
        busy = true;
        if (now - lastStir > QUIET_MS && (still > 20 || now - lastStir > QUIET_MS + 2500)) gatherHome();
      }
      if (returning) {
        stepBack(dt);
        busy = true;
      }
      if (busy) draw();
      return busy;
    },
    resize(reason) {
      if (reason === 'resize') build();
    },
    reset() {
      if (g) build();
    },
  };
}

// YOURS: your own word as glossy 3D balloons on strings. Type a name, it
// inflates letter by letter. Push them, drag them, pluck the strings, tap one
// until it goes. A link can carry the word: ?word=MAHI

import {
  Scene, PerspectiveCamera, Group, Mesh, MeshPhysicalMaterial,
  Vector3, Vector2, Raycaster, DirectionalLight, Color, SphereGeometry, Plane,
} from 'three';
import GLYPHS from '../gl/glyphs.json';
import { host } from '../gl/gl.js';
import { inflate } from '../gl/inflate.js';
import { env } from '../core/env.js';
import { input, on, motion } from '../core/input.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { wake } from '../core/loop.js';
import { gesture, clamp } from '../toys/kit.js';

const MAX = 14;
const COLOURS = ['#ff7eb6', '#ffd02e', '#ede8df', '#2d4bff'];
export const clean = (s) => [...String(s || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')].filter((c) => c === ' ' || GLYPHS[c]).join('').replace(/\s+/g, ' ').trim().slice(0, MAX);

const geos = new Map();
function geo(ch) {
  if (geos.has(ch)) return geos.get(ch);
  const e = inflate(GLYPHS[ch].d, { step: env.compact ? 0.0155 : 0.014 });
  geos.set(ch, e);
  return e;
}

export default function create(section) {
  const stageEl = section.querySelector('.yours-stage');
  const strings = section.querySelector('.yours-strings');
  const sctx = strings.getContext('2d');
  const form = section.querySelector('.yours-form');
  const field = section.querySelector('.yours-field');
  const copyBtn = section.querySelector('.yours-copy');
  const note = section.querySelector('.yours-note');

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 100);
  const key = new DirectionalLight(0xffffff, 1.5);
  key.position.set(-3, 6, 8);
  scene.add(key);
  const root = new Group();
  scene.add(root);
  const mats = COLOURS.map(
    (c) => new MeshPhysicalMaterial({ color: new Color(c), roughness: 0.24, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9 })
  );

  let items = []; // the letters
  const bits = []; // rubber flying about after a pop
  const bitGeo = new SphereGeometry(0.07, 8, 6, 0, Math.PI, 0, Math.PI / 2);
  let word = '';
  let shown = false;
  let t = 0;
  let view = { w: 1, h: 1, vw: 1, vh: 1 }; // px, and world units at z = 0
  let grab = null;
  let pops = 0;
  let plucks = 0;
  const ray = new Raycaster();
  const ndc = new Vector2();
  const plane = new Plane(new Vector3(0, 0, 1), 0);
  const v3 = new Vector3();

  function lines(text) {
    const per = env.compact ? 5 : 9;
    const out = [];
    for (const w of text.split(' ')) {
      let s = w;
      if (s.length > per) {
        const n = Math.ceil(s.length / per);
        const k = Math.ceil(s.length / n);
        while (s.length) {
          out.push(s.slice(0, k));
          s = s.slice(k);
        }
      } else out.push(s);
    }
    return out.slice(0, 4);
  }

  function setWord(text, { hush = false } = {}) {
    word = clean(text) || 'YOU';
    for (const l of items) root.remove(l.pivot);
    items = [];
    lines(word).forEach((s, row, all) => {
      [...s].forEach((ch, i) => {
        const pivot = new Group();
        const mesh = new Mesh(geo(ch), mats[0]);
        pivot.add(mesh);
        root.add(pivot);
        items.push({
          ch, pivot, mesh, row, rows: all.length, i, n: s.length, colour: 0,
          home: new Vector3(), p: new Vector3(), v: new Vector3(), r: new Vector3(), rv: new Vector3(),
          size: 0, sv: 0, target: 0, wait: 0.12 + items.length * 0.13, taps: 0, ph: Math.random() * 6, amp: 0, av: 0, tapT: 0,
        });
      });
    });
    place(true);
    if (!hush) wake();
  }

  function place(jump) {
    if (!items.length) return;
    const rows = items[0].rows;
    const cap = 0.72; // cap height in em
    const lead = 0.96;
    let widest = 0;
    const adv = [];
    for (let r = 0; r < rows; r++) {
      let x = 0;
      for (const l of items.filter((q) => q.row === r)) {
        const w = GLYPHS[l.ch].w * 0.97;
        l.ox = x + w / 2;
        x += w;
      }
      adv.push(x);
      widest = Math.max(widest, x);
    }
    const k = Math.min((view.vw * (env.compact ? 0.84 : 0.8)) / widest, (view.vh * 0.56) / (rows * lead), view.vh * 0.42);
    root.userData.k = k;
    const midY = view.vh * 0.08;
    const midX = env.compact ? -view.vw * 0.025 : 0; // clear of the path
    for (const l of items) {
      l.home.set(midX + (l.ox - adv[l.row] / 2) * k, midY + ((rows - 1) / 2 - l.row) * lead * k, 0);
      l.k = k;
      l.rad = Math.max(GLYPHS[l.ch].w * 0.42, cap * 0.5) * k;
      if (jump) l.p.copy(l.home).add(v3.set(0, -view.vh * 0.25, 0));
    }
  }

  const h = host({
    el: stageEl,
    scene,
    camera,
    layout(w, hh) {
      camera.aspect = w / hh;
      camera.position.set(0, 0, 10);
      camera.updateProjectionMatrix();
      const vh = 2 * 10 * Math.tan((camera.fov * Math.PI) / 360);
      view = { w, h: hh, vh, vw: vh * camera.aspect };
      strings.width = Math.round(w * env.dpr);
      strings.height = Math.round(hh * env.dpr);
      place(false);
    },
    frame,
  });

  // screen point in the stage -> world point on z = 0
  const toWorld = (x, y, out) => out.set((x / view.w - 0.5) * view.vw, (0.5 - y / view.h) * view.vh, 0);
  const toPx = (x, y) => ({ x: (x / view.vw + 0.5) * view.w, y: (0.5 - y / view.vh) * view.h });

  function hit(x, y) {
    ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2);
    ray.setFromCamera(ndc, camera);
    const live = items.filter((l) => l.size > 0.4);
    const got = ray.intersectObjects(live.map((l) => l.mesh), false)[0];
    if (got) return live.find((l) => l.mesh === got.object);
    // a forgiving miss: fingers are wide
    const w = toWorld(x, y, new Vector3());
    return live.find((l) => Math.hypot(l.p.x - w.x, l.p.y - w.y) < l.rad * 0.85);
  }

  function pop(l) {
    const c = toPx(l.p.x, l.p.y);
    l.size = 0;
    l.sv = 0;
    l.target = 0;
    l.wait = 1.5;
    l.taps = 0;
    const m = mats[l.colour];
    for (let i = 0; i < 16; i++) {
      const b = new Mesh(bitGeo, m);
      b.scale.setScalar(l.k * (0.7 + Math.random() * 1.4));
      b.position.copy(l.p).add(v3.set((Math.random() - 0.5) * l.rad, (Math.random() - 0.5) * l.rad, 0));
      const a = Math.random() * Math.PI * 2;
      const s = view.vh * (0.5 + Math.random() * 0.9);
      bits.push({ m: b, v: new Vector3(Math.cos(a) * s, Math.sin(a) * s + s * 0.4, Math.random() * s * 0.9), r: new Vector3(Math.random() * 12, Math.random() * 12, 0), t: 0 });
      scene.add(b);
    }
    // the bang shoves its neighbours
    for (const o of items) {
      if (o === l || !o.size) continue;
      const dx = o.p.x - l.p.x;
      const dy = o.p.y - l.p.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = (view.vh * 1.5 * l.k) / (d + 0.4);
      o.v.x += (dx / d) * f;
      o.v.y += (dy / d) * f;
      o.rv.y += (dx / d) * 9;
      o.rv.x -= (dy / d) * 9;
    }
    l.colour = (l.colour + 1) % COLOURS.length;
    l.mesh.material = mats[l.colour];
    sound.pop(clamp((l.rad / view.vh) * view.h * 2, 40, 260));
    ui.broke(1);
    if (navigator.vibrate) navigator.vibrate(18);
    find('namepop');
    if (++pops >= Math.min(4, items.length)) find('nameall');
    return c;
  }

  gesture(stageEl, {
    down(p) {
      const l = hit(p.x, p.y);
      if (!l) return false;
      const w = toWorld(p.x, p.y, new Vector3());
      grab = { l, off: w.sub(l.p).negate(), at: w.clone(), x: p.x, y: p.y, t: p.t, moved: 0 };
      l.sv -= 3.2;
      sound.squeak(0.4);
      return true;
    },
    move(p) {
      if (!grab) return;
      grab.moved = Math.max(grab.moved, Math.hypot(p.x - grab.x, p.y - grab.y));
      grab.px = p.x;
      grab.py = p.y;
    },
    up(p) {
      if (!grab) return;
      const { l } = grab;
      if (grab.moved < 9 && p.t - grab.t < 450) {
        l.taps++;
        l.tapT = 2.4;
        // every tap blows it up a little more, then it's one too many
        if (l.taps >= 4) pop(l);
        else {
          l.sv += 5 + l.taps * 1.5;
          l.rv.x += (Math.random() - 0.5) * 6;
          l.rv.y += (Math.random() - 0.5) * 10;
          sound.inflate(l.taps / 4);
        }
      } else {
        l.v.x += clamp((p.vx / view.w) * view.vw, -14, 14);
        l.v.y += clamp((-p.vy / view.h) * view.vh, -14, 14);
        sound.boing(110, 0.5);
        find('nametug');
      }
      grab = null;
    },
  });

  let lastScroll = scrollY;
  let kick = 0;
  const pw = new Vector3();
  let lastPx = null;

  function frame(dt) {
    dt = Math.min(dt, 1 / 30);
    t += dt;
    const sv = (scrollY - lastScroll) / Math.max(dt, 0.008);
    lastScroll = scrollY;
    kick += (clamp(sv / 2400, -1, 1) - kick) * 0.12;
    const r = stageEl.getBoundingClientRect();
    const live = (env.touch ? input.down : input.present) && input.y > r.top && input.y < r.bottom;
    const px = { x: input.x - r.left, y: input.y - r.top };
    if (live) toWorld(px.x, px.y, pw);
    const lean = motion.enabled && env.touch ? motion.tiltX : 0;
    for (const l of items) {
      // blowing up
      if (l.wait > 0) {
        l.wait -= dt;
        if (l.wait <= 0 && shown) {
          l.target = 1;
          sound.inflate(0.2 + (l.i / Math.max(1, l.n)) * 0.6);
        } else if (l.wait <= 0) l.wait = 0.02;
      }
      if (l.tapT > 0 && (l.tapT -= dt) <= 0) l.taps = 0;
      const goal = l.target * (1 + l.taps * 0.13);
      l.sv += (goal - l.size) * 150 * dt - l.sv * 9 * dt;
      l.size = Math.max(0, l.size + l.sv * dt);
      // home, bob, tilt
      const bob = Math.sin(t * 1.1 + l.ph) * 0.035 * l.k;
      const held = grab?.l === l;
      let ax = (l.home.x + lean * l.k * 0.5 - l.p.x) * 16;
      let ay = (l.home.y + bob - l.p.y) * 16 - kick * view.vh * 4;
      if (held && grab.px != null) {
        const g = toWorld(grab.px, grab.py, v3);
        ax = (g.x + grab.off.x - l.p.x) * 190;
        ay = (g.y + grab.off.y - l.p.y) * 190;
        l.v.multiplyScalar(1 - 14 * dt);
        if (Math.hypot(l.p.x - l.home.x, l.p.y - l.home.y) > l.k * 0.8 && Math.random() < 0.05) sound.squeak(0.7);
      } else if (live && l.size > 0.3) {
        // the pointer pushes air ahead of it
        const dx = l.p.x - pw.x;
        const dy = l.p.y - pw.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const R = l.rad * 1.5;
        if (d < R) {
          const f = (1 - d / R) * view.vh * 9;
          ax += (dx / d) * f;
          ay += (dy / d) * f;
          l.rv.y += (dx / d) * f * dt * 0.9;
          l.rv.x -= (dy / d) * f * dt * 0.9;
        }
      }
      l.v.x += ax * dt;
      l.v.y += ay * dt;
      l.v.multiplyScalar(1 - 2.6 * dt);
    }
    // letters bump each other
    for (let a = 0; a < items.length; a++) {
      for (let b = a + 1; b < items.length; b++) {
        const A = items[a];
        const B = items[b];
        if (A.size < 0.3 || B.size < 0.3) continue;
        const dx = B.p.x - A.p.x;
        const dy = B.p.y - A.p.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = (A.rad * A.size + B.rad * B.size) * 0.82;
        const rest = Math.hypot(B.home.x - A.home.x, B.home.y - A.home.y);
        const lim = Math.min(min, rest * 0.98);
        if (d < lim) {
          const f = (lim - d) * 60 * dt;
          A.v.x -= (dx / d) * f * 4;
          A.v.y -= (dy / d) * f * 4;
          B.v.x += (dx / d) * f * 4;
          B.v.y += (dy / d) * f * 4;
        }
      }
    }
    for (const l of items) {
      l.p.addScaledVector(l.v, dt);
      // lean into the movement, roll back upright
      const tx = clamp(-l.v.y * 0.1, -0.9, 0.9) + Math.sin(t * 0.8 + l.ph) * 0.08;
      const ty = clamp(l.v.x * 0.14, -1, 1) + Math.sin(t * 0.7 + l.ph * 2) * 0.16;
      const tz = clamp(-l.v.x * 0.07, -0.5, 0.5);
      for (const [ax, goal] of [['x', tx], ['y', ty], ['z', tz]]) {
        l.rv[ax] += (goal - l.r[ax]) * 46 * dt - l.rv[ax] * 5 * dt;
        l.r[ax] += l.rv[ax] * dt;
      }
      l.pivot.position.copy(l.p);
      l.pivot.rotation.set(l.r.x, l.r.y, l.r.z);
      const s = Math.max(0.001, l.size) * l.k;
      const sq = clamp(l.sv * 0.05, -0.25, 0.25);
      l.pivot.scale.set(s * (1 - sq * 0.5), s * (1 + sq * 0.5), s * (0.25 + 0.75 * Math.min(1.3, l.size)) * (1 + sq));
      l.pivot.visible = l.size > 0.02;
    }
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.t += dt;
      b.v.y -= view.vh * 2.6 * dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.rotation.x += b.r.x * dt;
      b.m.rotation.y += b.r.y * dt;
      if (b.t > 1.5) {
        scene.remove(b.m);
        bits.splice(i, 1);
      }
    }
    drawStrings(dt, live ? px : null);
    return true;
  }

  // the strings: one per balloon, tied to a knot low on the screen. Cross one
  // with the pointer and it plays.
  function drawStrings(dt, px) {
    const d = env.dpr;
    sctx.setTransform(d, 0, 0, d, 0, 0);
    sctx.clearRect(0, 0, view.w, view.h);
    const knot = { x: view.w * (env.compact ? 0.475 : 0.5), y: form.offsetHeight ? form.offsetTop - 14 : view.h * 0.8 };
    sctx.lineWidth = env.compact ? 1.6 : 2;
    sctx.strokeStyle = getComputedStyle(section).getPropertyValue('--fg');
    sctx.lineCap = 'round';
    items.forEach((l, i) => {
      if (l.size < 0.05) return;
      const a = toPx(l.p.x, l.p.y - l.rad * 0.7);
      const mx = (a.x + knot.x) / 2 + (a.x - knot.x) * 0.2;
      const my = (a.y + knot.y) / 2 + view.h * 0.03;
      if (px && lastPx && !grab) {
        // which side of the chord is the pointer on, now and a frame ago?
        const side = (q) => (knot.x - a.x) * (q.y - a.y) - (knot.y - a.y) * (q.x - a.x);
        const inY = px.y > a.y + 12 && px.y < knot.y - 6;
        if (inY && Math.sign(side(px)) !== Math.sign(side(lastPx))) {
          l.av += Math.sign(px.x - lastPx.x || 1) * 900;
          sound.pluck(196 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5)), 0.5);
          if (++plucks >= 3) find('namestring');
        }
      }
      l.av += -l.amp * 3600 * dt - l.av * 5 * dt;
      l.amp = clamp(l.amp + l.av * dt, -40, 40);
      sctx.beginPath();
      sctx.moveTo(a.x, a.y);
      sctx.quadraticCurveTo(mx + l.amp, my, knot.x, knot.y);
      sctx.stroke();
    });
    sctx.beginPath();
    sctx.arc(knot.x, knot.y, 5, 0, Math.PI * 2);
    sctx.fillStyle = sctx.strokeStyle;
    sctx.fill();
    lastPx = px;
  }

  // ---------- the name ----------
  const say = (s) => (note.textContent = s);
  const fromLink = clean(new URLSearchParams(location.search).get('word'));
  setWord(fromLink || 'YOU', { hush: true });
  if (fromLink) {
    field.value = fromLink.toLowerCase();
    section.classList.add('has-word');
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const w = clean(field.value);
    if (!w) {
      say(field.value.trim() ? 'english letters and numbers. the balloon man is basic.' : 'type something first. your name works.');
      return;
    }
    field.blur();
    setWord(w);
    section.classList.add('has-word');
    say('it’s yours now. tap a letter. keep tapping.');
    find('yourname');
  });
  copyBtn.addEventListener('click', async () => {
    const url = `${location.origin}/?word=${encodeURIComponent(word.toLowerCase())}`;
    try {
      await navigator.clipboard.writeText(url);
      say('link copied. send it to them. say nothing.');
    } catch {
      say(url);
    }
    sound.click();
    find('sendname');
  });

  if (!h) section.classList.add('no-gl');
  on('down', () => wake());

  return {
    activate() {
      shown = true;
      wake();
    },
    keyboard() {
      const l = items.find((q) => q.size > 0.4);
      if (l) pop(l);
    },
    reset() {
      setWord(fromLink || 'YOU');
    },
  };
}

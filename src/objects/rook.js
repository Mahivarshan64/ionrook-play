// The rook: IONROOK's guide. One physics body that travels the whole site.
//
// In a chapter it lives in that chapter's stage: it lands, gets knocked
// about, can be grabbed and thrown, and hops back to its spot when left
// alone. Between chapters it leaves the world and rides the scroll-story
// gap on a fixed layer: progress PA..PB carries it from where it was in
// chapter A to a drop point at the top of chapter B (and back, scrolling up).
// Jumps that skip a gap (deep links, "skip to the button") drop it straight in.

import Matter from 'matter-js';
import { env } from '../core/env.js';
import { wake } from '../core/loop.js';
import { manager } from '../core/chapters.js';
import { find } from '../core/finds.js';
import { sound } from '../core/sound.js';
import { createProp } from './stage.js';
import { unit } from './registry.js';
import { PA, PB, gapNow, scrollAt } from '../scroll/gaps.js';
import { zonesFor, pushOut } from '../core/safe.js';
import { modes } from '../core/chaosmode.js';
import { burst } from '../fx/particles.js';
import { theme } from '../fx/canvas.js';

const { Body, Sleeping } = Matter;

let objects = null;
let layer = null;
let prop = null;
const st = {
  mode: 'none', // 'none' | 'chapter' | 'gap' | 'wait'
  kit: null,
  gap: null,
  A: null, // viewport pose at PA
  B: null, // viewport pose at PB
  heldUntil: 0,
  seen: new Set(), // chapters the rook has arrived in this visit
};

// chapters with no object layer: the 2D rook waits outside
const AWAY = new Set(['yours', 'board']);
function hide() {
  leaveStage();
  layer.appendChild(prop.el);
  prop.el.style.opacity = '0';
  st.mode = 'none';
  st.gap = null;
}

const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

function make() {
  const size = unit(innerWidth, innerHeight) * 1.05;
  prop = createProp('rook', size, -9999, -9999);
  prop.keep = true;
  prop.isRook = true;
  prop.el.classList.add('is-rook');
  prop.el.dataset.playable = '';
  prop.on.release = (p, { speed }) => {
    if (speed > 14) find('rook');
  };
  prop.on.grab = () => sound.tick(30);
  prop.on.leave = () => {
    // hopping home after being moved: a little "hm"
    if (!env.reduced) sound.boing(70, 0.3);
  };
}

// where the stage's (0,0) sits on screen
function origin(kit) {
  const r = kit.stage.section.getBoundingClientRect();
  const h = kit.stage.layer.parentElement;
  const off = h === kit.stage.section ? { x: 0, y: 0 } : { x: h.offsetLeft, y: h.offsetTop };
  return { x: r.left + off.x, y: r.top + off.y };
}

function homeFor(kit) {
  const s = kit.rookSpot();
  let x = s.x;
  let y = s.y ?? s.on - (prop.h - prop.cy) - 0.5;
  // never stand on the HUD
  const st0 = kit.stage;
  const d = pushOut(x, y + prop.h / 2 - prop.cy, prop.w, prop.h, zonesFor(st0.section), st0.width, st0.height);
  if (d) {
    x += d.dx;
    y += d.dy;
  }
  return { x, y, a: s.a || 0 };
}

function leaveStage() {
  if (st.kit) {
    st.kit.rookOut?.(prop);
    st.kit.stage.release(prop);
  }
  st.kit = null;
}

// Put the rook into a chapter. at: viewport pose, or null to drop it in from above.
function enterChapter(kit, at, vy = 0) {
  leaveStage();
  const o = origin(kit);
  prop.home = homeFor(kit);
  let x;
  let y;
  let a = 0;
  if (env.reduced) {
    x = prop.home.x;
    y = prop.home.y;
  } else if (at) {
    x = at.x - o.x;
    y = at.y - o.y;
    a = at.a;
  } else {
    // drop from just above whatever part of the chapter is on screen, onto
    // its spot. In a tall chapter scrolled past its spot, it is already
    // there: falling from the screen's top would land it on whatever is in
    // view (or on the HUD), not where it lives.
    x = prop.home.x;
    const viewTop = Math.max(-o.y, 0);
    y = viewTop < prop.home.y ? viewTop - prop.h * 0.8 : prop.home.y;
  }
  Body.setPosition(prop.body, { x, y });
  Body.setAngle(prop.body, a);
  Body.setVelocity(prop.body, { x: 0, y: vy });
  Body.setAngularVelocity(prop.body, 0);
  Sleeping.set(prop.body, false);
  prop.el.style.opacity = '';
  kit.stage.adopt(prop);
  st.kit = kit;
  st.mode = 'chapter';
  st.seen.add(kit.id);
  kit.rookIn?.(prop);
  wake();
}

function viewportPose() {
  const o = origin(st.kit);
  const b = prop.body;
  return { x: b.position.x + o.x, y: b.position.y + o.y, a: b.angle };
}

// Where the rook should be at the gap's edge if it is arriving in kit there.
function edgePose(kit, g, side) {
  const vh = innerHeight;
  const o = origin(kit);
  // the chapter's top on screen at that progress
  const topNow = o.y;
  const top = topNow + (scrollY - scrollAt(g, side === 'B' ? PB : PA));
  const home = homeFor(kit);
  const y = side === 'B' ? Math.max(top + vh * 0.06, vh * 0.3) : vh * 0.2;
  return { x: o.x + home.x, y, a: 0 };
}

function enterGap(g) {
  const fromA = st.mode === 'chapter' && st.kit?.id === g.from;
  const fromB = st.mode === 'chapter' && st.kit?.id === g.to;
  const kA = objects.kit(g.from);
  const kB = objects.kit(g.to);
  const here = st.mode === 'chapter' ? viewportPose() : null;
  const fallback = { x: innerWidth / 2, y: innerHeight * 0.3, a: 0 };
  st.A = fromA ? here : kA ? edgePose(kA, g, 'A') : fallback;
  st.B = fromB ? here : kB ? edgePose(kB, g, 'B') : fallback;
  leaveStage();
  layer.appendChild(prop.el);
  prop.el.style.opacity = '';
  st.mode = 'gap';
  st.gap = g;
}

function paintGap(g) {
  const t = Math.min(1, Math.max(0, (g.p - PA) / (PB - PA)));
  let pose = env.reduced ? null : g.impl?.rook?.(t, st.A, st.B, prop);
  if (!pose) {
    const e = ease(t);
    // falls through: drops out of A, tumbling once, and lands at B's door
    pose = {
      x: lerp(st.A.x, st.B.x, e),
      y: lerp(st.A.y, st.B.y, t) + Math.sin(t * Math.PI) * innerHeight * 0.12,
      a: lerp(st.A.a, st.B.a, e) + Math.sin(t * Math.PI) * 0.6 + e * Math.PI * 2,
      s: 1,
    };
  }
  if (env.reduced) prop.el.style.opacity = t > 0.05 && t < 0.95 ? '0' : '';
  const x = pose.x - prop.cx;
  const y = pose.y - prop.cy;
  prop.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(pose.a || 0).toFixed(4)}rad) scale(${(pose.s ?? 1).toFixed(3)})`;
  // the golden rook leaves sparks between chapters too
  const now = performance.now();
  if (modes.gold && !env.reduced && st.pose && now - (st.sparkAt || 0) > 70 && Math.hypot(pose.x - st.pose.x, pose.y - st.pose.y) > 3) {
    st.sparkAt = now;
    burst(pose.x, pose.y, { count: 3, speed: 70, size: 3.5, gravity: 160, life: 0.55, shape: 'square', color: theme.accent });
  }
  st.pose = pose;
}

function leaveGap(g) {
  const side = g.p >= PB ? 'B' : 'A';
  if (AWAY.has(side === 'B' ? g.to : g.from)) {
    hide();
    return;
  }
  const kit = objects.kit(side === 'B' ? g.to : g.from);
  if (!kit) {
    st.mode = 'wait'; // the next chapter is still loading; hang at the door
    return;
  }
  const at = st.pose || (side === 'B' ? st.B : st.A);
  enterChapter(kit, { x: at.x, y: at.y, a: (at.a || 0) % (Math.PI * 2) }, side === 'B' ? 6 : 2);
  st.gap = null;
}

export const rook = {
  get prop() {
    return prop;
  },
  get kit() {
    return st.kit;
  },
  // hold the first drop (ARRIVAL waits for its letters to assemble)
  holdUntil(t) {
    st.heldUntil = t;
  },
  chapterReady() {
    wake();
  },
  update() {
    if (!prop) return false;
    const g = gapNow();
    if (g) {
      if (st.mode !== 'gap' || st.gap !== g) enterGap(g);
      paintGap(g);
      return false;
    }
    if (st.mode === 'gap' || st.mode === 'wait') {
      const last = st.gap;
      if (last) leaveGap(last);
      if (st.mode === 'wait') return false;
      return true;
    }
    const want = manager.active;
    if (AWAY.has(want)) {
      if (st.mode === 'chapter') hide();
      return false;
    }
    if (st.mode === 'chapter' && st.kit?.id === want) return false;
    const kit = objects.kit(want);
    if (!kit) return false;
    if (performance.now() < st.heldUntil) return true;
    // first visit or a jump: drop in from above
    enterChapter(kit, null, 0);
    return true;
  },
  resize() {
    const was = st.kit;
    leaveStage();
    prop.el.remove();
    make();
    st.mode = 'none';
    if (was) enterChapter(was, null, 0);
  },
  reset() {
    leaveStage();
    prop.el.remove();
    make();
    st.mode = 'none';
    st.seen.clear();
    st.heldUntil = performance.now() + 1900;
    wake();
  },
};

export function initRook(o) {
  objects = o;
  layer = document.createElement('div');
  layer.className = 'rook-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  make();
}

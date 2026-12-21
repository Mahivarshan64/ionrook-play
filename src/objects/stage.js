// The object layer for one chapter: real objects as physics bodies.
//
// A stage either borrows the chapter's own matter-js engine (GRAVITY, CHAOS,
// WORLD: props collide with the real letter bodies, the chapter steps it) or
// runs its own, with the chapter's letters as static proxy bodies so props
// can land on them (RUBBER, MAGNET and the rest).
//
// Every prop can be grabbed and thrown. After a few quiet seconds, anything
// knocked away from its spot flies back home.

import Matter from 'matter-js';
import { env } from '../core/env.js';
import { input, on as onInput } from '../core/input.js';
import { sound } from '../core/sound.js';
import { wake } from '../core/loop.js';
import { Spring } from '../core/spring.js';
import { OBJECTS, unit } from './registry.js';
import { shapeOf, makeImage } from './assets.js';
import { zonesFor } from '../core/safe.js';
import { modes } from '../core/chaosmode.js';
import { burst } from '../fx/particles.js';
import { theme } from '../fx/canvas.js';

const { Engine, Bodies, Body, Composite, Events, Constraint, Vertices, Sleeping, Vector } = Matter;

const STEP = 1000 / 120;
export const GRAB_GROUP = -7; // the grabbed prop and the chapter's cursor body never collide
const QUIET_MS = 5200;
const ALL = 0xffffffff;

// A quick squash and wobble back (taps, squeezes, landings).
// the visitor's last move or touch anywhere: the rook gets bored after 5s
let handAt = performance.now();
onInput('move', () => (handAt = performance.now()));
onInput('down', () => (handAt = performance.now()));
const BORED_MS = 5000;

export function squish(p, amt = 0.3) {
  p.sq.v += amt * 22;
  wake();
}

// Did the visitor send this prop flying (grabbed or thrown it lately)?
export const byUser = (p, ms = 4000) => !!p.data.userAt && performance.now() - p.data.userAt < ms;

// One object: a body plus the element that draws it. Not tied to a stage, so
// the rook can move between chapters.
export function createProp(name, size, x, y, { angle = 0, ...over } = {}) {
  const def = { ...OBJECTS[name], ...over };
  const s = shapeOf(name);
  const k = size / Math.max(s.w, s.h);
  const w = s.w * k;
  const h = s.h * k;
  const opts = {
    label: 'prop',
    density: def.density ?? 0.003,
    restitution: def.restitution ?? 0.1,
    friction: def.friction ?? 0.7,
    frictionStatic: (def.friction ?? 0.7) + 0.2,
    frictionAir: def.frictionAir ?? 0.012,
    isStatic: !!def.static,
    sleepThreshold: 60,
  };
  let body;
  let cx = w / 2;
  let cy = h / 2;
  let clip;
  if (def.shape === 'circle' || !s.hull) {
    const r = (Math.min(w, h) / 2) * (def.r || 0.95);
    body = Bodies.circle(x, y, r, opts);
    clip = `ellipse(${(w / 2) * 1.02}px ${(h / 2) * 1.02}px at 50% 50%)`;
  } else {
    const verts = Vertices.clockwiseSort(s.hull.map(([u, v]) => ({ x: u * w, y: v * h })));
    const c = Vertices.centre(verts);
    cx = c.x;
    cy = c.y;
    body = Body.create({ ...opts, position: { x, y }, vertices: verts });
    // hit area: the hull, pushed out a little past the traced edge
    clip = `polygon(${verts.map((p) => `${(c.x + (p.x - c.x) * 1.08).toFixed(1)}px ${(c.y + (p.y - c.y) * 1.08).toFixed(1)}px`).join(',')})`;
  }
  Body.setAngle(body, angle);

  const el = document.createElement('div');
  el.className = `prop prop-${name}`;
  el.style.width = w.toFixed(1) + 'px';
  el.style.height = h.toFixed(1) + 'px';
  el.style.transformOrigin = `${cx.toFixed(1)}px ${cy.toFixed(1)}px`;
  el.style.clipPath = clip;
  el.appendChild(makeImage(name, w, h));

  const prop = {
    name,
    def,
    body,
    el,
    w,
    h,
    cx,
    cy,
    size,
    home: { x, y, a: angle },
    sx: 1, // drawn scale, from base * squash * flip
    sy: 1,
    base: 1, // a behaviour's own scale (inflate, grow back)
    flip: 1, // -1 mirrors the picture (the plane flying left)
    sq: new Spring(0, { k: 420, d: 11 }), // squash: + wide and short, - tall and thin
    phase: Math.random() * 6.28, // idle breathing, out of step with its neighbours
    tilt: 0, // drawn-only extra angle (idle sway, the rook looking around)
    look: new Spring(0, { k: 60, d: 9 }), // the rook's head tilt
    turn: new Spring(1, { k: 90, d: 12 }), // the rook turning to look the other way
    homing: !def.static,
    grabbable: true,
    stage: null,
    returning: null,
    on: {},
    data: {},
    _paint: '',
    _sound: 0,
  };
  body.plugin.prop = prop;
  return prop;
}

export function createStage(section, opts = {}) {
  const o = {
    engine: null, // borrow a chapter engine (the chapter steps it)
    cursor: null, // that chapter's cursor body, if any
    gravity: 2.2,
    floor: () => section.clientHeight * (env.compact ? 0.8 : 0.93),
    host: section, // element the prop layer goes in (and whose box is the world)
    walls: undefined, // build floor/sides/ceiling: default only for an own engine
    ceiling: null, // () => y of the ceiling's underside (default far above)
    toLocal: null, // (clientX, clientY) => world point, for rotated hosts
    homes: null, // () => letters still in the text (borrowed engines)
    onHome: null, // (letter, prop, speed) a moving prop ran into one
    onProxy: null, // (ref, prop, speed) a prop hit a proxy letter (own engine)
    ...opts,
  };
  const own = !o.engine;
  const hasWalls = o.walls ?? own;
  const engine = o.engine || Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 });
  if (own) engine.gravity.y = o.gravity;
  const world = engine.world;

  const layer = document.createElement('div');
  layer.className = 'props';
  layer.setAttribute('aria-hidden', 'true');
  o.host.appendChild(layer);

  const props = new Set();
  let walls = [];
  let hud = [];
  let hudTop = [];
  let proxies = [];
  let W = 0;
  let H = 0;
  let U = 0;
  let acc = 0;
  let lastPoke = 0;
  let grab = null;
  let active = false;

  if (o.cursor) o.cursor.collisionFilter.group = GRAB_GROUP;

  function measure() {
    W = o.host.clientWidth;
    H = o.host.clientHeight;
    U = unit(W, H);
  }

  // the HUD's corners are solid: nothing comes to rest on the counter, the
  // sound toggle, the chapter label or the skip link (src/core/safe.js)
  // Bottom zones are solid. Top zones are sensors: things drop in from above
  // and must fall through them, so anything slow or resting inside one is
  // pushed down and out instead (keepOffTop, every frame).
  function buildHud() {
    if (hud.length) Composite.remove(world, hud);
    hud = [];
    hudTop = [];
    if (o.hud === false || o.host !== section) return;
    const fy = o.floor ? o.floor() : Infinity;
    for (const z of zonesFor(section)) {
      if (z.top) {
        hudTop.push(z);
        continue;
      }
      // a zone that only grazes the floor is already kept clear by the floor;
      // as a block it was a step, and a ball landing on its corner rolled off
      // into the dominoes on load
      if (z.y > fy - 30) continue;
      hud.push(Bodies.rectangle(z.x + z.w / 2, z.y + z.h / 2, z.w, z.h, { isStatic: true, label: 'hud', friction: 0.6, chamfer: { radius: 10 } }));
    }
    Composite.add(world, hud);
  }

  function keepOffTop() {
    if (!hudTop.length) return;
    for (const b of Composite.allBodies(world)) {
      if (b.isStatic || b.label === 'cursor' || b.collisionFilter.group === GRAB_GROUP) continue;
      if (Math.hypot(b.velocity.x, b.velocity.y) > 3) continue; // still falling: let it
      const bb = b.bounds;
      for (const z of hudTop) {
        if (bb.max.x < z.x || bb.min.x > z.x + z.w || bb.max.y < z.y || bb.min.y > z.y + z.h) continue;
        const dy = z.y + z.h - bb.min.y;
        Body.translate(b, { x: 0, y: Math.min(dy, Math.max(2, dy * 0.25)) });
        Sleeping.set(b, false);
      }
    }
  }

  function buildWalls() {
    buildHud();
    if (!hasWalls) return;
    if (walls.length) Composite.remove(world, walls);
    const t = 400;
    const fy = o.floor();
    const cy = o.ceiling ? o.ceiling() : -H * 1.2;
    walls = [
      Bodies.rectangle(W / 2, fy + t / 2, W * 3, t, { isStatic: true, label: 'floor', friction: 0.9 }),
      Bodies.rectangle(-t / 2, H / 2 - H, t, H * 4, { isStatic: true, label: 'wall' }),
      Bodies.rectangle(W + t / 2, H / 2 - H, t, H * 4, { isStatic: true, label: 'wall' }),
      Bodies.rectangle(W / 2, cy - t / 2, W * 3, t, { isStatic: true, label: 'ceiling' }),
    ];
    Composite.add(world, walls);
  }

  // static stand-ins for letters, so props can land on the word
  function setProxies(list) {
    if (proxies.length) Composite.remove(world, proxies);
    proxies = list.map((r) => {
      const b = Bodies.rectangle(r.x, r.y, r.w, r.h, {
        isStatic: true,
        label: 'proxy',
        friction: 0.8,
        chamfer: { radius: Math.min(r.w, r.h) * 0.1 },
      });
      if (r.a) Body.setAngle(b, r.a);
      b.plugin.ref = r.ref;
      return b;
    });
    Composite.add(world, proxies);
  }

  function local(x, y) {
    if (o.toLocal) return o.toLocal(x, y);
    const r = section.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  }

  function poke() {
    lastPoke = performance.now();
  }

  // ---------- grab and throw ----------
  function startGrab(prop, e) {
    if (!active || grab) return;
    e.playClaimed = true;
    e.propGrab = true;
    const b = prop.body;
    if (prop.returning) endReturn(prop);
    grab = { prop, c: null, t: performance.now(), x: e.clientX, y: e.clientY, moved: 0 };
    prop.data.userAt = performance.now();
    if (!b.isStatic && prop.grabbable) {
      const p = local(e.clientX, e.clientY);
      grab.c = Constraint.create({
        pointA: p,
        bodyB: b,
        pointB: Vector.rotate({ x: p.x - b.position.x, y: p.y - b.position.y }, -b.angle),
        stiffness: 0.2,
        damping: 0.1,
        length: 0,
      });
      Composite.add(world, grab.c);
      b.collisionFilter.group = GRAB_GROUP;
      Sleeping.set(b, false);
      prop.el.classList.add('is-held');
    }
    try {
      prop.el.setPointerCapture(e.pointerId);
    } catch {
      /* capture is a nicety */
    }
    prop.on.grab?.(prop);
    poke();
    wake();
  }

  function endGrab() {
    if (!grab) return;
    const g = grab;
    const prop = g.prop;
    grab = null;
    const tap = performance.now() - g.t < 320 && g.moved < 12;
    let speed = 0;
    if (g.c) {
      Composite.remove(world, g.c);
      prop.body.collisionFilter.group = 0;
      prop.el.classList.remove('is-held');
      // flick: pointer velocity (px/s) to body velocity (px/step), as in the letter rig
      const cap = 70;
      const vx = Math.max(-cap, Math.min(cap, input.vx / 60));
      const vy = Math.max(-cap, Math.min(cap, input.vy / 60));
      speed = Math.hypot(vx, vy);
      if (speed > 4) Body.setVelocity(prop.body, { x: vx, y: vy });
    }
    prop.data.userAt = performance.now();
    if (tap) prop.on.tap?.(prop);
    prop.on.release?.(prop, { speed, tap });
    poke();
    wake();
  }

  // ---------- adding things ----------
  function adopt(prop) {
    prop.stage = api;
    props.add(prop);
    Composite.add(world, prop.body);
    layer.appendChild(prop.el);
    prop._paint = '';
    if (!prop._wired) {
      prop._wired = true;
      prop.el.addEventListener('pointerdown', (e) => e.button <= 0 && prop.stage?.startGrab(prop, e));
      const end = () => prop.stage?.endGrab(prop);
      prop.el.addEventListener('pointerup', end);
      prop.el.addEventListener('pointercancel', end);
      prop.el.addEventListener('lostpointercapture', end);
    }
    wake();
    return prop;
  }

  function release(prop) {
    if (grab?.prop === prop) endGrab();
    if (prop.returning) endReturn(prop);
    props.delete(prop);
    Composite.remove(world, prop.body);
    if (prop.stage === api) prop.stage = null;
  }

  function add(name, x, y, opt = {}) {
    const p = createProp(name, U * (OBJECTS[name]?.size || 1) * (opt.scale || 1), x, y, opt);
    if (opt.home) p.home = { a: 0, ...opt.home };
    return adopt(p);
  }

  function remove(prop) {
    release(prop);
    prop.el.remove();
  }

  function clear() {
    for (const p of [...props]) if (!p.keep) remove(p);
  }

  // ---------- going home ----------
  function displaced(p) {
    const b = p.body;
    const da = Math.abs(((b.angle - p.home.a + Math.PI) % (Math.PI * 2)) - Math.PI);
    return Math.hypot(b.position.x - p.home.x, b.position.y - p.home.y) > 36 || da > 0.5;
  }

  function startReturn(p) {
    const b = p.body;
    p.returning = { t: 0, x: b.position.x, y: b.position.y, a: b.angle };
    // unwind to the nearest turn so it doesn't spin home five times
    const turns = Math.round((b.angle - p.home.a) / (Math.PI * 2));
    p.returning.a -= turns * Math.PI * 2;
    Body.setAngle(b, p.returning.a);
    b.collisionFilter.mask = 0;
    p.on.leave?.(p);
  }

  function endReturn(p) {
    p.returning = null;
    p.body.collisionFilter.mask = ALL;
    Sleeping.set(p.body, false);
  }

  function stepReturn(p, dt) {
    const r = p.returning;
    r.t = Math.min(1, r.t + dt / (env.reduced ? 0.001 : 0.75));
    const e = r.t < 0.5 ? 4 * r.t ** 3 : 1 - (-2 * r.t + 2) ** 3 / 2;
    const hop = env.reduced ? 0 : Math.sin(r.t * Math.PI) * Math.min(160, H * 0.18);
    const b = p.body;
    Body.setPosition(b, { x: r.x + (p.home.x - r.x) * e, y: r.y + (p.home.y - r.y) * e - hop });
    Body.setAngle(b, r.a + (p.home.a - r.a) * e);
    Body.setVelocity(b, { x: 0, y: 0 });
    Body.setAngularVelocity(b, 0);
    if (r.t >= 1) {
      endReturn(p);
      p.on.home?.(p);
    }
  }

  // ---------- impacts ----------
  Events.on(engine, 'collisionStart', (ev) => {
    for (const pair of ev.pairs) {
      const a = pair.bodyA.parent || pair.bodyA;
      const b = pair.bodyB.parent || pair.bodyB;
      const pa = a.plugin.prop;
      const pb = b.plugin.prop;
      if (!pa && !pb) continue;
      const rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      for (const [p, other] of [
        [pa, b],
        [pb, a],
      ]) {
        if (!p || p.stage !== api) continue;
        if (rel > 2.2) hitSound(p, rel);
        // landing: squash wide and short (about 1.1 x 0.9 at a hard hit), spring back
        if (rel > 3 && other.label !== 'cursor' && grab?.prop !== p) squish(p, Math.min(0.13, rel / 95));
        if (other.label === 'proxy' && rel > 1.5) o.onProxy?.(other.plugin.ref, p, rel);
        p.on.hit?.(p, other, rel);
        if (other.label === 'cursor' || (other.plugin.prop && rel > 3)) poke();
      }
    }
  });

  function hitSound(p, rel) {
    const now = performance.now();
    if (now - p._sound < 70) return;
    p._sound = now;
    const amt = Math.min(1, rel / 18);
    if (p.def.mat === 'thud') sound.thud(p.size * 1.3, amt);
    else if (p.def.mat === 'tick') sound.tick(p.size * 0.6);
  }

  // buoyant props (the balloon) pull against gravity a little, but only up
  // to the HUD line: above it they lose lift and bob back down, so the
  // balloon floats just under the counter, in reach, never off the top
  Events.on(engine, 'beforeUpdate', () => {
    const ceil = Math.max(0, ...hudTop.map((z) => z.y + z.h), env.compact ? H * 0.12 : 0);
    for (const p of props) {
      if (!p.def.buoyant || p.returning || p.body.isSleeping) continue;
      if (p.body.bounds.min.y < ceil && grab?.prop !== p) continue;
      const g = engine.gravity;
      const f = p.body.mass * g.scale * p.def.buoyant;
      Body.applyForce(p.body, p.body.position, { x: -g.x * f, y: -g.y * f });
    }
  });

  // chaos mode (an unlock): on a stage with its own engine, gravity wanders
  // up to about 50 degrees either way every few seconds, and props bounce.
  // Under reduced motion only the bounce: nothing moves on its own.
  let tilt = 0;
  let tiltTo = 0;
  let nextTilt = 0;
  let wasChaos = false;
  Events.on(engine, 'beforeUpdate', () => {
    if (modes.chaos !== wasChaos) {
      wasChaos = modes.chaos;
      for (const p of props) {
        if (p.body.isStatic) continue;
        const r = modes.chaos ? Math.max(0.72, p.def.restitution ?? 0.1) : p.def.restitution ?? 0.1;
        for (const part of p.body.parts) part.restitution = r;
        Sleeping.set(p.body, false);
      }
    }
    if (!own) return;
    const now = performance.now();
    if (modes.chaos && !env.reduced) {
      if (now > nextTilt) {
        nextTilt = now + 2600 + Math.random() * 2400;
        tiltTo = (Math.random() - 0.5) * 1.75;
        for (const p of props) if (!p.body.isStatic) Sleeping.set(p.body, false);
      }
    } else tiltTo = 0;
    if (tilt === tiltTo) return;
    tilt += (tiltTo - tilt) * 0.04;
    if (Math.abs(tilt - tiltTo) < 0.002) tilt = tiltTo;
    engine.gravity.x = Math.sin(tilt) * o.gravity;
    engine.gravity.y = Math.cos(tilt) * o.gravity;
  });

  // the golden rook (an unlock) leaves a few sparks when it moves fast
  let sparkAt = 0;
  function sparkle(p) {
    const v = p.body.velocity;
    if (!modes.gold || env.reduced || Math.hypot(v.x, v.y) < 5) return;
    const now = performance.now();
    if (now - sparkAt < 70) return;
    sparkAt = now;
    const r = layer.getBoundingClientRect();
    burst(r.left + p.body.position.x, r.top + p.body.position.y, { count: 3, speed: 70, size: 3.5, gravity: 160, life: 0.55, shape: 'square', color: theme.accent });
  }

  // borrowed engines: letters still in the text have no body, so a fast prop
  // knocks them loose by overlap
  function sweepHomes() {
    if (!o.homes || !o.onHome) return;
    const list = o.homes();
    for (const p of props) {
      if (p.returning) continue;
      const v = p.body.velocity;
      const speed = Math.hypot(v.x, v.y);
      if (speed < 2.5) continue;
      const bb = p.body.bounds;
      for (const l of list) {
        if (l.state !== 'home') continue;
        if (bb.max.x < l.hx - l.w * 0.4 || bb.min.x > l.hx + l.w * 0.4) continue;
        if (bb.max.y < l.hy - l.h * 0.4 || bb.min.y > l.hy + l.h * 0.4) continue;
        o.onHome(l, p, speed);
      }
    }
  }

  // ---------- frame ----------
  function paint(p) {
    const b = p.body;
    const x = b.position.x - p.cx;
    const y = b.position.y - p.cy;
    const key = ((x * 4) | 0) + ',' + ((y * 4) | 0) + ',' + (((b.angle + p.tilt) * 500) | 0) + ',' + ((p.sx * 500) | 0) + ',' + ((p.sy * 500) | 0);
    if (key === p._paint) return;
    p._paint = key;
    p.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(b.angle + p.tilt).toFixed(4)}rad) scale(${p.sx.toFixed(3)},${p.sy.toFixed(3)})`;
  }

  // bored rook: tilt one way, back, turn round and tilt the other, back
  function lookAround(p, dt, idle) {
    let tilt = 0;
    let turn = 1;
    if (idle >= 0) {
      const k = Math.floor(idle / 1500) % 4;
      tilt = [-0.13, 0, 0.11, 0][k];
      turn = k === 2 || k === 3 ? -1 : 1;
    }
    p.look.target = tilt;
    p.turn.target = turn;
    if (!p.look.idle) p.look.step(dt);
    if (!p.turn.idle) p.turn.step(dt);
  }

  function update(dt) {
    let busy = false;
    if (grab) {
      busy = true;
      grab.moved = Math.max(grab.moved, Math.hypot(input.x - grab.x, input.y - grab.y));
      if (grab.c) {
        const p = local(input.x, input.y);
        grab.c.pointA.x = p.x;
        grab.c.pointA.y = p.y;
      }
      poke();
    }
    if (own && active) {
      acc += dt * 1000;
      let n = 0;
      while (acc >= STEP && n < 4) {
        Engine.update(engine, STEP);
        acc -= STEP;
        n++;
      }
      if (n >= 4) acc = 0;
    }
    if (active) {
      sweepHomes();
      keepOffTop();
    }
    const now = performance.now();
    const quiet = now - lastPoke > QUIET_MS;
    // idle life: resting props breathe a little; the rook looks around when bored
    const life = active && !env.reduced;
    const t = now / 1000;
    const bored = life && now - handAt > BORED_MS;
    if (life) busy = true;
    for (const p of props) {
      const b = p.body;
      if (p.returning) {
        stepReturn(p, dt);
        busy = true;
      } else if (!b.isStatic && grab?.prop !== p) {
        // lost: thrown out of the world entirely
        if (b.position.y > H + 600 || b.position.x < -600 || b.position.x > W + 600 || b.position.y < -H * 2) {
          Body.setPosition(b, { x: p.home.x, y: -p.h });
          Body.setVelocity(b, { x: 0, y: 0 });
          p.on.lost?.(p);
        } else if (active && quiet && p.homing && displaced(p) && (b.isSleeping || Math.hypot(b.velocity.x, b.velocity.y) < 0.4)) {
          startReturn(p);
        }
      }
      p.on.step?.(p, dt);
      if (!p.sq.idle) {
        p.sq.step(dt);
        busy = true;
      }
      const resting = life && (b.isSleeping || b.isStatic) && !p.returning && grab?.prop !== p;
      const br = resting ? Math.sin(t * 1.9 + p.phase) * 0.014 : 0;
      if (p.isRook) {
        lookAround(p, dt, resting && bored ? now - handAt - BORED_MS : -1);
        sparkle(p);
      }
      p.tilt = p.look.x + (resting && !p.isRook ? Math.sin(t * 0.8 + p.phase * 2) * 0.01 : 0);
      p.sx = p.base * (1 + p.sq.x - br * 0.4) * p.flip * p.turn.x;
      p.sy = p.base * (1 - p.sq.x + br);
      if (!b.isSleeping && !b.isStatic) busy = true;
      paint(p);
    }
    return busy;
  }

  const api = {
    section,
    engine,
    world,
    layer,
    props,
    own,
    add,
    adopt,
    release,
    remove,
    clear,
    setProxies,
    startGrab,
    endGrab(prop) {
      if (grab?.prop === prop) endGrab();
    },
    poke,
    update,
    local,
    get unit() {
      return U;
    },
    get width() {
      return W;
    },
    get height() {
      return H;
    },
    get floorY() {
      return o.floor();
    },
    get grabbing() {
      return grab?.prop || null;
    },
    get active() {
      return active;
    },
    set active(v) {
      active = v;
      if (!v) endGrab();
      else wake();
    },
    resize() {
      measure();
      buildWalls();
    },
    sendHome(p) {
      if (!p.returning && !p.body.isStatic) startReturn(p);
    },
  };

  measure();
  buildWalls();
  return api;
}

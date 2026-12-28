// Shared matter-js rig for letter chapters.
// A letter is 'home' (no body, sits in the text), 'loose' (a rigid body in the
// world) or 'return' (springing back to its home slot). Everything is in the
// section's own pixel space. Only the active chapter calls step().

import Matter from 'matter-js';
import { env } from './env.js';
import { Spring } from './spring.js';
import { paint } from './letters.js';
import { sound } from './sound.js';
import { ui, rebuilt } from './ui.js';

const { Engine, Bodies, Body, Composite, Events, Query, Constraint } = Matter;

const STEP = 1000 / 120; // two physics substeps per 60fps frame: heavy bodies, no tunnelling

export function createRig(section, letters, opts = {}) {
  const o = {
    gravity: 2.2,
    restitution: 0.12,
    friction: 0.7,
    frictionStatic: 0.9,
    frictionAir: 0.012,
    density: 0.004,
    floor: () => section.clientHeight * (env.compact ? 0.8 : 0.93),
    rebuildMs: 3400,
    cursorRadius: () => (env.touch ? 34 : 26),
    squash: null, // (letter, amount) => void, for variable-axis squash
    ...opts,
  };

  const engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
  engine.gravity.y = o.gravity;
  const world = engine.world;
  let walls = [];
  let W = 0;
  let H = 0;
  let acc = 0;
  let lastPoke = 0;
  let lastUser = -1e9; // the visitor's hand was in this chapter (cursor, grab)
  // standing keepers (dominoes) are frozen until the visitor's hand first
  // shows up: props and the rook dropping in on arrival can't tip the row
  let handSeen = false;
  function handIn() {
    lastUser = performance.now();
    if (handSeen) return;
    handSeen = true;
    for (const l of letters) {
      if (!l.keepBody || !l.body?.isStatic) continue;
      Body.setStatic(l.body, false);
      Matter.Sleeping.set(l.body, false);
    }
  }
  let rebuilding = false;
  let grab = null;
  const bodyToLetter = new Map();
  const extras = new Set(); // non-letter bodies a chapter adds (typed letters etc.)

  const cursor = Bodies.circle(-9999, -9999, o.cursorRadius(), {
    isStatic: true,
    label: 'cursor',
    restitution: 0.4,
    friction: 0.2,
  });
  Composite.add(world, cursor);
  const cur = { x: -9999, y: -9999, fromX: -9999, fromY: -9999, on: false };

  const ret = o.returnSpring || { k: 150, d: 15 };
  for (const l of letters) {
    l.state = 'home';
    l.body = null;
    l.sx = new Spring(0, ret);
    l.sy = new Spring(0, ret);
    l.sa = new Spring(0, { k: ret.k, d: ret.d - 1 });
    l.sq = new Spring(0, { k: 520, d: 16 });
  }

  function buildWalls() {
    W = section.clientWidth;
    H = section.clientHeight;
    if (walls.length) Composite.remove(world, walls);
    const t = 400;
    const floorY = o.floor();
    walls = [
      Bodies.rectangle(W / 2, floorY + t / 2, W * 3, t, { isStatic: true, label: 'floor', friction: 0.9 }),
      Bodies.rectangle(-t / 2, H / 2 - H, t, H * 4, { isStatic: true, label: 'wall' }),
      Bodies.rectangle(W + t / 2, H / 2 - H, t, H * 4, { isStatic: true, label: 'wall' }),
      Bodies.rectangle(W / 2, -H * 1.2 - t / 2, W * 3, t, { isStatic: true, label: 'ceiling' }),
    ];
    Composite.add(world, walls);
  }
  buildWalls();

  function looseCount() {
    let n = extras.size;
    for (const l of letters) if (l.state === 'loose') n++;
    return n;
  }

  // keepBody letters (dominoes) live in the world while standing; they only
  // count as broken once knocked away from their resting spot.
  function displaced(l) {
    if (!l.keepBody) return true;
    const b = l.body;
    return Math.hypot(b.position.x - l.rest.x, b.position.y - l.rest.y) > 8 || Math.abs(b.angle) > 0.2;
  }
  function brokenCount() {
    let n = 0;
    for (const l of letters) if (l.state === 'loose' && displaced(l)) n++;
    return n;
  }

  function makeBody(l, x, y, angle) {
    const b = Bodies.rectangle(x, y, l.w * 0.9, l.h * 0.9, {
      chamfer: { radius: Math.min(l.w, l.h) * 0.08 },
      restitution: o.restitution,
      friction: o.friction,
      frictionStatic: o.frictionStatic,
      frictionAir: o.frictionAir,
      density: o.density,
      sleepThreshold: 50,
      label: 'letter',
    });
    Body.setAngle(b, angle);
    return b;
  }

  // Free a letter into the world. Returns false if the body cap is hit.
  // quiet: knocked loose by something the visitor didn't do (the rook landing):
  // it falls, but doesn't count as broken or as a find
  function loosen(l, { vx = 0, vy = 0, spin = 0, silent = false, quiet = false } = {}) {
    if (l.state === 'loose') return true;
    if (looseCount() >= env.bodyCap) return false;
    let x = l.state === 'return' ? l.hx + l.sx.x : l.hx;
    let y = l.state === 'return' ? l.hy + l.sy.x : l.hy;
    const a = l.state === 'return' ? l.sa.x : 0;
    if (silent && l.keepBody) {
      x = l.rest.x;
      y = l.rest.y;
    }
    if (l.state === 'home' && !silent && !quiet) {
      ui.broke(1);
      o.onLoosen?.(l);
      handIn();
    }
    l.state = 'loose';
    l.counted = !silent && !quiet;
    l.credited = false;
    l.body = makeBody(l, x, y, a);
    if (silent && l.keepBody && !handSeen) Body.setStatic(l.body, true);
    else {
      Body.setVelocity(l.body, { x: vx, y: vy });
      Body.setAngularVelocity(l.body, spin);
    }
    bodyToLetter.set(l.body, l);
    Composite.add(world, l.body);
    l.el.classList.add('is-loose');
    if (!silent) {
      l.el.classList.add('is-hot');
      poke();
    }
    return true;
  }

  function poke() {
    lastPoke = performance.now();
    rebuilding = false;
  }

  // Spring every loose letter back home, a beat apart.
  function rebuildAll({ silent = false } = {}) {
    let i = 0;
    const order = letters.filter((l) => l.state === 'loose' && displaced(l)).sort((a, b) => a.index - b.index);
    for (const l of order) {
      const b = l.body;
      if (grab && grab.body === b) release();
      Composite.remove(world, b);
      bodyToLetter.delete(b);
      l.body = null;
      l.state = 'return';
      l.sx.x = b.position.x - l.hx;
      l.sy.x = b.position.y - l.hy;
      // unwind to the nearest upright so letters don't spin back 5 times
      const turns = Math.round(b.angle / (Math.PI * 2));
      l.sa.x = b.angle - turns * Math.PI * 2;
      l.sx.v = l.sy.v = l.sa.v = 0;
      l.sx.target = l.sy.target = l.sa.target = 0;
      l.delay = env.reduced ? 0 : i++ * 0.045;
      l.el.classList.remove('is-hot', 'is-loose');
    }
    if (order.length && !silent) {
      sound.whoosh(0.35, true);
      setTimeout(() => rebuilt(), env.reduced ? 0 : 420 + order.length * 45);
    }
    o.onRebuild?.();
    rebuilding = true;
  }

  // ---------- pointer ----------
  function letterAtHome(p) {
    for (const l of letters) {
      if (l.state !== 'home') continue;
      if (Math.abs(p.x - l.hx) < l.w / 2 && Math.abs(p.y - l.hy) < l.h / 2) return l;
    }
    return null;
  }

  function startGrab(p) {
    const bodies = [...bodyToLetter.keys(), ...extras];
    let body = Query.point(bodies, p)[0];
    if (!body) {
      const l = letterAtHome(p);
      if (l && loosen(l)) body = l.body;
    }
    if (!body) return null;
    const local = { x: p.x - body.position.x, y: p.y - body.position.y };
    const c = Constraint.create({
      pointA: { x: p.x, y: p.y },
      bodyB: body,
      pointB: Matter.Vector.rotate(local, -body.angle),
      stiffness: 0.18,
      damping: 0.08,
      length: 0,
    });
    Composite.add(world, c);
    Matter.Sleeping.set(body, false);
    grab = { c, body };
    handIn();
    poke();
    return bodyToLetter.get(body) || body;
  }

  function moveGrab(p) {
    if (!grab) return;
    grab.c.pointA.x = p.x;
    grab.c.pointA.y = p.y;
    poke();
  }

  // flick: hand the pointer's velocity to the body (px/s -> px/step)
  function release(vx = 0, vy = 0) {
    if (!grab) return;
    Composite.remove(world, grab.c);
    const k = 1 / 60;
    const cap = 70;
    const nvx = Math.max(-cap, Math.min(cap, vx * k));
    const nvy = Math.max(-cap, Math.min(cap, vy * k));
    if (Math.hypot(nvx, nvy) > 4) Body.setVelocity(grab.body, { x: nvx, y: nvy });
    if (Math.hypot(nvx, nvy) > 14) o.onFlick?.();
    grab = null;
    poke();
  }

  function setCursor(p, active) {
    if (!active) {
      cur.on = false;
      Body.setPosition(cursor, { x: -9999, y: -9999 });
      return;
    }
    if (!cur.on) {
      // appear without a velocity spike
      Body.setPosition(cursor, p);
      cur.fromX = cur.x = p.x;
      cur.fromY = cur.y = p.y;
      cur.on = true;
      return;
    }
    cur.x = p.x;
    cur.y = p.y;
    // a cursor merely resting over the chapter is not a hand: the row stays
    // frozen until it comes near (or a letter is knocked loose, or grabbed),
    // or the props dropping in on arrival tip it before anyone has played
    if (handSeen) lastUser = performance.now();
    else if (letters.some((l) => l.keepBody && l.rest && Math.abs(p.x - l.rest.x) < 90 && Math.abs(p.y - l.rest.y) < l.h * 0.5 + 70)) handIn();
  }

  // ---------- impacts: squash + sound ----------
  Events.on(engine, 'collisionStart', (ev) => {
    for (const pair of ev.pairs) {
      const a = pair.bodyA.parent || pair.bodyA;
      const b = pair.bodyB.parent || pair.bodyB;
      const rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
      if (rel < 2.5) continue;
      const byCursor = a.label === 'cursor' || b.label === 'cursor';
      for (const body of [a, b]) {
        const l = bodyToLetter.get(body);
        if (!l) continue;
        const amt = Math.min(0.32, rel * 0.022);
        l.sq.v += amt * 40;
        if (byCursor) {
          o.onShove?.(l, rel);
          continue;
        }
        sound.thud(l.size, Math.min(1, rel / 16));
        // a hard landing is the visitor's find only if their hand was in it
        if (rel > 11 && performance.now() - lastUser < 5000) o.onHardImpact?.(l, rel);
      }
    }
  });

  // Matter never tests a static body against a sleeping one, and the cursor
  // is static: a letter (or prop) that had settled let the cursor pass
  // straight through it. Wake whatever the cursor sweeps this frame.
  function wakeAlong(x0, y0, x1, y1) {
    const r = cursor.circleRadius + 6;
    const box = { min: { x: Math.min(x0, x1) - r, y: Math.min(y0, y1) - r }, max: { x: Math.max(x0, x1) + r, y: Math.max(y0, y1) + r } };
    for (const b of Composite.allBodies(world)) {
      if (b.isSleeping && Matter.Bounds.overlaps(b.bounds, box)) Matter.Sleeping.set(b, false);
    }
  }

  // ---------- frame ----------
  function step(dt) {
    acc += dt * 1000;
    let n = 0;
    const steps = Math.min(4, Math.floor(acc / STEP));
    const fx = cur.fromX;
    const fy = cur.fromY;
    if (cur.on) wakeAlong(fx, fy, cur.x, cur.y);
    while (acc >= STEP && n < 4) {
      n++;
      if (cur.on) {
        // walk the cursor body along this frame's path, one slice per substep
        const k = n / steps;
        Body.setPosition(cursor, { x: fx + (cur.x - fx) * k, y: fy + (cur.y - fy) * k }, true);
      }
      Engine.update(engine, STEP);
      acc -= STEP;
    }
    if (n >= 4) acc = 0;
    cur.fromX = cur.x;
    cur.fromY = cur.y;

    // dominoes: count the topple once, light them up
    for (const l of letters) {
      if (l.keepBody && l.state === 'loose' && !l.counted && displaced(l)) {
        l.counted = true;
        // knocked over by the rook or a chain the visitor didn't start: no credit
        if (performance.now() - lastUser > 5000) continue;
        l.credited = true;
        ui.broke(1);
        l.el.classList.add('is-hot');
        poke();
        o.onTopple?.(letters.filter((d) => d.keepBody && d.credited).length);
      }
    }

    if (!rebuilding && !grab && brokenCount() + extras.size > 0 && performance.now() - lastPoke > o.rebuildMs) {
      rebuildAll();
    }
    return render(dt);
  }

  function render(dt) {
    let busy = false;
    for (const l of letters) {
      l.sq.step(dt);
      const q = l.sq.x;
      if (Math.abs(q) > 0.002 || Math.abs(l.sq.v) > 0.01) busy = true;
      if (o.squash) o.squash(l, q);
      if (l.state === 'loose') {
        const b = l.body;
        paint(l, b.position.x - l.hx, b.position.y - l.hy, b.angle, 1 + q, 1 - q);
        if (!b.isSleeping) busy = true;
      } else if (l.state === 'return') {
        if (l.delay > 0) {
          l.delay -= dt;
          busy = true;
          paint(l, l.sx.x, l.sy.x, l.sa.x, 1 + q, 1 - q);
          continue;
        }
        l.sx.step(dt);
        l.sy.step(dt);
        l.sa.step(dt);
        paint(l, l.sx.x, l.sy.x, l.sa.x, 1 + q, 1 - q);
        if (l.sx.idle && l.sy.idle && l.sa.idle) {
          l.state = 'home';
          paint(l, 0, 0, 0, 1 + q, 1 - q);
          if (l.keepBody) loosen(l, { silent: true });
        } else busy = true;
      } else {
        paint(l, 0, 0, 0, 1 + q, 1 - q);
      }
    }
    for (const b of extras) if (!b.isSleeping) busy = true;
    return busy || !!grab || cur.on;
  }

  return {
    engine,
    world,
    cursor,
    letters,
    loosen,
    rebuildAll,
    poke,
    startGrab,
    moveGrab,
    release,
    setCursor,
    step,
    render,
    letterAtHome,
    get grabbing() {
      return !!grab;
    },
    get looseCount() {
      return looseCount();
    },
    addExtra(body) {
      extras.add(body);
      Composite.add(world, body);
      poke();
    },
    removeExtra(body) {
      extras.delete(body);
      Composite.remove(world, body);
    },
    extras,
    bodyToLetter,
    resize() {
      // snap everything home on a real resize: homes moved
      for (const l of letters) {
        if (l.body) {
          Composite.remove(world, l.body);
          bodyToLetter.delete(l.body);
          l.body = null;
        }
        l.state = 'home';
        l.el.classList.remove('is-hot', 'is-loose');
        l._paint = null;
        paint(l, 0, 0, 0);
      }
      for (const b of extras) Composite.remove(world, b);
      extras.clear();
      grab = null;
      const r = o.cursorRadius();
      if (Math.abs(r - cursor.circleRadius) > 0.5) Body.scale(cursor, r / cursor.circleRadius, r / cursor.circleRadius);
      buildWalls();
    },
    reset() {
      this.resize();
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
  };
}

export { Matter };

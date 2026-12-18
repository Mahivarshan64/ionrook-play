// 32. Cut the rope: a heavy word hangs from three ropes. Swipe through a rope
// to cut it (finger drag, or a fast mouse pass); the word swings on what's
// left. Cut all three and it drops, hits the floor and squashes. A few
// seconds later it is winched back up and re-tied.

import Matter from 'matter-js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { input } from '../core/input.js';
import { wake } from '../core/loop.js';
import { Spring } from '../core/spring.js';
import { burst } from '../fx/particles.js';

const { Engine, Bodies, Body, Composite, Constraint, Events } = Matter;
const STEP = 1000 / 120;
const SVGNS = 'http://www.w3.org/2000/svg';

// does segment p1-p2 cross segment p3-p4?
function crosses(p1, p2, p3, p4) {
  const d = (p2.x - p1.x) * (p4.y - p3.y) - (p2.y - p1.y) * (p4.x - p3.x);
  if (Math.abs(d) < 1e-6) return false;
  const t = ((p3.x - p1.x) * (p4.y - p3.y) - (p3.y - p1.y) * (p4.x - p3.x)) / d;
  const u = ((p3.x - p1.x) * (p2.y - p1.y) - (p3.y - p1.y) * (p2.x - p1.x)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

export default function rope(el) {
  const svg = el.querySelector('svg');
  const word = el.querySelector('.rope-word');
  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
  engine.gravity.y = 2;
  const world = engine.world;
  let W = 0;
  let H = 0;
  let body = null;
  let ropes = []; // {c, line, anchor, local, cut}
  let floorY = 0;
  let acc = 0;
  let last = null; // previous pointer point, local
  let state = 'hang'; // hang | down | lift
  let downAt = 0;
  let lastCut = 0;
  let size = { w: 0, h: 0 };
  let ow = 0;
  let oh = 0;
  const sq = new Spring(0, { k: 420, d: 13 });
  const lift = { t: 0, from: null };
  let ghosts = []; // cut rope ends falling away: {line, x, y, vy, life}

  function build() {
    W = el.clientWidth;
    H = el.clientHeight;
    if (!W) return;
    Composite.clear(world, false);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.textContent = '';
    word.style.transform = '';
    ow = word.offsetWidth;
    oh = word.offsetHeight;
    size = { w: ow, h: oh * 0.72 };
    floorY = H - 52; // lands above the caption
    Composite.add(world, [
      Bodies.rectangle(W / 2, floorY + 50, W * 3, 100, { isStatic: true, label: 'floor', friction: 0.9 }),
      Bodies.rectangle(-50, H / 2, 100, H * 3, { isStatic: true }),
      Bodies.rectangle(W + 50, H / 2, 100, H * 3, { isStatic: true }),
    ]);
    hang();
  }

  function home() {
    return { x: W / 2, y: Math.min(H * 0.42, 40 + size.h * 2.2) };
  }

  function hang() {
    if (body) Composite.remove(world, body);
    const h = home();
    body = Bodies.rectangle(h.x, h.y, size.w * 0.96, size.h, {
      density: 0.004,
      frictionAir: 0.012,
      restitution: 0.05,
      friction: 0.8,
      chamfer: { radius: 8 },
      label: 'word',
    });
    Composite.add(world, body);
    ropes.forEach((r) => r.c && Composite.remove(world, r.c));
    ropes = [-0.4, 0, 0.4].map((k, i) => {
      const anchor = { x: W / 2 + k * Math.min(W * 0.9, size.w * 1.5), y: 0 };
      const local = { x: k * size.w * 0.9, y: -size.h / 2 };
      const c = Constraint.create({
        pointA: anchor,
        bodyB: body,
        pointB: local,
        length: Math.hypot(h.x + local.x - anchor.x, h.y + local.y - anchor.y),
        stiffness: 0.7,
        damping: 0.04,
      });
      Composite.add(world, c);
      const line = document.createElementNS(SVGNS, 'line');
      line.setAttribute('class', 'rope-line');
      svg.appendChild(line);
      return { c, line, anchor, local, cut: false, i };
    });
    state = 'hang';
  }

  function worldPoint(local) {
    const a = body.angle;
    return { x: body.position.x + local.x * Math.cos(a) - local.y * Math.sin(a), y: body.position.y + local.x * Math.sin(a) + local.y * Math.cos(a) };
  }

  function cut(r, at) {
    r.cut = true;
    Composite.remove(world, r.c);
    r.line.remove();
    lastCut = performance.now();
    sound.snip();
    ui.broke(1);
    const box = el.getBoundingClientRect();
    burst(box.left + at.x, box.top + at.y, { count: 8, speed: 260, size: 4, gravity: 900, shape: 'square' });
    // the two loose ends fall away and fade
    const end = worldPoint(r.local);
    for (const [x1, y1, x2, y2] of [
      [r.anchor.x, r.anchor.y, at.x, at.y],
      [at.x, at.y, end.x, end.y],
    ]) {
      const line = document.createElementNS(SVGNS, 'line');
      line.setAttribute('class', 'rope-line');
      svg.appendChild(line);
      ghosts.push({ line, x1, y1, x2, y2, vy: 0, life: 0.7 });
    }
    Body.setAngularVelocity(body, body.angularVelocity + (r.local.x > 0 ? -0.04 : r.local.x < 0 ? 0.04 : 0));
    if (ropes.every((q) => q.cut)) {
      state = 'down';
      find('rope');
    }
    wake();
  }

  function trySwipe(p) {
    if (state !== 'hang' || !last) return;
    for (const r of ropes) {
      if (r.cut) continue;
      const end = worldPoint(r.local);
      if (crosses(last, p, r.anchor, end)) {
        // where the swipe crossed: close enough to the midpoint of the swipe
        cut(r, { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 });
      }
    }
  }

  const local = (x, y) => {
    const r = el.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };
  el.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    last = local(e.clientX, e.clientY);
  });
  el.addEventListener('pointermove', (e) => {
    const p = local(e.clientX, e.clientY);
    // a finger or pressed mouse cuts; a bare mouse cuts only when it's fast
    if (input.down || input.speed > 650) trySwipe(p);
    last = p;
  });
  el.addEventListener('pointerleave', () => (last = null));

  Events.on(engine, 'collisionStart', (ev) => {
    for (const pair of ev.pairs) {
      const labels = pair.bodyA.label + pair.bodyB.label;
      if (!labels.includes('word') || !labels.includes('floor')) continue;
      const v = Math.abs(body.velocity.y);
      if (v < 3) continue;
      sq.v += Math.min(14, v * 0.9);
      sound.thud(220, Math.min(1, v / 18));
      if (state === 'down' && !downAt) {
        downAt = performance.now();
        ui.broke(2);
      }
    }
  });

  function rebuild() {
    // winch it back up: a static tween from where it lies to the hanging spot
    state = 'lift';
    lift.t = 0;
    lift.from = { x: body.position.x, y: body.position.y, a: body.angle % (Math.PI * 2) };
    Body.setStatic(body, true);
    downAt = 0;
    sound.whoosh(0.35, true);
  }

  function render() {
    const sqz = sq.x;
    const lw = Math.max(0.7, 1 + sqz * 0.45);
    // squash from the bottom edge, the way a heavy thing lands
    word.style.transform = `translate(${(body.position.x - ow / 2).toFixed(1)}px, ${(body.position.y - oh / 2).toFixed(1)}px) rotate(${body.angle.toFixed(4)}rad) translateY(${((oh * 0.36) * (1 - 1 / lw)).toFixed(1)}px) scale(${lw.toFixed(3)}, ${(1 / lw).toFixed(3)})`;
    for (const r of ropes) {
      if (r.cut) continue;
      const end = worldPoint(r.local);
      r.line.setAttribute('x1', r.anchor.x.toFixed(1));
      r.line.setAttribute('y1', r.anchor.y.toFixed(1));
      r.line.setAttribute('x2', end.x.toFixed(1));
      r.line.setAttribute('y2', end.y.toFixed(1));
    }
  }

  return {
    activate() {
      if (!body || el.clientWidth !== W) build();
    },
    update(dt, now) {
      if (!body) return false;
      sq.step(dt);
      if (state === 'lift') {
        lift.t += dt / (env.reduced ? 0.01 : 0.9);
        const k = Math.min(1, lift.t);
        const e = 1 - Math.pow(1 - k, 3);
        const h = home();
        Body.setPosition(body, { x: lift.from.x + (h.x - lift.from.x) * e, y: lift.from.y + (h.y - lift.from.y) * e });
        Body.setAngle(body, lift.from.a * (1 - e));
        if (k >= 1) {
          Body.setStatic(body, false);
          hang();
          ui.toast('fixed it. again.');
        }
      } else {
        acc += dt * 1000;
        let n = 0;
        while (acc >= STEP && n < 4) {
          Engine.update(engine, STEP);
          acc -= STEP;
          n++;
        }
        if (n >= 4) acc = 0;
        if (state === 'down' && downAt && now - downAt > 2600) rebuild();
        // a half-cut word gets re-tied after a quiet spell too
        if (state === 'hang' && ropes.some((r) => r.cut) && now - lastCut > 5200) rebuild();
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const gh = ghosts[i];
        gh.life -= dt;
        gh.vy += 900 * dt;
        gh.y1 += gh.vy * dt;
        gh.y2 += gh.vy * dt;
        gh.line.setAttribute('x1', gh.x1.toFixed(1));
        gh.line.setAttribute('y1', gh.y1.toFixed(1));
        gh.line.setAttribute('x2', gh.x2.toFixed(1));
        gh.line.setAttribute('y2', gh.y2.toFixed(1));
        gh.line.style.opacity = Math.max(0, gh.life / 0.7).toFixed(2);
        if (gh.life <= 0) {
          gh.line.remove();
          ghosts.splice(i, 1);
        }
      }
      render();
      const moving = Math.abs(body.velocity.x) + Math.abs(body.velocity.y) + Math.abs(body.angularVelocity) * 30 > 0.05;
      return moving || state !== 'hang' || ropes.some((r) => r.cut) || ghosts.length > 0 || !sq.idle || input.present;
    },
    resize(reason) {
      if (reason === 'resize') build();
    },
    reset() {
      if (W) build();
    },
  };
}

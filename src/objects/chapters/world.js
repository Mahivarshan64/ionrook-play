// WORLD: planet and paper plane in the letters' own world (the rotating
// stage's space), and the moon button wears the moon. The rook hangs from
// its own string like the letters do. Scroll fast and the paper plane takes
// off across the chapter; catch it in the air.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { find } from '../../core/finds.js';
import { sound } from '../../core/sound.js';
import { wake } from '../../core/loop.js';
import { chapterKit } from '../kit.js';
import { squish } from '../stage.js';

const { Body, Composite, Constraint } = Matter;
const FLY_SPEED = 2200; // px/s of scrolling that launches the plane

export default function setup(ctx) {
  const w = ctx.instance;
  const host = w.stage;
  const svg = host.querySelector('.strings');
  let rope = null; // { c, line }

  const kit = chapterKit(ctx, {
    stage: {
      engine: w.engine,
      cursor: w.cursor,
      host,
      walls: true,
      toLocal: (x, y) => w.toStage(x, y),
      // under the hint and the moon, so props never sit on the copy
      floor: () => {
        const copy = ctx.section.querySelector('.chapter-copy');
        const y = copy.offsetTop + copy.offsetHeight + 8 - host.offsetTop;
        return Math.min(y, ctx.section.clientHeight * 0.97 - host.offsetTop);
      },
      ceiling: () => 0,
    },
    spots: (s, names) =>
      names.map((n, i) => ({ x: s.width * (env.compact ? [0.18, 0.82][i] ?? 0.5 : [0.08, 0.92, 0.84][i] ?? 0.5), on: s.floorY })),
    placed(k) {
      for (const p of k.byName('paper-plane')) wirePlane(p);
    },
  });
  const { stage } = kit;

  // ---------- the rook on a string ----------
  // hang it in the widest gap between letters, level with their tops
  function hangPoint() {
    const xs = w.letters.map((l) => [l.sx0 - l.w / 2, l.sx0 + l.w / 2]).sort((a, b) => a[0] - b[0]);
    let best = { x: stage.width / 2, gap: 0 };
    let prev = 0;
    for (const [a, b] of [...xs, [stage.width, stage.width]]) {
      if (a - prev > best.gap) best = { x: (prev + a) / 2, gap: a - prev };
      prev = Math.max(prev, b);
    }
    const top = Math.min(...w.letters.map((l) => l.sy0 - l.h / 2));
    return { x: best.x, top };
  }

  function hang(rook) {
    unhang();
    const h = hangPoint();
    const anchor = { x: h.x, y: 0 };
    const len = Math.max(40, h.top - 8);
    const c = Constraint.create({
      pointA: anchor,
      bodyB: rook.body,
      pointB: { x: 0, y: -rook.cy + 6 },
      length: len,
      stiffness: 0.9,
      damping: 0.02,
    });
    Composite.add(stage.world, c);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.classList.add('rook-string');
    rope = { c, line, anchor };
    rook.homing = false; // the string brings it back
    rook.home = { x: h.x, y: len + rook.cy - 6, a: 0 };
  }

  function unhang() {
    if (!rope) return;
    Composite.remove(stage.world, rope.c);
    rope.line.remove();
    rope = null;
  }

  function drawRope() {
    const r = kit.rook;
    if (!rope || !r) return;
    if (!rope.line.isConnected) svg.appendChild(rope.line); // the chapter rebuilds its strings on resize
    const b = r.body;
    const ox = 0;
    const oy = -r.cy + 6;
    const x = b.position.x + ox * Math.cos(b.angle) - oy * Math.sin(b.angle);
    const y = b.position.y + ox * Math.sin(b.angle) + oy * Math.cos(b.angle);
    rope.line.setAttribute('x1', rope.anchor.x.toFixed(1));
    rope.line.setAttribute('y1', rope.anchor.y.toFixed(1));
    rope.line.setAttribute('x2', x.toFixed(1));
    rope.line.setAttribute('y2', y.toFixed(1));
  }

  // ---------- the paper plane ----------
  function wirePlane(p) {
    p.data.fly = null;
    p.on.grab = (q) => {
      if (!q.data.fly) return;
      land(q);
      find('plane');
      sound.chime?.();
    };
    p.on.step = (q, dt) => {
      const f = q.data.fly;
      if (!f) return;
      f.t += dt;
      const b = q.body;
      // a glide: steady forward, a gentle swoop, gravity cancelled
      const vx = f.dir * stage.unit * 0.075;
      const vy = Math.sin(f.t * 2.6) * 1.6;
      Body.setVelocity(b, { x: vx, y: vy });
      Body.setAngle(b, f.dir * (0.12 + Math.sin(f.t * 2.6) * 0.12));
      const gone = f.dir > 0 ? b.position.x > stage.width + q.w : b.position.x < -q.w;
      if (gone || f.t > 6) {
        land(q);
        Body.setPosition(b, { x: q.home.x, y: -q.h });
      }
    };
  }

  function launch() {
    if (!stage.active || env.reduced) return;
    const p = kit.byName('paper-plane')[0];
    if (!p || p.data.fly || stage.grabbing === p) return;
    const dir = Math.random() < 0.5 ? 1 : -1;
    p.data.fly = { t: 0, dir };
    p.flip = dir;
    p.homing = false;
    p.body.collisionFilter.mask = 0; // glides over everything
    Body.setPosition(p.body, { x: dir > 0 ? -p.w * 0.6 : stage.width + p.w * 0.6, y: stage.height * 0.35 });
    sound.whoosh(0.6, dir > 0);
    wake();
  }

  function land(p) {
    p.data.fly = null;
    p.flip = 1;
    p.homing = true;
    p.body.collisionFilter.mask = 0xffffffff;
    squish(p, 0.2);
  }

  // scroll speed, measured here so it works with any scroller
  let lastY = scrollY;
  let lastT = performance.now();
  addEventListener(
    'scroll',
    () => {
      const now = performance.now();
      const v = Math.abs(scrollY - lastY) / Math.max(1, now - lastT) * 1000;
      lastY = scrollY;
      lastT = now;
      if (v > FLY_SPEED) launch();
    },
    { passive: true }
  );

  // ---------- the moon button wears the moon ----------
  ctx.section.querySelector('.moon')?.classList.add('is-object');

  const base = kit.update;
  kit.update = (dt) => {
    const busy = base(dt);
    drawRope();
    return busy || !!kit.byName('paper-plane')[0]?.data.fly;
  };
  const baseResize = kit.resize;
  kit.resize = () => {
    baseResize();
    if (kit.rook) hang(kit.rook);
  };
  kit.rookIn = (rook) => {
    kit.rook = rook;
    hang(rook);
  };
  kit.rookOut = (rook) => {
    kit.rook = null;
    unhang();
    rook.homing = true;
  };
  kit.rookSpot = () => {
    const h = hangPoint();
    return { x: h.x, y: h.top + 30 };
  };
  return kit;
}

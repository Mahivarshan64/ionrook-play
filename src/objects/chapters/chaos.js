// CHAOS: paint tube, rubber stamp, broken mug, in the letters' own world.
// Tap the tube: it squirts paint across the background. Tap the stamp: it
// stamps MESS where it stood. Typed letters rain down on the rook until it is
// buried.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { find } from '../../core/finds.js';
import { sound } from '../../core/sound.js';
import { burst } from '../../fx/particles.js';
import { chapterKit } from '../kit.js';
import { byUser, squish } from '../stage.js';
import { marksLayer, splat, stampMark } from '../marks.js';

const { Body } = Matter;
const NOZZLE = { x: 0.97, y: 0.72 }; // in the tube picture

export default function setup(ctx) {
  const chaos = ctx.instance;
  const { rig } = chaos;
  const marks = marksLayer(ctx.section);
  let buryCheck = 0;

  const kit = chapterKit(ctx, {
    stage: {
      engine: rig.engine,
      cursor: rig.cursor,
      floor: () => rig.floorY,
      homes: () => rig.letters,
      // only the visitor's throws knock letters off the word: the rook and
      // the props dropping in on arrival pass through it (knocking letters
      // over is GRAVITY's job; here it left the word in a heap on arrival)
      onHome: (l, p) => {
        if (!byUser(p)) return;
        const v = p.body.velocity;
        rig.loosen(l, { vx: v.x * 0.5, vy: v.y * 0.4 - 1.5, spin: (Math.random() - 0.5) * 0.15 });
      },
    },
    spots: (s, names) =>
      names.map((n, i) => ({ x: s.width * (env.compact ? [0.22, 0.78][i] ?? 0.5 : [0.12, 0.86, 0.72][i] ?? 0.5), on: s.floorY })),
    placed(k) {
      for (const p of k.props) wire(p);
    },
  });
  const { stage } = kit;

  // local point on a prop's picture -> stage point
  function at(p, u, v) {
    const ox = u * p.w - p.cx;
    const oy = v * p.h - p.cy;
    const c = Math.cos(p.body.angle);
    const s = Math.sin(p.body.angle);
    return { x: p.body.position.x + ox * c - oy * s, y: p.body.position.y + ox * s + oy * c, c, s };
  }

  function squirt(p) {
    const n = at(p, NOZZLE.x, NOZZLE.y);
    const U = stage.unit;
    const spray = env.compact ? 4 : 6;
    for (let i = 0; i < spray; i++) {
      const d = U * (0.5 + i * 0.42 + Math.random() * 0.3);
      const j = (Math.random() - 0.5) * U * 0.5;
      const x = n.x + n.c * d - n.s * j;
      const y = n.y + n.s * d + n.c * j;
      setTimeout(() => splat(marks, x, y, U * (0.32 - i * 0.03) * (0.7 + Math.random() * 0.6)), i * 45);
    }
    squish(p, -0.35);
    // the tube kicks back the other way
    Body.setVelocity(p.body, { x: -n.c * 4, y: -n.s * 4 - 3 });
    sound.splat(0.8);
    find('paint');
  }

  function stamp(p) {
    const bottom = at(p, 0.5, 0.95);
    stampMark(marks, bottom.x, bottom.y - stage.unit * 0.05, stage.unit * 0.28, p.body.angle + (Math.random() - 0.5) * 0.2);
    squish(p, 0.35);
    // hop up so you can see what it did
    Body.setVelocity(p.body, { x: (Math.random() - 0.5) * 2, y: -9 });
    sound.thud(90, 0.7);
    find('stamp');
  }

  function wire(p) {
    if (p.name === 'paint-tube') {
      p.on.tap = squirt;
      p.on.hit = (q, other, rel) => {
        if (rel > 10 && byUser(q)) splat(marks, q.body.position.x, q.body.position.y, stage.unit * 0.3);
      };
    }
    if (p.name === 'rubber-stamp') p.on.tap = stamp;
    if (p.name === 'broken-mug') {
      p.on.hit = (q, other, rel) => {
        if (rel < 9) return;
        const v = kit.toView(q.body.position.x, q.body.position.y);
        burst(v.x, v.y, { color: '#ede8df', count: 10, speed: 300, size: 5, shape: 'shard', life: 0.6 });
        squish(q, 0.3);
      };
    }
  }

  // typed letters aim at the rook while it is here
  chaos.setDropX?.(() => {
    const r = kit.rook;
    if (!r) return stage.width * (0.15 + Math.random() * 0.7);
    return r.body.position.x + (Math.random() - 0.5) * r.w * 2.2;
  });

  // buried: enough typed letters piled on and around the rook
  function checkBuried(dt) {
    const r = kit.rook;
    if (!r || (buryCheck += dt) < 0.5) return;
    buryCheck = 0;
    const b = r.body.position;
    const reach = Math.max(r.w, r.h) * 1.1;
    let n = 0;
    for (const t of rig.extras) {
      if (t.label !== 'typed') continue;
      if (Math.hypot(t.position.x - b.x, t.position.y - b.y) < reach && t.position.y < b.y + r.h * 0.3) n++;
    }
    if (n >= 5) find('buried');
  }

  const base = kit.update;
  kit.update = (dt) => {
    checkBuried(dt);
    return base(dt);
  };
  kit.rookIn = (rook) => (kit.rook = rook);
  kit.rookOut = () => (kit.rook = null);
  kit.rookSpot = () => ({ x: stage.width * (env.compact ? 0.5 : 0.3), on: rig.floorY });
  return kit;
}

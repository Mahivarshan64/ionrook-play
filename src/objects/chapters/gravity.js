// GRAVITY: bowling ball, feather, apple, in the letters' own world.
// A prop the visitor throws knocks letters out of the word. The
// feather flutters down; a thrown bowling ball that takes out four letters
// is a strike.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { find } from '../../core/finds.js';
import { chapterKit } from '../kit.js';
import { byUser } from '../stage.js';

const { Body } = Matter;

export default function setup(ctx) {
  const { rig } = ctx.instance;
  let strike = { n: 0, t: 0 };
  const rowLeft = () => {
    let x = Infinity;
    for (const l of rig.letters) if (l.keepBody) x = Math.min(x, l.hx - l.w / 2);
    return x;
  };
  const kit = chapterKit(ctx, {
    stage: {
      engine: rig.engine,
      cursor: rig.cursor,
      floor: () => rig.floorY,
      homes: () => rig.letters,
      onHome: (l, p) => {
        const mine = byUser(p);
        // props (and the rook) dropping in on arrival fell straight through
        // the word: the loose letters landed on the dominoes and the whole
        // chapter was a heap before anyone touched it. Only throws knock.
        if (!mine) return;
        const v = p.body.velocity;
        rig.loosen(l, { quiet: !mine, vx: v.x * 0.5, vy: v.y * 0.4 - 1.5, spin: (Math.random() - 0.5) * 0.12 });
        if (mine && p.name === 'bowling-ball') {
          const now = performance.now();
          if (now - strike.t > 2500) strike = { n: 0, t: now };
          if (++strike.n >= 4) find('strike');
        }
      },
    },
    // ball far left with room to roll at the dominoes, feather and apple on the floor
    spots: (s, names) =>
      names.map((n) => {
        const W = s.width;
        if (n === 'bowling-ball') return { x: W * (env.compact ? 0.18 : 0.1), on: s.floorY };
        if (n === 'feather') return { x: env.compact ? W * 0.62 : Math.min(W * 0.36, rowLeft() - 90), on: s.floorY };
        return { x: W * 0.26, on: s.floorY };
      }),
    placed(k) {
      for (const p of k.byName('feather')) {
        p.data.ph = Math.random() * 6;
        // a feather sways side to side on the way down instead of dropping
        p.on.step = (q) => {
          const b = q.body;
          if (b.isSleeping || q.returning || b.velocity.y < 0.15) return;
          const f = Math.sin(performance.now() / 240 + q.data.ph) * b.mass * 0.0009;
          Body.applyForce(b, b.position, { x: f, y: 0 });
          Body.setAngularVelocity(b, b.angularVelocity * 0.9 + Math.cos(performance.now() / 240 + q.data.ph) * 0.004);
        };
      }
    },
  });
  // clear of the domino row, so the landing knocks letters, not dominoes
  // (the row's left edge moves with the breakpoint: measure it, don't guess)
  kit.rookSpot = () => ({ x: Math.min(kit.stage.width * (env.compact ? 0.3 : 0.34), rowLeft() - kit.stage.unit * 0.55 - 60), on: rig.floorY });
  return kit;
}

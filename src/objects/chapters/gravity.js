// GRAVITY: bowling ball, feather, apple, in the letters' own world.
// A moving prop (or the rook landing) knocks letters out of the word.

import { env } from '../../core/env.js';
import { chapterKit } from '../kit.js';
import { byUser } from '../stage.js';

export default function setup(ctx) {
  const { rig } = ctx.instance;
  const kit = chapterKit(ctx, {
    stage: {
      engine: rig.engine,
      cursor: rig.cursor,
      floor: () => rig.floorY,
      homes: () => rig.letters,
      onHome: (l, p, speed) => {
        const v = p.body.velocity;
        rig.loosen(l, { quiet: !byUser(p), vx: v.x * 0.5, vy: v.y * 0.4 - 1.5, spin: (Math.random() - 0.5) * 0.12 });
      },
    },
    // ball far left with room to roll at the dominoes, feather and apple on the floor
    spots: (s, names) =>
      names.map((n) => {
        const W = s.width;
        if (n === 'bowling-ball') return { x: W * (env.compact ? 0.18 : 0.1), on: s.floorY };
        if (n === 'feather') return { x: W * (env.compact ? 0.62 : 0.36), on: s.floorY, a: 1.35 };
        return { x: W * 0.26, on: s.floorY };
      }),
  });
  // clear of the domino row, so the landing knocks letters, not dominoes
  kit.rookSpot = () => ({ x: kit.stage.width * (env.compact ? 0.3 : 0.34), on: rig.floorY });
  return kit;
}

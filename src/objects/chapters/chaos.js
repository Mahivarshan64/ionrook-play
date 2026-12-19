// CHAOS: paint tube, rubber stamp, broken mug, in the letters' own world.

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
      onHome: (l, p) => {
        const v = p.body.velocity;
        rig.loosen(l, { quiet: !byUser(p), vx: v.x * 0.5, vy: v.y * 0.4 - 1.5, spin: (Math.random() - 0.5) * 0.15 });
      },
    },
    spots: (s, names) =>
      names.map((n, i) => ({ x: s.width * (env.compact ? [0.22, 0.78][i] ?? 0.5 : [0.12, 0.86, 0.72][i] ?? 0.5), on: s.floorY })),
  });
  kit.rookSpot = () => ({ x: kit.stage.width * (env.compact ? 0.5 : 0.3), on: rig.floorY });
  return kit;
}

// WORLD: planet, paper plane (and the moon button becomes a moon). The props
// live in the letters' world, in the rotating stage's own space.

import { env } from '../../core/env.js';
import { chapterKit } from '../kit.js';

export default function setup(ctx) {
  const w = ctx.instance;
  const host = w.stage;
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
  });
  kit.rookSpot = () => ({ x: kit.stage.width * 0.5, on: kit.stage.floorY });
  return kit;
}

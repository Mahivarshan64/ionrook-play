// MAGNET: horseshoe magnet and paperclips. Own engine.

import { env } from '../../core/env.js';
import { chapterKit, letterProxies } from '../kit.js';

export default function setup(ctx) {
  const letters = ctx.instance.letters;
  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2 },
    proxies: () => letterProxies(letters),
    spots: (s, names) =>
      names.map((n, i) => ({ x: s.width * (env.compact ? [0.22, 0.75][i] ?? 0.5 : [0.12, 0.8, 0.86, 0.92][i] ?? 0.5), on: s.floorY, a: n === 'paperclip' ? 0.3 * i : 0 })),
  });
  kit.rookSpot = () => ({ x: kit.stage.width * (env.compact ? 0.5 : 0.66), on: kit.stage.floorY });
  return kit;
}

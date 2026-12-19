// SATISFYING: slime jar, bubble wrap roll, sand timer, on a ledge under the
// headline. Own engine.

import { env } from '../../core/env.js';
import { chapterKit, letterProxies } from '../kit.js';
import { boxIn } from '../util.js';

export default function setup(ctx) {
  const { section } = ctx;
  const head = section.querySelector('.toys-head');
  const ledge = () => {
    const b = boxIn(head, section);
    return b.y + b.h;
  };
  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2, floor: ledge },
    proxies: () => letterProxies(ctx.instance.letters || []),
    spots: (s, names) =>
      names.map((n, i) => ({ x: s.width * (env.compact ? [0.2, 0.8][i] ?? 0.5 : [0.62, 0.78, 0.92][i] ?? 0.5), on: ledge() })),
  });
  kit.rookSpot = () => ({ x: kit.stage.width * (env.compact ? 0.5 : 0.45), on: ledge() });
  return kit;
}

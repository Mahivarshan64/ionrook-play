// RUBBER: rubber duck, balloon, elastic band. Own engine; the letters are
// static stand-ins so things land on the word.

import { env } from '../../core/env.js';
import { chapterKit, letterProxies } from '../kit.js';

export default function setup(ctx) {
  const letters = ctx.instance.letters;
  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2 },
    proxies: () => letterProxies(letters),
    spots: (s, names) =>
      names.map((n, i) => ({ x: s.width * (env.compact ? [0.2, 0.8][i] ?? 0.5 : [0.1, 0.9, 0.78][i] ?? 0.5), on: s.floorY })),
  });
  // on top of the middle of the word
  kit.rookSpot = () => {
    const l = letters[Math.floor(letters.length / 2)];
    return { x: l.hx, on: l.hy - l.h * 0.37 };
  };
  return kit;
}

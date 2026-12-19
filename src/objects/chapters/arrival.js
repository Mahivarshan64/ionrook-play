// ARRIVAL: no props. The rook drops in once the letters have assembled and
// lands on the I of ANYTHING (TOUCH has no I).

import { env } from '../../core/env.js';
import { chapterKit, letterProxies } from '../kit.js';
import { rook } from '../rook.js';

export default function setup(ctx) {
  const letters = ctx.instance.letters;
  const kit = chapterKit(ctx, {
    proxies: () => letterProxies(letters),
    spots: () => [],
  });
  const target = () => letters.filter((l) => l.ch === 'I').pop() || letters[letters.length - 1];
  kit.rookSpot = () => {
    const l = target();
    return { x: l.hx, on: l.hy - l.h * 0.37 };
  };
  // wait for the fly-in to finish before the first drop
  rook.holdUntil(performance.now() + (env.reduced ? 0 : 1900));
  return kit;
}

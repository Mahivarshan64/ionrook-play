// ARRIVAL: no props. The rook drops in once the letters have assembled and
// lands on top of an O. The brief named TOUCH's O; DON'T's O sits right
// above it in the same column (both second letters, same size), so a rook
// dropped onto TOUCH's O lands on DON'T's O first, and standing on TOUCH's O
// would bury it inside DON'T. It stands on DON'T's O: on top, fully visible.

import { env } from '../../core/env.js';
import { chapterKit, letterProxies } from '../kit.js';
import { rook } from '../rook.js';

export default function setup(ctx) {
  const letters = ctx.instance.letters;
  const kit = chapterKit(ctx, {
    proxies: () => letterProxies(letters),
    spots: () => [],
  });
  // the first O on the page (DON'T's). Fallback: the last letter.
  const target = () => letters.find((l) => l.ch === 'O') || letters[letters.length - 1];
  kit.rookSpot = () => {
    const l = target();
    // the proxy's top edge: letterProxies() keeps 74% of the letter's height
    return { x: l.hx, on: l.hy - l.h * 0.37 };
  };
  // wait for the fly-in to finish before the first drop
  rook.holdUntil(performance.now() + (env.reduced ? 0 : 1900));
  return kit;
}

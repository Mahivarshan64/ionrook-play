// ENDING: the rook stands on top of the IONROOK line.

import { chapterKit } from '../kit.js';
import { boxIn } from '../util.js';

export default function setup(ctx) {
  const { section } = ctx;
  const mark = section.querySelector('.end-mark');
  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2 },
    proxies: () => {
      const b = boxIn(mark, section);
      return [{ x: b.cx, y: b.cy, w: b.w, h: b.h * 0.7, ref: mark }];
    },
    spots: () => [],
  });
  kit.rookSpot = () => {
    const b = boxIn(mark, section);
    return { x: b.x + b.w * 0.5, on: b.cy - b.h * 0.35 };
  };
  return kit;
}

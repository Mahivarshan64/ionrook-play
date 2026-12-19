// DON'T PRESS: the rook stands next to the red button, looking guilty.

import { chapterKit } from '../kit.js';
import { boxIn } from '../util.js';

export default function setup(ctx) {
  const { section } = ctx;
  const btn = section.querySelector('.big-red');
  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2, floor: () => boxIn(btn, section).y + boxIn(btn, section).h },
    spots: () => [],
  });
  kit.rookSpot = () => {
    const b = boxIn(btn, section);
    return { x: Math.min(kit.stage.width - 40, b.x + b.w + kit.stage.unit * 0.55), on: b.y + b.h };
  };
  return kit;
}

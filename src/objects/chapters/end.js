// ENDING: the rook stands on top of the IONROOK line.

import { chapterKit } from '../kit.js';
import { boxIn } from '../util.js';
import { unit } from '../registry.js';

export default function setup(ctx) {
  const { section } = ctx;
  const mark = section.querySelector('.end-mark');
  // room above the IONROOK line for the rook to stand in, so it doesn't stand
  // in front of the score (the rook is the size rook.js gives it, standing up)
  const room = () => section.style.setProperty('--rook-room', `${Math.round(unit(innerWidth, innerHeight) * 1.05 * 0.82)}px`);
  room();
  section.classList.add('has-rook');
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
  const resize = kit.resize;
  kit.resize = () => {
    room();
    resize();
  };
  return kit;
}

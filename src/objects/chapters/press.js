// DON'T PRESS: the rook stands next to the red button, looking guilty: it
// fidgets and edges away whenever you go near the button. Throw the rook at
// the button and the rook presses it.

import Matter from 'matter-js';
import { input } from '../../core/input.js';
import { find } from '../../core/finds.js';
import { chapterKit } from '../kit.js';
import { byUser, squish } from '../stage.js';
import { preload } from '../assets.js';
import { boxIn } from '../util.js';

const { Body } = Matter;

export default function setup(ctx) {
  const { section } = ctx;
  const btn = section.querySelector('.big-red');
  preload(['red-button', 'red-button-pressed']);
  section.classList.add('has-art');
  const box = () => boxIn(btn, section);
  let fidget = 0;

  const kit = chapterKit(ctx, {
    stage: {
      gravity: 2.2,
      floor: () => box().y + box().h,
      onProxy: (ref, p, rel) => {
        if (ref !== 'button' || p !== kit.rook || rel < 4 || !byUser(p)) return;
        find('guilty');
        btn.click();
      },
    },
    // the button is solid: the rook can land on it
    proxies: () => {
      const b = box();
      return [{ x: b.cx, y: b.y + b.h * 0.62, w: b.w * 0.86, h: b.h * 0.72, ref: 'button' }];
    },
    spots: () => [],
  });
  const { stage } = kit;

  // nervous: when the pointer nears the button, the rook shuffles and leans away
  function guilty(dt) {
    const r = kit.rook;
    if (!r || r.returning || stage.grabbing === r) return;
    if ((fidget -= dt) > 0) return;
    const b = box();
    const p = stage.local(input.x, input.y);
    const near = input.present && Math.hypot(p.x - b.cx, p.y - b.cy) < b.w * 1.1;
    if (!near) return;
    fidget = 0.7 + Math.random() * 0.5;
    const away = Math.sign(r.body.position.x - b.cx) || 1;
    Body.setVelocity(r.body, { x: away * 1.6, y: -3.2 });
    Body.setAngularVelocity(r.body, away * 0.05);
    squish(r, -0.15);
  }

  const base = kit.update;
  kit.update = (dt) => {
    guilty(dt);
    return base(dt);
  };
  kit.rookIn = (rook) => (kit.rook = rook);
  kit.rookOut = () => (kit.rook = null);
  kit.rookSpot = () => {
    const b = box();
    return { x: Math.min(stage.width - stage.unit * 0.5, b.x + b.w + stage.unit * 0.55), on: b.y + b.h };
  };
  return kit;
}

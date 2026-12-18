// Scroll warp (22): scroll fast and every headline skews and stretches with
// the speed, then springs back. Off under reduced motion.

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { env } from '../core/env.js';
import { find } from '../core/finds.js';

// only a scroll the visitor made counts as a find, never a deep-link jump
let userScrolled = false;
['wheel', 'touchmove', 'keydown'].forEach((t) => addEventListener(t, () => (userScrolled = true), { passive: true, once: true }));

gsap.registerPlugin(ScrollTrigger);

export function initWarp() {
  const root = document.documentElement;
  const state = { skew: 0, stretch: 1 };
  const setSkew = gsap.quickSetter(root, '--warp-skew', 'deg');
  const setStretch = gsap.quickSetter(root, '--warp-stretch');
  const clamp = gsap.utils.clamp(-14, 14);

  ScrollTrigger.create({
    trigger: document.body,
    start: 0,
    end: 'max',
    onUpdate(self) {
      const v = self.getVelocity();
      const skew = clamp(v / -260);
      // the find still counts under reduced motion, so all 40 stay reachable
      if (userScrolled && Math.abs(skew) >= 10) find('warp');
      if (env.reduced) return;
      if (Math.abs(skew) < Math.abs(state.skew) - 0.5) return; // let the spring-back run
      state.skew = skew;
      state.stretch = 1 + Math.min(Math.abs(v) / 9000, 0.28);
      gsap.to(state, {
        skew: 0,
        stretch: 1,
        duration: 0.8,
        ease: 'elastic.out(1, 0.45)',
        overwrite: true,
        onUpdate() {
          setSkew(state.skew);
          setStretch(state.stretch);
        },
      });
    },
  });
}

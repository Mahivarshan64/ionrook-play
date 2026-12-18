// SATISFYING (29, 30, 31, 32): four toys that aren't words, or not only.
// Bubble wrap, sand, slime, cut the rope. Only the ones on screen run.

import { toyChapter } from '../core/toybox.js';
import bubbles from '../toys/bubbles.js';
import sand from '../toys/sand.js';
import slime from '../toys/slime.js';
import rope from '../toys/rope.js';

export default function create(section) {
  return toyChapter(section, { bubbles, sand, slime, rope }, { fill: 0.92, maxVh: 0.14 });
}

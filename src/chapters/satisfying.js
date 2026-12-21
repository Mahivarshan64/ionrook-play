// SATISFYING (29, 30, 31, 32): toys that aren't words, or not only.
// Bubble wrap, sand, slime, cut the rope, and (v3) a pop-it and a jelly. Only the ones on screen run.

import { toyChapter } from '../core/toybox.js';
import bubbles from '../toys/bubbles.js';
import sand from '../toys/sand.js';
import slime from '../toys/slime.js';
import rope from '../toys/rope.js';
import popit from '../toys/popit.js';
import jelly from '../toys/jelly.js';

export default function create(section) {
  return toyChapter(section, { bubbles, sand, slime, rope, popit, jelly }, { fill: 0.92, maxVh: 0.14 });
}

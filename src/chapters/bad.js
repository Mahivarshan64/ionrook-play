// BAD WEBSITE (33-37): every website you hate, in one place. A runaway
// cookie banner, popup whack-a-mole, a loader you spin by hand, a close
// button that shrinks, a form that never ends. Then: "we build the opposite."

import { toyChapter } from '../core/toybox.js';
import cookie from '../toys/cookie.js';
import popups from '../toys/popups.js';
import loader from '../toys/loader.js';
import closex from '../toys/closex.js';
import form from '../toys/form.js';
import stars from '../toys/stars.js';
import volume from '../toys/volume.js';
import captcha from '../toys/captcha.js';

export default function create(section) {
  return toyChapter(section, { cookie, popups, loader, closex, form, stars, volume, captcha }, { fill: 0.92, maxVh: 0.16 });
}

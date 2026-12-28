// SATISFYING: slime jar, bubble wrap roll, sand timer on shelves under the
// headline, the rook between them. The roll trundles in when you arrive.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { find } from '../../core/finds.js';
import { sound } from '../../core/sound.js';
import { burst } from '../../fx/particles.js';
import { theme } from '../../fx/canvas.js';
import { chapterKit, shelves } from '../kit.js';
import { squish } from '../stage.js';
import { boxIn } from '../util.js';

const { Body } = Matter;
const ROOK_X = () => (env.compact ? 0.5 : 0.47);

export default function setup(ctx) {
  const { section } = ctx;
  const head = section.querySelector('.toys-head');
  const ledge = () => {
    const b = boxIn(head, section);
    return b.y + b.h;
  };
  const spotsFor = (s, names) =>
    names.map((n, i) => ({ x: s.width * (env.compact ? [0.2, 0.8][i] ?? 0.5 : [0.62, 0.78, 0.92][i] ?? 0.5), on: ledge() }));

  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2, floor: () => section.clientHeight - 4 },
    proxies: (st, names) => shelves(st, [...spotsFor(st, names), { x: st.width * ROOK_X() }], ledge()),
    spots: spotsFor,
    placed(k) {
      for (const p of k.props) wire(p);
    },
  });
  const { stage } = kit;

  function wire(p) {
    if (p.name === 'bubble-wrap-roll') {
      p.data.pops = 0;
      p.on.tap = (q) => {
        const c = kit.toView(q.body.position.x, q.body.position.y);
        for (let i = 0; i < 3; i++) setTimeout(() => sound.bubble(), i * 70);
        burst(c.x, c.y, { color: theme.fg, count: 8, speed: 220, size: 4, shape: 'dot', life: 0.4 });
        squish(q, 0.25);
        if (++q.data.pops >= 3) find('roll');
      };
    }
    if (p.name === 'slime-jar') {
      p.on.tap = (q) => {
        squish(q, 0.4);
        sound.boing(140, 0.4);
        const top = kit.toView(q.body.position.x, q.body.position.y - q.h * 0.4);
        burst(top.x, top.y, { color: theme.accent, count: 10, speed: 260, size: 6, shape: 'dot', life: 0.7, angle: -Math.PI / 2, spread: 1.2 });
      };
    }
    if (p.name === 'sand-timer') {
      // flip it over
      p.on.tap = (q) => {
        Body.setVelocity(q.body, { x: 0, y: -11 });
        Body.setAngularVelocity(q.body, 0.21 * (Math.random() < 0.5 ? -1 : 1));
        sound.sand(0.8);
      };
    }
  }

  // the roll arrives rolling instead of dropping
  kit.arrive = () => {
    kit.props.forEach((p, i) => {
      if (p.name === 'bubble-wrap-roll') {
        Body.setPosition(p.body, { x: -p.w, y: p.home.y - 4 });
        Body.setVelocity(p.body, { x: stage.unit * 0.09, y: 0 });
        Body.setAngularVelocity(p.body, 0.12);
      } else {
        Body.setPosition(p.body, { x: p.home.x, y: p.home.y - stage.unit * (2 + i) });
      }
    });
  };

  // the rook stands with the others under the headline (it used to sit in the
  // slime: the slime has a face now, and nobody stands on a face)
  kit.rookSpot = () => ({ x: stage.width * ROOK_X(), on: ledge() });
  return kit;
}

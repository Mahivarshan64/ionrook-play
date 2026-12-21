// SATISFYING: slime jar, bubble wrap roll, sand timer on shelves under the
// headline. The roll trundles in when you arrive. The rook lives in the
// slime: it lands on the blob and slowly sinks in; pull it out.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { find } from '../../core/finds.js';
import { sound } from '../../core/sound.js';
import { burst } from '../../fx/particles.js';
import { theme } from '../../fx/canvas.js';
import { chapterKit, shelves } from '../kit.js';
import { squish } from '../stage.js';
import { boxIn } from '../util.js';

const { Body, Sleeping } = Matter;
const SINK = 0.42; // how much of the rook disappears

export default function setup(ctx) {
  const { section } = ctx;
  const head = section.querySelector('.toys-head');
  const slimeToy = section.querySelector('.toy-slime');
  const ledge = () => {
    const b = boxIn(head, section);
    return b.y + b.h;
  };
  // the blob's top: the slime toy publishes it once built (v3: its kit moved
  // the blob), else the toy's old numbers
  const blob = () => {
    const b = boxIn(slimeToy, section);
    const at = slimeToy.dataset.blob?.split(',').map(Number);
    if (at) return { x: b.x + at[0], top: b.y + at[1], R: at[2] };
    const R = Math.min(b.w * 0.32, b.h * 0.3, 190);
    return { x: b.x + b.w / 2, top: b.y + b.h * 0.52 - R * 0.9, R };
  };
  const spotsFor = (s, names) =>
    names.map((n, i) => ({ x: s.width * (env.compact ? [0.2, 0.8][i] ?? 0.5 : [0.62, 0.78, 0.92][i] ?? 0.5), on: ledge() }));

  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2, floor: () => section.clientHeight - 4 },
    proxies: (st, names) => {
      const s = blob();
      return [...shelves(st, spotsFor(st, names), ledge()), { x: s.x, y: s.top + 12, w: s.R * 1.1, h: 24, ref: 'slime' }];
    },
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

  // ---------- the rook in the slime ----------
  function sink(r, dt) {
    const s = blob();
    const near = Math.abs(r.body.position.x - s.x) < s.R * 0.8 && Math.abs(r.body.position.y + r.h - r.cy - s.top) < r.h * 0.7;
    const held = stage.grabbing === r;
    if (held) {
      if (r.data.sunk > 0.15) find('rescue');
      surface(r);
      return;
    }
    if (!near || r.returning) return;
    const still = Math.hypot(r.body.velocity.x, r.body.velocity.y) < 0.6;
    if (!r.data.sunk && !still) return;
    if (!r.data.sunk) {
      r.body.collisionFilter.mask = 0;
      r.homing = false;
      sound.boing(160, 0.25);
    }
    const target = SINK;
    r.data.sunk = Math.min(target, (r.data.sunk || 0) + dt * (env.reduced ? 10 : 0.12));
    Body.setVelocity(r.body, { x: 0, y: 0 });
    Body.setAngularVelocity(r.body, 0);
    Body.setPosition(r.body, { x: r.body.position.x, y: s.top - (r.h - r.cy) + r.h * r.data.sunk });
    Body.setAngle(r.body, r.body.angle * 0.95);
    Sleeping.set(r.body, false);
    const cut = (1 - r.data.sunk) * 100;
    r.el.style.setProperty('--sink', cut.toFixed(1) + '%');
    r.el.classList.add('is-sunk');
  }

  function surface(r) {
    if (!r.data.sunk) return;
    r.data.sunk = 0;
    r.body.collisionFilter.mask = 0xffffffff;
    r.homing = true;
    r.el.classList.remove('is-sunk');
    sound.pop(90);
  }

  const base = kit.update;
  kit.update = (dt) => {
    const busy = base(dt);
    const r = kit.rook;
    if (r) sink(r, dt);
    return busy || (r && r.data.sunk > 0 && r.data.sunk < SINK);
  };
  kit.rookIn = (rook) => {
    kit.rook = rook;
    rook.data.sunk = 0;
  };
  kit.rookOut = (rook) => {
    surface(rook);
    kit.rook = null;
  };
  kit.rookSpot = () => {
    const s = blob();
    return { x: s.x, on: s.top };
  };
  return kit;
}

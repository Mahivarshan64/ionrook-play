// RUBBER: rubber duck, balloon, elastic band. Own engine; the letters are
// static stand-ins so things land on the word, and anything that lands on a
// letter makes it wobble. The rook uses the word as a trampoline.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { find } from '../../core/finds.js';
import { sound } from '../../core/sound.js';
import { ui } from '../../core/ui.js';
import { wake } from '../../core/loop.js';
import { burst } from '../../fx/particles.js';
import { theme } from '../../fx/canvas.js';
import { chapterKit, letterProxies } from '../kit.js';
import { squish, byUser } from '../stage.js';

const { Body } = Matter;
const POP_AT = 5;

export default function setup(ctx) {
  const rubber = ctx.instance;
  const letters = rubber.letters;
  let regrow = 0;

  const kit = chapterKit(ctx, {
    stage: {
      gravity: 2.2,
      onProxy: (l, p, rel) => {
        if (!l || l.popped) return;
        const k = Math.min(1.2, rel / 10);
        // only the visitor's throws count toward the jelly find
        if (byUser(p)) rubber.jelly?.(l, k);
        else if (l.jx) {
          l.jx.v += 4 * k;
          l.jy.v -= 4 * k;
          wake();
        }
        if (l.py) l.py.v += Math.min(900, rel * 60); // the letter dips under the weight
        // the rook bounces back up off the word like a trampoline
        if (p === kit.rook && rel > 3.5) {
          p.data.bounce = Math.min(22, rel * 0.72);
          sound.boing(l.size || 120, Math.min(1, rel / 14));
        }
      },
    },
    proxies: () => letterProxies(letters),
    spots: (s, names) =>
      names.map((n, i) => ({ x: s.width * (env.compact ? [0.2, 0.8][i] ?? 0.5 : [0.2, 0.88, 0.76][i] ?? 0.5), on: s.floorY })),
    placed(k) {
      for (const p of k.props) wire(p);
    },
  });

  function wire(p) {
    if (p.name === 'rubber-duck') {
      p.on.tap = () => {
        squish(p, 0.45);
        sound.duck(0.8);
        find('duck');
      };
      p.on.grab = () => {
        squish(p, 0.25);
        sound.duck(0.4);
      };
    }
    if (p.name === 'balloon') {
      p.data.n = 0;
      p.on.tap = () => inflate(p);
    }
    if (p.name === 'elastic-band') {
      // let go of a stretched band and it flies off faster than it was thrown
      p.on.release = (q, { speed, tap }) => {
        if (tap || speed < 5) return;
        const v = q.body.velocity;
        Body.setVelocity(q.body, { x: v.x * 1.6, y: v.y * 1.6 });
        squish(q, -0.4);
        sound.boing(60, 0.7);
      };
      p.on.hit = (q, other, rel) => rel > 5 && squish(q, Math.min(0.4, rel / 30));
    }
  }

  function inflate(p) {
    p.data.n++;
    if (p.data.n >= POP_AT) return pop(p);
    const f = 1.13;
    Body.scale(p.body, f, f);
    p.base *= f;
    squish(p, 0.2);
    sound.inflate(p.data.n / POP_AT);
  }

  function pop(p) {
    const b = p.body.position;
    const v = kit.toView(b.x, b.y);
    burst(v.x, v.y, { color: theme.accent, count: 34, speed: 620, size: 8 });
    sound.pop(70);
    ui.broke(1);
    find('balloon');
    kit.stage.remove(p);
    kit.props = kit.props.filter((x) => x !== p);
    // a fresh one floats back up from below after a moment
    clearTimeout(regrow);
    regrow = setTimeout(
      () => {
        const home = p.home;
        const q = kit.stage.add('balloon', home.x, kit.stage.floorY + 80, { home });
        q.base = 0.2;
        q.data.n = 0;
        q.on.tap = () => inflate(q);
        q.on.step = (r, dt) => {
          if (r.base < 1) r.base = Math.min(1, r.base + dt * 2.4);
          else r.on.step = null;
        };
        kit.props.push(q);
        wake();
      },
      env.reduced ? 300 : 2200
    );
  }

  kit.rookIn = (rook) => {
    kit.rook = rook;
    rook.on.step = (r) => {
      if (!r.data.bounce) return;
      Body.setVelocity(r.body, { x: r.body.velocity.x * 0.6, y: -r.data.bounce });
      Body.setAngularVelocity(r.body, (Math.random() - 0.5) * 0.08);
      squish(r, 0.25);
      r.data.bounce = 0;
    };
  };
  kit.rookOut = (rook) => {
    kit.rook = null;
    rook.on.step = null;
  };

  // on top of the middle of the word
  kit.rookSpot = () => {
    const l = letters[Math.floor(letters.length / 2)];
    return { x: l.hx, on: l.hy - l.h * 0.37 };
  };
  return kit;
}

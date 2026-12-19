// MAGNET: horseshoe magnet and paperclips. Own engine, letters as stand-ins.
// Paperclips are drawn to the magnet's poles and stick there; a hard throw
// shakes them off. While you hold the magnet it is the cursor, so the
// letters cling to it too. The rook gets pulled toward the cursor.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { input } from '../../core/input.js';
import { find } from '../../core/finds.js';
import { sound } from '../../core/sound.js';
import { chapterKit, letterProxies } from '../kit.js';
import { squish, byUser } from '../stage.js';

const { Body, Composite, Constraint, Sleeping } = Matter;
const POLE = { x: 0.6, y: 0.8 }; // between the two silver tips, in the picture

export default function setup(ctx) {
  const letters = ctx.instance.letters;
  const stuck = new Map(); // clip prop -> constraint
  let pointerHere = false;

  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2 },
    proxies: () => letterProxies(letters),
    spots: (s, names) =>
      names.map((n, i) => ({
        x: s.width * (env.compact ? [0.22, 0.75][i] ?? 0.5 : [0.12, 0.8, 0.86, 0.92][i] ?? 0.5),
        on: s.floorY,
        a: n === 'paperclip' ? 0.3 * i : 0,
      })),
    // runs inside chapterKit(), before kit and stage exist: use k only
    placed(k) {
      for (const c of stuck.values()) Composite.remove(k.stage.world, c);
      stuck.clear();
      const m = k.byName('horseshoe-magnet')[0];
      if (!m) return;
      m.on.release = (p, { speed }) => speed > 18 && unstickAll(true);
      m.on.leave = () => unstickAll(false);
    },
  });
  const { stage } = kit;

  const magnet = () => kit.byName('horseshoe-magnet')[0];
  const clips = () => kit.byName('paperclip');

  function pole(m) {
    const ox = POLE.x * m.w - m.cx;
    const oy = POLE.y * m.h - m.cy;
    const c = Math.cos(m.body.angle);
    const s = Math.sin(m.body.angle);
    return { x: m.body.position.x + ox * c - oy * s, y: m.body.position.y + ox * s + oy * c };
  }

  function stick(m, clip, at) {
    const c = Constraint.create({
      bodyA: m.body,
      pointA: { x: at.x - m.body.position.x, y: at.y - m.body.position.y },
      bodyB: clip.body,
      pointB: { x: 0, y: 0 },
      length: stage.unit * 0.08,
      stiffness: 0.35,
      damping: 0.1,
    });
    Composite.add(stage.world, c);
    stuck.set(clip, c);
    clip.homing = false;
    squish(clip, 0.3);
    sound.tick(14);
    const all = clips().length;
    if (byUser(m) && stuck.size >= Math.min(3, all)) find('clips');
  }

  function unstickAll(fling) {
    for (const [clip, c] of stuck) {
      Composite.remove(stage.world, c);
      clip.homing = true;
      if (fling) Body.setVelocity(clip.body, { x: clip.body.velocity.x * 1.3, y: clip.body.velocity.y * 1.3 - 4 });
    }
    stuck.clear();
  }

  // paperclips: pulled toward the poles within reach, stuck once close
  function pull() {
    const m = magnet();
    if (!m || m.returning) return;
    const p = pole(m);
    const reach = stage.unit * 3.2;
    for (const clip of clips()) {
      if (stuck.has(clip) || clip.returning) continue;
      const b = clip.body;
      const dx = p.x - b.position.x;
      const dy = p.y - b.position.y;
      const d = Math.hypot(dx, dy);
      if (d > reach) continue;
      if (d < stage.unit * 0.45) {
        stick(m, clip, p);
        continue;
      }
      // about four times gravity up close: clips leap up to the poles
      const f = b.mass * 0.0095 * (1 - d / reach) ** 1.2;
      Body.applyForce(b, b.position, { x: (dx / d) * f, y: (dy / d) * f });
      Sleeping.set(b, false);
    }
  }

  // the rook likes the cursor as much as the letters do
  function lean() {
    const r = kit.rook;
    if (!r || r.returning || stage.grabbing === r) return;
    const s = stage.local(input.x, input.y);
    pointerHere = input.present && s.y > 0 && s.y < stage.height && s.x > 0 && s.x < stage.width;
    r.homing = !pointerHere; // it walks home once you leave
    if (!pointerHere) return;
    const b = r.body;
    const dx = s.x - b.position.x;
    const dy = s.y - b.position.y;
    const d = Math.hypot(dx, dy) || 1;
    const f = b.mass * 0.0016 * Math.min(1, stage.unit * 2.5 / d);
    // at the centre: it slides toward you rather than toppling over
    Body.applyForce(b, b.position, { x: (dx / d) * f, y: Math.min(0, (dy / d) * f * 0.5) });
    Sleeping.set(b, false);
  }

  const base = kit.update;
  kit.update = (dt) => {
    pull();
    lean();
    return base(dt) || stuck.size > 0 || pointerHere;
  };

  kit.rookIn = (rook) => {
    kit.rook = rook;
  };
  kit.rookOut = (rook) => {
    kit.rook = null;
    rook.homing = true;
  };
  kit.rookSpot = () => ({ x: stage.width * (env.compact ? 0.5 : 0.66), on: stage.floorY });
  return kit;
}

// Shared setup for a chapter's object layer: make the stage, drop the
// chapter's props onto their spots the first time the chapter starts, put
// them back on resize and on "Play again".

import Matter from 'matter-js';
import { env } from '../core/env.js';
import { createStage } from './stage.js';
import { CHAPTER_PROPS, MAX_PROPS } from './registry.js';
import { zonesFor, pushOut } from '../core/safe.js';

export function propList(id) {
  const list = CHAPTER_PROPS[id] || [];
  return list.slice(0, env.width < 640 ? MAX_PROPS.phone : MAX_PROPS.other);
}

// Letters as static stand-ins (own-engine chapters).
export function letterProxies(letters, { w = 0.84, h = 0.74 } = {}) {
  return letters.filter((l) => l.w > 0).map((l) => ({ x: l.hx, y: l.hy, w: l.w * w, h: l.h * h, ref: l }));
}

// Short invisible shelves under spots, so a tall chapter needs no full-width
// floor that would stop the rook falling to where it lives.
export function shelves(stage, spots, y) {
  return spots.map((s) => ({ x: s.x, y: y + 10, w: stage.unit * 1.5, h: 20, ref: 'shelf' }));
}

// Home y so the prop rests on a surface at y.
export function restOn(p, y) {
  const below = p.body.bounds.max.y - p.body.position.y;
  p.home.y = y - below - 0.5;
  return p.home.y;
}

// spots(stage, names) -> [{ x, y?, a?, on? }]: y is a centre; on is a surface y to rest on.
// proxies(stage, names) and placed(kit) run inside this call, before the
// caller's own `kit` exists: use their arguments.
export function chapterKit(ctx, { stage: stageOpts = {}, spots, proxies, placed } = {}) {
  const stage = createStage(ctx.section, stageOpts);
  const names = propList(ctx.id);
  let started = false;
  const kit = {
    id: ctx.id,
    stage,
    names,
    props: [],
    // where the rook likes to stand in this chapter (section px); a chapter overrides
    rookSpot: () => ({ x: stage.width * (env.compact ? 0.5 : 0.82), on: stage.floorY }),
    place,
    // stage point -> screen point (particles live in viewport space)
    toView(x, y) {
      const r = stage.layer.getBoundingClientRect();
      return { x: r.left + x, y: r.top + y };
    },
    byName: (n) => kit.props.filter((p) => p.name === n && p.stage),
    start() {
      if (started) return;
      started = true;
      if (env.reduced) return;
      if (kit.arrive) return kit.arrive();
      // first arrival: everything drops in from above
      kit.props.forEach((p, i) => {
        const y = -p.h * (1 + i * 0.8) - 20;
        Matter.Body.setPosition(p.body, { x: p.home.x + (i % 2 ? -1 : 1) * stage.unit * 0.2, y });
        Matter.Body.setAngle(p.body, (i % 2 ? -1 : 1) * 0.4);
        Matter.Body.setVelocity(p.body, { x: 0, y: 0 });
      });
    },
  };

  // a home that would sit on the HUD moves just clear of it
  function clearHud(p) {
    const b = p.body.bounds;
    const w = b.max.x - b.min.x;
    const h = b.max.y - b.min.y;
    const cx = p.home.x + (b.min.x + b.max.x) / 2 - p.body.position.x;
    const cy = p.home.y + (b.min.y + b.max.y) / 2 - p.body.position.y;
    const d = pushOut(cx, cy, w, h, zonesFor(ctx.section), stage.width, stage.height);
    if (!d) return;
    p.home.x += d.dx;
    p.home.y += d.dy;
  }
  kit.clearHud = clearHud;

  function place() {
    stage.clear();
    if (proxies) stage.setProxies(proxies(stage, names));
    const list = spots(stage, names);
    kit.props = names.map((n, i) => {
      const s = list[i] || { x: stage.width * (0.2 + 0.6 * (i / Math.max(1, names.length - 1))), on: stage.floorY };
      const p = stage.add(n, s.x, s.y ?? 0, { angle: s.a || 0, home: { x: s.x, y: s.y ?? 0, a: s.a || 0 } });
      // nobody stands half off the page (or on the path down the right edge)
      const half = (p.body.bounds.max.x - p.body.bounds.min.x) / 2;
      p.home.x = Math.max(half + 8, Math.min(stage.width - half - (env.width < 640 ? 26 : 44), p.home.x));
      if (s.on != null) restOn(p, s.on);
      clearHud(p);
      p.home.x = Math.max(half + 8, Math.min(stage.width - half - (env.width < 640 ? 26 : 44), p.home.x));
      Matter.Body.setPosition(p.body, { x: p.home.x, y: p.home.y });
      return p;
    });
    placed?.(kit);
  }

  kit.resize = () => {
    stage.resize();
    place();
  };
  kit.reset = () => {
    started = false;
    stage.resize();
    place();
  };
  kit.update = (dt) => stage.update(dt);

  place();
  return kit;
}

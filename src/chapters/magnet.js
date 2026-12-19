// 4. MAGNET (5, 6, 9, 17)
// Letters lean toward the cursor and spring home when it leaves. Shift,
// right-click or two fingers push them away. A fish-eye bulge rides the
// cursor through Bricolage Grotesque's wght / wdth / opsz axes.
// Hold the mouse (phone: hold a finger still) and a black hole opens,
// swallows the word, and spits it back out when you let go.

import { headline, paint, axes } from '../core/letters.js';
import { Spring } from '../core/spring.js';
import { input } from '../core/input.js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { wake } from '../core/loop.js';
import { find } from '../core/finds.js';
import { addFx, theme } from '../fx/canvas.js';

const BASE = { wght: 620, wdth: 100, opsz: 96 };
const smooth = (x) => x * x * (3 - 2 * x);

export default function create(section) {
  const head = headline(section, { fill: 0.92, maxVh: 0.22 });
  const { letters } = head;
  for (const l of letters) {
    l.ox = new Spring(0, { k: 120, d: 11 });
    l.oy = new Spring(0, { k: 120, d: 11 });
    l.sc = new Spring(1, { k: 240, d: 15 });
    l.rot = new Spring(0, { k: 90, d: 9 });
    l.eaten = false;
    axes(l, BASE);
  }

  let active = false;
  let press = null; // {x, y, t, button}
  let hole = null; // {x, y, t}
  let stopHum = null;
  let wasLive = false;
  let clingT = 0;
  const lensed = new Set(); // letters the lens has passed over this sweep

  const R = () => (env.compact ? Math.max(170, innerWidth * 0.5) : Math.min(380, innerWidth * 0.26));
  const HOLD_MS = () => (env.touch ? 480 : 340);

  function rect() {
    return section.getBoundingClientRect();
  }

  // where the "magnet" is: primary pointer, or the midpoint of two fingers
  function pointer(r) {
    if (input.pointers.size >= 2) {
      const pts = [...input.pointers.values()];
      return { x: (pts[0].x + pts[1].x) / 2 - r.left, y: (pts[0].y + pts[1].y) / 2 - r.top };
    }
    return { x: input.x - r.left, y: input.y - r.top };
  }

  section.addEventListener('pointerdown', (e) => {
    if (!active || e.propGrab) return;
    const r = rect();
    press = { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now(), button: e.button };
    if (e.target.closest('.ltr') || e.button === 2) e.playClaimed = true;
    wake();
  });
  const up = () => {
    press = null;
    if (hole) spit();
  };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);

  function openHole(p, fixed = false) {
    hole = { x: p.x, y: p.y, t: 0, fixed };
    if (!fixed) find('hole');
    stopHum = sound.hum();
    const h = hole;
    addFx({
      update() {
        return hole === h || h.fade > 0;
      },
      draw(ctx) {
        const r = rect();
        const k = hole === h ? Math.min(1, h.t * 3) : (h.fade = Math.max(0, (h.fade ?? 1) - 0.08));
        const cx = r.left + h.x;
        const cy = r.top + h.y;
        const rad = 8 + 30 * k;
        ctx.fillStyle = theme.fg;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 3;
        for (let i = 0; i < 3; i++) {
          const a0 = h.t * 7 + (i * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(cx, cy, rad + 10 + i * 9, a0, a0 + 1.4);
          ctx.stroke();
        }
      },
    });
  }

  function spit() {
    const h = hole;
    hole = null;
    stopHum?.();
    stopHum = null;
    let any = false;
    for (const l of letters) {
      const a = Math.random() * Math.PI * 2;
      const kick = env.reduced ? 0 : 1500 + Math.random() * 1400;
      l.ox.v += Math.cos(a) * kick;
      l.oy.v += Math.sin(a) * kick;
      l.rot.x %= Math.PI * 2; // unwind the spin so it doesn't rewind 6 turns
      l.rot.v += (Math.random() - 0.5) * 30;
      l.rot.target = 0;
      l.sc.target = 1;
      l.sc.v += 6;
      if (l.eaten) any = true;
      l.eaten = false;
      l.el.classList.remove('is-hot');
    }
    sound.whoosh(0.35, false);
    sound.pop(80);
    if (any) setTimeout(() => ui.toast('fixed it. again.'), env.reduced ? 0 : 700);
    h.fade = 1;
    wake();
  }

  return {
    letters: head.letters,
    activate() {
      active = true;
    },
    keyboard() {
      if (hole) return;
      const cx = letters.reduce((s, l) => s + l.hx, 0) / letters.length;
      const cy = letters.reduce((s, l) => s + l.hy, 0) / letters.length;
      openHole({ x: cx, y: cy }, true);
      setTimeout(() => hole && spit(), 1300);
    },
    deactivate() {
      active = false;
      press = null;
      if (hole) spit();
    },
    update(dt, now) {
      const r = rect();
      const inside = input.y >= r.top && input.y <= r.bottom;
      const p = pointer(r);
      const live = active && inside && (env.touch ? input.down : input.present);
      const repel = input.shift || input.right || input.pointers.size >= 2;

      // a held, still press opens the black hole
      if (press && !hole && live && press.button === 0 && input.pointers.size < 2) {
        const still = Math.hypot(p.x - press.x, p.y - press.y) < 14;
        if (!still) press.t = now; // moving restarts the hold
        else if (now - press.t > HOLD_MS()) openHole(p);
      }
      if (hole) {
        hole.t += dt;
      }
      if (hole && !hole.fixed) {
        hole.x += (p.x - hole.x) * Math.min(1, dt * 4); // drifts after the pointer
        hole.y += (p.y - hole.y) * Math.min(1, dt * 4);
      }

      const rad = R();
      let busy = live || !!hole;
      for (const l of letters) {
        const dx = p.x - l.hx;
        const dy = p.y - l.hy;
        const d = Math.hypot(dx, dy) || 1;
        let tx = 0;
        let ty = 0;
        let bulge = 0;
        let squeeze = 0;

        if (hole) {
          const reach = Math.min(Math.max(innerWidth, innerHeight), 220 + hole.t * 1100);
          const hx = hole.x - l.hx;
          const hy = hole.y - l.hy;
          const hd = Math.hypot(hx, hy);
          if (hd < reach) {
            // spiral in
            const swirl = 0.35 * Math.min(1, hole.t);
            tx = hx * Math.cos(swirl) - hy * Math.sin(swirl);
            ty = hx * Math.sin(swirl) + hy * Math.cos(swirl);
            l.sc.target = 0.12;
            l.rot.target += dt * 9;
            if (!l.eaten && Math.hypot(l.ox.x - hx, l.oy.x - hy) < 30) {
              l.eaten = true;
              ui.broke(1);
              sound.tick(l.size * 0.4);
              l.el.classList.add('is-hot');
            }
          }
        } else if (live && d < rad) {
          const f = smooth(1 - d / rad);
          if (repel) {
            tx = (-dx / d) * rad * 0.55 * f;
            ty = (-dy / d) * rad * 0.55 * f;
          } else {
            // cling: lean in, nearly stick when close
            const pull = 0.25 + 0.6 * f;
            tx = dx * pull * f;
            ty = dy * pull * f;
          }
          bulge = f;
          squeeze = f * (1 - f) * 4; // strongest in the ring around the lens
          l.sc.target = 1 + bulge * 0.55;
          l.rot.target = repel ? 0 : (dx / rad) * 0.25 * f;
        } else {
          l.sc.target = 1;
          l.rot.target = 0;
        }

        l.ox.target = tx;
        l.oy.target = ty;
        l.ox.step(dt);
        l.oy.step(dt);
        l.sc.step(dt);
        l.rot.step(dt);

        // fish-eye on real axes: heavy and optical-size at the centre, condensed in the ring
        if (!hole) {
          axes(l, {
            wght: BASE.wght + bulge * 180,
            wdth: 100 - squeeze * 25,
            opsz: 96 - squeeze * 60,
          });
          l.el.classList.toggle('is-hot', bulge > 0.35);
        }
        const s = l.sc.x;
        paint(l, l.ox.x, l.oy.x, l.rot.x, s, s);
        if (!(l.ox.idle && l.oy.idle && l.sc.idle && l.rot.idle)) busy = true;
      }
      // finds: a held cling, a push away, the lens swept across the word
      let near = false;
      for (const l of letters) {
        const d = Math.hypot(p.x - l.hx, p.y - l.hy);
        if (d < rad * 0.6) near = true;
        if (live && !hole && d < Math.max(l.w, l.h) * 0.6) lensed.add(l);
      }
      if (live && near && !hole) {
        if (repel) find('repel');
        else if ((clingT += dt) > 0.8) find('cling');
      } else clingT = 0;
      if (!live) lensed.clear();
      else if (lensed.size >= Math.ceil(letters.length * 0.8)) find('lens');

      if (live !== wasLive) {
        wasLive = live;
        busy = true;
      }
      return busy;
    },
    resize() {
      head.layout();
    },
    reset() {
      for (const l of letters) {
        l.ox.set(0);
        l.oy.set(0);
        l.sc.set(1);
        l.rot.set(0);
        l.el.classList.remove('is-hot');
        axes(l, BASE);
        paint(l, 0, 0, 0);
      }
    },
  };
}

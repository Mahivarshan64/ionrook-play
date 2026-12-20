// 3. RUBBER (7, 8, 11, 13)
// Drag a letter: it stretches toward you (volume preserved) and snaps back
// with a wobble. Tap one repeatedly: it inflates until it pops. Hover or tap:
// jelly wobble. Shantell Sans' BNCE and INFM axes follow the tension.
// Under the word, a ruled line you can pluck; the note follows where you pull.

import { headline, axes } from '../core/letters.js';
import { Spring } from '../core/spring.js';
import { input } from '../core/input.js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { wake } from '../core/loop.js';
import { burst } from '../fx/particles.js';
import { find } from '../core/finds.js';

const NOTES = [196, 220, 261.63, 293.66, 329.63, 392, 440]; // G major pentatonic-ish, left to right
const POP_REGROW = 2.2;

export default function create(section) {
  const head = headline(section, { fill: 0.92, maxVh: 0.22 });
  const { letters } = head;
  const pluckEl = section.querySelector('.pluck');
  const path = pluckEl.querySelector('path');

  for (const l of letters) {
    l.px = new Spring(0, { k: 260, d: 7 }); // stretch vector, wobbly
    l.py = new Spring(0, { k: 260, d: 7 });
    l.jx = new Spring(1, { k: 340, d: 9 }); // jelly scale
    l.jy = new Spring(1, { k: 340, d: 9 });
    l.inf = new Spring(0, { k: 180, d: 11 }); // inflation
    l.lastTap = 0;
    l.popped = false;
    l.regrow = 0;
    l.hardCounted = false;
  }

  let drag = null; // {l, x0, y0, t0, moved}
  let active = false;
  let anyPopped = false;

  const localXY = (x, y) => {
    const r = section.getBoundingClientRect();
    return { x: x - r.left, y: y - r.top };
  };
  const letterOf = (t) => letters.find((l) => l.el === t || l.el.contains(t));

  let wobbles = 0;
  let twangs = 0;
  function jelly(l, k = 1) {
    if (++wobbles >= 8) find('jelly');
    l.jx.v += 4 * k;
    l.jy.v -= 4 * k;
    wake();
  }

  // ---------- letters ----------
  section.addEventListener('pointerdown', (e) => {
    const l = letterOf(e.target);
    if (!l || l.popped || e.button > 0) return;
    e.playClaimed = true;
    const p = localXY(e.clientX, e.clientY);
    drag = { l, x0: p.x, y0: p.y, t0: performance.now(), moved: false, id: e.pointerId };
    try {
      section.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    jelly(l, 0.6);
    wake();
  });

  function endDrag() {
    if (!drag) return;
    const { l, moved, t0 } = drag;
    drag = null;
    l.hardCounted = false;
    if (!moved && performance.now() - t0 < 320) {
      inflate(l);
      return;
    }
    const amt = Math.min(1, Math.hypot(l.px.x, l.py.x) / (l.w * 2));
    l.px.target = 0;
    l.py.target = 0;
    sound.boing(l.size, amt);
    axes(l, { wght: 800, BNCE: 0, INFM: 0 });
  }
  section.addEventListener('pointerup', (e) => drag && e.pointerId === drag.id && endDrag());
  section.addEventListener('pointercancel', (e) => drag && e.pointerId === drag.id && endDrag());

  section.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || drag) return;
    const l = letterOf(e.target);
    if (l && !l.popped) {
      jelly(l, 0.5);
      sound.tick(l.size * 0.6);
    }
  });

  function inflate(l) {
    const now = performance.now();
    l.lastTap = now;
    l.inf.target = Math.min(1.05, l.inf.target + 0.2);
    l.inf.v += 2.5;
    jelly(l, 0.8);
    sound.inflate(l.inf.target);
    l.el.classList.add('is-hot');
    if (l.inf.target >= 1) pop(l);
  }

  function pop(l) {
    const r = l.el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, {
      count: 40,
      speed: 700 + l.size * 2,
      size: Math.max(5, l.size * 0.05),
      gravity: 1500,
    });
    sound.pop(l.size);
    ui.broke(1);
    find('pop');
    l.popped = true;
    anyPopped = true;
    l.regrow = env.reduced ? 0.6 : POP_REGROW;
    l.inf.set(0);
    l.el.classList.add('is-gone');
  }

  function regrow(l) {
    l.popped = false;
    l.el.classList.remove('is-gone', 'is-hot');
    // grow back from nothing on the jelly springs
    l.jx.set(0.05);
    l.jy.set(0.05);
    l.jx.target = l.jy.target = 1;
    sound.boing(l.size, 0.5);
    if (anyPopped && !letters.some((o) => o.popped)) {
      anyPopped = false;
      rebuilt();
    }
  }

  // ---------- pluckable ruled line ----------
  const line = { w: 0, h: 0, mid: 0, gx: 0, amp: 0, t: 0, vib: false, held: false, freq: 220, lastY: null };

  function sizeLine() {
    line.w = pluckEl.clientWidth;
    line.h = pluckEl.clientHeight;
    line.mid = line.h / 2;
    pluckEl.querySelector('svg').setAttribute('viewBox', `0 0 ${line.w} ${line.h}`);
    drawLine(0);
  }
  function drawLine(dy) {
    const gx = Math.max(1, Math.min(line.w - 1, line.gx || line.w / 2));
    // quadratic control point doubled so the curve passes through dy at gx
    path.setAttribute('d', `M0 ${line.mid} Q${gx.toFixed(1)} ${(line.mid + dy * 2).toFixed(1)} ${line.w} ${line.mid}`);
  }
  function noteAt(x, pull) {
    const i = Math.max(0, Math.min(NOTES.length - 1, Math.floor((x / line.w) * NOTES.length)));
    return NOTES[i] * (1 + Math.min(0.06, Math.abs(pull) / 1500)); // more tension, slightly sharper
  }
  function twang(amp) {
    line.amp = Math.max(-line.h * 0.6, Math.min(line.h * 0.6, amp));
    line.t = 0;
    line.vib = true;
    line.freq = noteAt(line.gx, amp);
    if (++twangs >= 3) find('pluck');
    sound.pluck(line.freq, Math.min(1, Math.abs(amp) / (line.h * 0.5) + 0.25));
    pluckEl.classList.add('is-hot');
    wake();
  }

  pluckEl.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    const r = pluckEl.getBoundingClientRect();
    line.held = true;
    line.vib = false;
    line.gx = e.clientX - r.left;
    line.amp = e.clientY - r.top - line.mid;
    pluckEl.classList.add('is-hot');
    try {
      pluckEl.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    wake();
  });
  const letGo = () => {
    if (!line.held) return;
    line.held = false;
    twang(line.amp);
  };
  pluckEl.addEventListener('pointerup', letGo);
  pluckEl.addEventListener('pointercancel', letGo);

  // strum: sweep across the line without pressing (mouse) to flick it
  pluckEl.addEventListener('pointermove', (e) => {
    const r = pluckEl.getBoundingClientRect();
    const y = e.clientY - r.top - line.mid;
    if (line.held) {
      line.gx = e.clientX - r.left;
      line.amp = Math.max(-line.h * 0.6, Math.min(line.h * 0.6, y));
      wake();
    } else if (e.pointerType === 'mouse' && line.lastY !== null && Math.sign(y) !== Math.sign(line.lastY) && Math.abs(input.vy) > 250) {
      line.gx = e.clientX - r.left;
      twang(Math.sign(line.lastY) * Math.min(line.h * 0.5, Math.abs(input.vy) / 60));
    }
    line.lastY = y;
  });
  pluckEl.addEventListener('pointerleave', () => (line.lastY = null));

  function stepLine(dt) {
    if (line.held) {
      drawLine(line.amp);
      return true;
    }
    if (!line.vib) return false;
    line.t += dt;
    const decay = Math.exp(-line.t * (env.reduced ? 30 : 4.2));
    // visible wobble at a watchable rate, faster for higher notes
    const dy = line.amp * decay * Math.cos(line.t * Math.PI * 2 * (7 + line.freq / 60));
    drawLine(dy);
    if (decay < 0.01) {
      line.vib = false;
      drawLine(0);
      pluckEl.classList.remove('is-hot');
      return false;
    }
    return true;
  }

  sizeLine();

  // ---------- frame ----------
  function render(l) {
    const vx = l.px.x;
    const vy = l.py.x;
    const len = Math.hypot(vx, vy);
    const inf = 1 + Math.max(0, l.inf.x) * 0.85;
    let t = '';
    if (len > 0.5) {
      const a = Math.atan2(vy, vx);
      const s = 1 + len / l.w; // stretch along the pull
      const n = 1 / Math.sqrt(s); // thinner across it
      t = `translate3d(${(vx / 2).toFixed(1)}px,${(vy / 2).toFixed(1)}px,0) rotate(${a.toFixed(4)}rad) scale(${s.toFixed(3)},${n.toFixed(3)}) rotate(${(-a).toFixed(4)}rad) `;
    }
    const jx = l.jx.x * inf;
    const jy = l.jy.x * inf;
    if (Math.abs(jx - 1) > 0.001 || Math.abs(jy - 1) > 0.001) t += `scale(${jx.toFixed(3)},${jy.toFixed(3)})`;
    if (t !== l._t) {
      l.el.style.transform = t;
      l._t = t;
    }
  }

  return {
    letters: head.letters,
    jelly,
    activate() {
      active = true;
    },
    // keep pressing Enter: the same letter inflates until it pops
    keyboard() {
      const live = letters.filter((l) => !l.popped);
      const l = live.find((x) => x.inf.target > 0) || live[(Math.random() * live.length) | 0];
      if (l) inflate(l);
    },
    deactivate() {
      active = false;
      endDrag();
    },
    update(dt) {
      let busy = false;
      if (drag) {
        const { l } = drag;
        const p = localXY(input.x, input.y);
        let dx = p.x - l.hx;
        let dy = p.y - l.hy;
        if (Math.hypot(p.x - drag.x0, p.y - drag.y0) > 8) drag.moved = true;
        if (drag.moved) {
          // rubbery resistance: easy at first, then it fights back
          const len = Math.hypot(dx, dy) || 1;
          const max = l.w * 3.2;
          const eff = max * Math.tanh(len / max);
          dx = (dx / len) * eff;
          dy = (dy / len) * eff;
          l.px.set(dx);
          l.py.set(dy);
          const tension = eff / max;
          axes(l, { wght: 800, BNCE: tension * 100, INFM: tension * 100 });
          l.el.classList.add('is-hot');
          if (tension > 0.15) sound.squeak(tension);
          // 0.6 = pulled about 2.2 letter-widths; 0.72 asked for nearly 3,
          // more than the screen allows for a big letter on laptop
          if (tension > 0.6 && !l.hardCounted) {
            l.hardCounted = true;
            ui.broke(1);
            find('stretch');
          }
        }
        busy = true;
      }
      for (const l of letters) {
        if (l.popped) {
          l.regrow -= dt;
          if (l.regrow <= 0) regrow(l);
          busy = true;
          continue;
        }
        // inflation deflates on its own if you stop tapping
        if (l.inf.target > 0 && performance.now() - l.lastTap > 1200) {
          l.inf.target = Math.max(0, l.inf.target - dt * 0.35);
          if (l.inf.target === 0) l.el.classList.remove('is-hot');
        }
        if (!drag || drag.l !== l) {
          l.px.step(dt);
          l.py.step(dt);
          // wobble axes ride the snap-back
          const wob = Math.min(1, Math.hypot(l.px.x, l.py.x) / l.w);
          if (wob > 0.02) axes(l, { wght: 800, BNCE: wob * 100 * Math.sign(l.px.v || 1), INFM: wob * 100 });
          else if (l.inf.target === 0) {
            axes(l, { wght: 800, BNCE: 0, INFM: 0 });
            if (l.px.idle && l.py.idle) l.el.classList.remove('is-hot');
          }
        }
        l.jx.step(dt);
        l.jy.step(dt);
        l.inf.step(dt);
        render(l);
        if (!(l.px.idle && l.py.idle && l.jx.idle && l.jy.idle && l.inf.idle) || l.inf.target > 0) busy = true;
      }
      if (stepLine(dt)) busy = true;
      return busy;
    },
    resize() {
      head.layout();
      sizeLine();
    },
    reset() {
      for (const l of letters) {
        if (l.popped) regrow(l);
        l.inf.set(0);
        l.px.set(0);
        l.py.set(0);
      }
    },
  };
}

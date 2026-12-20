// 35. Spin the loader. A loading ring you can grab and spin; it keeps its
// momentum when you let go. Spin it fast enough for long enough and the page
// finally "loads", with a small cheer. Then it starts loading again.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui, rebuilt } from '../core/ui.js';
import { find } from '../core/finds.js';
import { burst } from '../fx/particles.js';

const TAU = Math.PI * 2;

export default function loader(el) {
  const ring = el.querySelector('.loader-ring');
  const spinner = el.querySelector('.loader-spin');
  const pct = el.querySelector('.loader-pct');
  let angle = 0; // radians
  let vel = env.reduced ? 0 : 2.2; // rad/s: idles like a real spinner
  let grab = null; // {id, a, t}
  let progress = 0;
  let loadedAt = 0;
  let ticks = 0;

  const centre = () => {
    const r = ring.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const angleAt = (e) => {
    const c = centre();
    return Math.atan2(e.clientY - c.y, e.clientX - c.x);
  };

  ring.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || loadedAt) return;
    e.playClaimed = true;
    grab = { id: e.pointerId, a: angleAt(e), t: performance.now() };
    try {
      ring.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    sound.tick(40);
  });
  ring.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const a = angleAt(e);
    let d = a - grab.a;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    const now = performance.now();
    const dt = Math.max(0.008, (now - grab.t) / 1000);
    angle += d;
    vel = vel * 0.5 + (d / dt) * 0.5;
    grab.a = a;
    grab.t = now;
  });
  const release = (e) => {
    if (grab && e.pointerId === grab.id) grab = null;
  };
  ring.addEventListener('pointerup', release);
  ring.addEventListener('pointercancel', release);
  // keyboard: each press is a hard flick
  ring.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    vel += 9;
  });

  function loaded() {
    loadedAt = performance.now();
    grab = null;
    pct.textContent = 'loaded. that was the whole page.';
    const c = centre();
    burst(c.x, c.y, { count: 40, speed: 700, size: 7 });
    sound.cheer();
    ui.broke(1);
    find('loader');
  }

  return {
    update(dt, now) {
      if (loadedAt) {
        vel *= Math.exp(-dt * 3);
        if (now - loadedAt > 3200) {
          loadedAt = 0;
          progress = 0;
          vel = env.reduced ? 0 : 2.2;
          rebuilt();
        }
      } else if (!grab) {
        // friction, settling back to a lazy idle spin
        const idle = env.reduced ? 0 : 2.2 * Math.sign(vel || 1);
        vel = idle + (vel - idle) * Math.exp(-dt * 0.55);
      }
      angle += grab ? 0 : vel * dt;
      const rps = Math.abs(vel) / TAU;
      if (!loadedAt) {
        // only real speed loads anything; slow spinning loses ground
        // a strong spin loads it in 3 to 5 seconds (was about 10 at 2 turns a second)
        if (rps > 1.2) progress += (rps - 0.8) * dt * 16;
        else progress = Math.max(0, progress - dt * 5);
        if (progress >= 100) loaded();
        else pct.textContent = `loading ${Math.floor(progress)}%`;
        if (rps > 1.4 && (ticks += rps * dt) > 1) {
          ticks = 0;
          sound.tick(60);
        }
      }
      spinner.style.transform = `rotate(${angle.toFixed(3)}rad)`;
      return true;
    },
    reset() {
      progress = 0;
      loadedAt = 0;
      vel = env.reduced ? 0 : 2.2;
    },
  };
}

// 33. Runaway cookie banner. "Accept" runs from the cursor (on touch, it
// dodges the finger as it lands). It tires a little every time, so it can
// be caught: then it says "fine. accepted." and the banner leaves. It comes
// back a few seconds later, because of course it does.

import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';

const BACK_MS = 5200;

export default function cookie(el) {
  const banner = el.querySelector('.cookie');
  const btn = el.querySelector('.cookie-accept');
  const label = btn.querySelector('span');
  const copy = el.querySelector('.cookie-copy');
  const first = copy.textContent;
  let dodges = 0;
  let accepted = false;
  let backAt = 0;
  let pos = { x: 0, y: 0 };
  let skipClick = false;

  function dodge(px, py) {
    const area = el.getBoundingClientRect();
    const b = btn.getBoundingClientRect();
    // jump to a spot in the station well away from the pointer
    let best = null;
    for (let i = 0; i < 12; i++) {
      const x = 16 + Math.random() * (area.width - b.width - 32);
      const y = 16 + Math.random() * (area.height - b.height - 32);
      const d = Math.hypot(area.left + x + b.width / 2 - px, area.top + y + b.height / 2 - py);
      if (!best || d > best.d) best = { x, y, d };
    }
    // offset from where the button sits in the layout
    const homeX = b.left - area.left - pos.x;
    const homeY = b.top - area.top - pos.y;
    pos = { x: best.x - homeX, y: best.y - homeY };
    btn.style.transform = `translate(${pos.x.toFixed(0)}px, ${pos.y.toFixed(0)}px)`;
    dodges++;
    sound.tick(30);
  }

  // it tires: certain to run the first few times, then less and less likely
  const wantsToRun = () => dodges < 3 || Math.random() > (dodges - 2) / 5;

  el.addEventListener('pointermove', (e) => {
    if (accepted || e.pointerType !== 'mouse') return;
    const b = btn.getBoundingClientRect();
    const d = Math.hypot(b.left + b.width / 2 - e.clientX, b.top + b.height / 2 - e.clientY);
    if (d < Math.max(b.width, b.height) * 0.7 + 30 && !btn._near) {
      btn._near = true;
      if (wantsToRun()) dodge(e.clientX, e.clientY);
    } else if (d > Math.max(b.width, b.height) + 40) btn._near = false;
  });
  btn.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    if (accepted || e.pointerType === 'mouse') return;
    if (wantsToRun()) {
      skipClick = true;
      dodge(e.clientX, e.clientY);
    }
  });
  btn.addEventListener('click', () => {
    if (skipClick) {
      skipClick = false;
      return;
    }
    if (accepted) return;
    accepted = true;
    label.textContent = 'fine. accepted.';
    sound.pop(60);
    ui.broke(1);
    find('cookie');
    // the object layer drops real cookies out of the banner
    el.dispatchEvent(new CustomEvent('cookies', { bubbles: true }));
    setTimeout(() => banner.classList.add('is-gone'), env.reduced ? 300 : 900);
    backAt = performance.now() + BACK_MS;
  });

  function reset(policy = false) {
    accepted = false;
    dodges = 0;
    pos = { x: 0, y: 0 };
    btn.style.transform = '';
    label.textContent = 'Accept';
    copy.textContent = policy ? 'We updated our cookie policy. It is longer now.' : first;
    banner.classList.remove('is-gone');
  }

  return {
    update(dt, now) {
      if (backAt && now > backAt) {
        backAt = 0;
        reset(true);
        ui.toast('fixed it. again.');
      }
      return !!backAt;
    },
    reset() {
      backAt = 0;
      reset();
    },
  };
}

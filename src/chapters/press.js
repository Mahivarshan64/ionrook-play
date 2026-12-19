// 7. DON'T PRESS (28): one red button. Press it and the screen cracks from
// that point, then falls away in glass shards onto the ending behind it.

import { shatter } from '../fx/shatter.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { manager } from '../core/chapters.js';

const INK = '#16130f';
const BONE = '#ede8df';
const SIGNAL = '#ff2e1f';
const SIGNAL_BASE = '#8f1a10';
import { find } from '../core/finds.js';

export default function create(section) {
  const btn = section.querySelector('.big-red');
  const hint = section.querySelector('.press-hint');
  let breaking = false;
  // the button is a photographed arcade button; the glass paints the pressed one
  const pressedArt = new Image();
  pressedArt.decoding = 'async';
  pressedArt.src = '/objects/red-button-pressed.webp';

  // an image laid into a box the way CSS "contain, bottom" would
  function drawContain(ctx, img, r, alignBottom = true) {
    const k = Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight);
    const w = img.naturalWidth * k;
    const h = img.naturalHeight * k;
    ctx.drawImage(img, r.left + (r.width - w) / 2, alignBottom ? r.bottom - h : r.top + (r.height - h) / 2, w, h);
  }

  // the glass shows exactly this screen: ink, the line, the pressed button
  function paint(ctx, w, h) {
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, w, h);
    const hr = hint.getBoundingClientRect();
    const cs = getComputedStyle(hint);
    ctx.fillStyle = BONE;
    ctx.font = `italic 400 ${cs.fontSize} ${cs.fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hint.textContent, hr.left + hr.width / 2, hr.top + hr.height / 2);
    const br = btn.getBoundingClientRect();
    // the rook, if it's standing here, goes down with the glass
    const rook = section.querySelector('.is-rook img');
    if (rook?.complete && rook.naturalWidth) drawContain(ctx, rook, rook.getBoundingClientRect(), false);
    if (pressedArt.complete && pressedArt.naturalWidth) {
      drawContain(ctx, pressedArt, br);
      return;
    }
    const cx = br.left + br.width / 2;
    const cy = br.top + br.height / 2;
    const r = br.width / 2;
    ctx.fillStyle = SIGNAL_BASE;
    ctx.beginPath();
    ctx.arc(cx, cy + 2, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = SIGNAL;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  btn.addEventListener('pointerdown', (e) => {
    e.playClaimed = true;
    sound.click();
  });

  btn.addEventListener('click', (e) => {
    if (breaking) return;
    breaking = true;
    find('press');
    btn.classList.add('is-pressed');

    // line the chapter up with the screen so the glass matches what you see
    const top = section.getBoundingClientRect().top;
    if (Math.abs(top) > 2) window.scrollBy(0, top);

    const br = btn.getBoundingClientRect();
    const fromPointer = e.detail > 0 && e.clientX > 0;
    const point = fromPointer ? { x: e.clientX, y: e.clientY } : { x: br.left + br.width / 2, y: br.top + br.height / 2 };

    sound.crack();
    shatter({
      point,
      paint,
      crackColor: SIGNAL,
      edgeColor: 'rgba(237, 232, 223, 0.35)',
      onBroken(count) {
        sound.glass();
        ui.broke(count);
        manager.goTo('end', { instant: true });
      },
      onDone() {
        breaking = false;
        btn.classList.remove('is-pressed');
        document.querySelector('#end .end-line')?.focus?.({ preventScroll: true });
      },
    });
  });

  return {
    reset() {
      btn.classList.remove('is-pressed');
    },
  };
}

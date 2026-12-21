// BEHIND THE GLASS: the offer. The score line reads how much the visitor
// found. "Play again" resets every chapter and goes back to the top.

import { sound } from '../core/sound.js';
import { manager } from '../core/chapters.js';
import { finds, onFind, verdict, TOTAL } from '../core/finds.js';

export default function create(section) {
  const again = section.querySelector('.play-again');
  const line = section.querySelector('.end-line');
  const score = section.querySelector('.end-score');
  line.setAttribute('tabindex', '-1'); // focus target after the glass falls

  const write = () => {
    score.textContent = `found ${finds.count} of ${TOTAL}. ${verdict()}`;
  };
  write();
  onFind(write);

  // the mess card: drawn on demand, in its own chunk
  const messBtn = section.querySelector('.mess-open');
  let mess = null;
  messBtn?.addEventListener('click', () => {
    sound.click();
    (mess ||= import('../fx/mess.js').then((m) => m.createMess())).then((m) => m.open(messBtn));
  });

  again.addEventListener('click', () => {
    sound.click();
    manager.resetAll();
    document.querySelector('#arrival .enter')?.focus({ preventScroll: true });
  });

  return {
    activate: write,
  };
}

// 8. BEHIND THE GLASS: the offer. "Play again" resets every chapter and
// goes back to the top.

import { sound } from '../core/sound.js';
import { manager } from '../core/chapters.js';

export default function create(section) {
  const again = section.querySelector('.play-again');
  const line = section.querySelector('.end-line');
  line.setAttribute('tabindex', '-1'); // focus target after the glass falls

  again.addEventListener('click', () => {
    sound.click();
    manager.resetAll();
    document.querySelector('#arrival .enter')?.focus({ preventScroll: true });
  });

  return {};
}

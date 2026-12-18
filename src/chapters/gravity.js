// Stub: replaced in a later phase. Splits and fits the headline so the page renders.
import { headline } from '../core/letters.js';

export default function create(section) {
  const head = section.querySelector('.headline:not(.sr-only)') ? headline(section) : null;
  return {
    resize() {
      head?.layout();
    },
  };
}

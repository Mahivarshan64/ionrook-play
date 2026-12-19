// Small geometry helpers for the object layer.

// An element's box in its section's coordinates (ignores transforms on the
// element itself, which is what we want for letters mid-wobble).
export function boxIn(el, root) {
  let x = 0;
  let y = 0;
  let n = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight, cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 };
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

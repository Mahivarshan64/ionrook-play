// Goo filter: blur + alpha threshold, so shapes that touch flow into each
// other like melting wax. Used briefly on CHAOS while the word melts.

let made = false;

export function gooFilter() {
  if (made) return 'url(#goo)';
  made = true;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = `
    <filter id="goo" x="-20%" y="-20%" width="140%" height="160%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b" />
      <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="g" />
      <feComposite in="SourceGraphic" in2="g" operator="atop" />
    </filter>`;
  document.body.appendChild(svg);
  return 'url(#goo)';
}

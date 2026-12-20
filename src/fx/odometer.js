// Odometer digits: each digit is a strip of 0-9 that rolls to its value.
// The number itself stays readable to screen readers; the strips are hidden.
// Under reduced motion the strips jump (CSS sets transition: none).

export function odometer(el) {
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  const view = document.createElement('span');
  view.className = 'odo';
  view.setAttribute('aria-hidden', 'true');
  el.textContent = '';
  el.append(sr, view);
  let cols = [];

  function column() {
    const d = document.createElement('span');
    d.className = 'odo-d';
    const strip = document.createElement('span');
    strip.className = 'odo-strip';
    for (let n = 0; n < 10; n++) {
      const g = document.createElement('span');
      g.textContent = n;
      strip.append(g);
    }
    d.append(strip);
    return { d, strip };
  }

  return function set(value) {
    const str = String(Math.max(0, Math.floor(value)));
    sr.textContent = str;
    // grow or shrink to the digit count; new columns start at 0 and roll up
    while (cols.length < str.length) {
      const c = column();
      view.prepend(c.d);
      cols.unshift(c);
    }
    while (cols.length > str.length) cols.shift().d.remove();
    // read layout once so a new column's 0 is painted before it rolls
    void view.offsetWidth;
    cols.forEach((c, i) => {
      c.strip.style.transform = `translateY(${-Number(str[i]) * 10}%)`;
    });
  };
}

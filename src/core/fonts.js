// Self-hosted variable fonts. Anybody is declared in CSS and preloaded;
// every other face is fetched with the FontFace API only when its chapter
// gets close, so the first paint only pays for one font.

const REGISTRY = {
  anybody: { family: 'Anybody', url: '/fonts/anybody.woff2', d: { weight: '100 900', stretch: '50% 150%' } },
  hand: { family: 'Shantell Sans', url: '/fonts/shantell.woff2', d: { weight: '300 800' } },
  magnet: { family: 'Bricolage Grotesque', url: '/fonts/bricolage.woff2', d: { weight: '200 800', stretch: '75% 100%' } },
  chaos: { family: 'Climate Crisis', url: '/fonts/climate.woff2', d: { weight: '400' } },
  world: { family: 'Fraunces', url: '/fonts/fraunces.woff2', d: { weight: '100 900' } },
  serif: { family: 'Instrument Serif', url: '/fonts/instrument-italic.woff2', d: { style: 'italic', weight: '400' } },
};

const pending = new Map();

export function loadFont(key) {
  if (pending.has(key)) return pending.get(key);
  const f = REGISTRY[key];
  if (!f) return Promise.resolve(false);
  let p;
  if (key === 'anybody') {
    // declared in tokens.css; just wait for it
    p = document.fonts.load('900 100px "Anybody"').then(() => true, () => false);
  } else {
    const face = new FontFace(f.family, `url(${f.url}) format("woff2")`, { display: 'swap', ...f.d });
    document.fonts.add(face);
    p = face.load().then(
      () => true,
      () => false // fallback stacks in tokens.css take over
    );
  }
  pending.set(key, p);
  return p;
}

export function loadFonts(keys) {
  return Promise.all(keys.map(loadFont));
}

export function family(key) {
  return REGISTRY[key]?.family;
}

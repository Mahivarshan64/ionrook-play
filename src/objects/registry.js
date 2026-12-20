// Every object on the site: how big it is, what it's made of, how its body
// is shaped. Sizes are a multiple of the stage unit (see unit() below), so a
// bowling ball reads as a bowling ball on a phone and on a 4K screen.
//
// shape: 'circle' (rolls, cheapest), 'hull' (convex hull traced from the
// PNG's alpha by scripts/objects.py), 'box' (w x h fraction of the image).
// mat: impact sound. 'thud' = heavy, 'tick' = light, 'none' = silent.

export const OBJECTS = {
  rook: { size: 1.05, shape: 'hull', density: 0.007, restitution: 0.05, friction: 0.9, frictionAir: 0.012, mat: 'thud' },

  'bowling-ball': { size: 0.95, shape: 'circle', r: 0.97, density: 0.04, restitution: 0.04, friction: 0.4, frictionAir: 0.004, mat: 'thud' },
  feather: { size: 1.1, shape: 'hull', density: 0.0003, restitution: 0.1, friction: 0.9, frictionAir: 0.16, mat: 'none' },
  apple: { size: 0.62, shape: 'circle', r: 0.92, density: 0.004, restitution: 0.3, friction: 0.6, frictionAir: 0.01, mat: 'thud' },

  'rubber-duck': { size: 0.8, shape: 'hull', density: 0.0015, restitution: 0.55, friction: 0.5, frictionAir: 0.014, mat: 'tick' },
  balloon: { size: 0.95, shape: 'hull', density: 0.0004, restitution: 0.7, friction: 0.2, frictionAir: 0.05, mat: 'tick', buoyant: 0.9 },
  'elastic-band': { size: 0.8, shape: 'hull', density: 0.001, restitution: 0.85, friction: 0.6, frictionAir: 0.02, mat: 'tick' },

  'horseshoe-magnet': { size: 0.85, shape: 'hull', density: 0.008, restitution: 0.05, friction: 0.7, frictionAir: 0.02, mat: 'thud' },
  paperclip: { size: 0.36, shape: 'hull', density: 0.003, restitution: 0.2, friction: 0.4, frictionAir: 0.03, mat: 'tick' },

  'paint-tube': { size: 0.85, shape: 'hull', density: 0.002, restitution: 0.15, friction: 0.7, frictionAir: 0.015, mat: 'tick' },
  'broken-mug': { size: 0.72, shape: 'hull', density: 0.004, restitution: 0.1, friction: 0.7, frictionAir: 0.012, mat: 'thud' },
  'rubber-stamp': { size: 0.72, shape: 'hull', density: 0.004, restitution: 0.08, friction: 0.8, frictionAir: 0.014, mat: 'thud' },

  planet: { size: 0.95, shape: 'hull', density: 0.003, restitution: 0.3, friction: 0.5, frictionAir: 0.012, mat: 'thud' },
  moon: { size: 0.55, shape: 'circle', r: 0.96, density: 0.003, restitution: 0.25, friction: 0.5, frictionAir: 0.012, mat: 'thud' },
  'paper-plane': { size: 0.8, shape: 'hull', density: 0.0005, restitution: 0.2, friction: 0.5, frictionAir: 0.06, mat: 'none' },

  'bubble-wrap-roll': { size: 0.9, shape: 'hull', density: 0.0008, restitution: 0.4, friction: 0.6, frictionAir: 0.02, mat: 'tick' },
  'slime-jar': { size: 0.75, shape: 'hull', density: 0.005, restitution: 0.05, friction: 0.8, frictionAir: 0.012, mat: 'thud' },
  'sand-timer': { size: 0.85, shape: 'hull', density: 0.004, restitution: 0.1, friction: 0.8, frictionAir: 0.012, mat: 'thud' },

  cookie: { size: 0.62, shape: 'circle', r: 0.95, density: 0.002, restitution: 0.15, friction: 0.8, frictionAir: 0.014, mat: 'tick' },
  'cookie-bitten': { size: 0.62, shape: 'circle', r: 0.95, density: 0.002, restitution: 0.15, friction: 0.8, frictionAir: 0.014, mat: 'tick' },
  'popup-stack': { size: 0.95, shape: 'hull', density: 0.002, restitution: 0.1, friction: 0.8, frictionAir: 0.014, mat: 'tick' },
  'loading-wheel': { size: 0.8, shape: 'circle', r: 0.96, density: 0.002, restitution: 0.3, friction: 0.6, frictionAir: 0.01, mat: 'tick' },

  'red-button': { size: 1.4, shape: 'hull', static: true, mat: 'thud' },
  'red-button-pressed': { size: 1.4, shape: 'hull', static: true, mat: 'thud' },
};

// Props per chapter, in priority order: a phone keeps the first two.
export const CHAPTER_PROPS = {
  arrival: [],
  gravity: ['bowling-ball', 'feather', 'apple'],
  rubber: ['rubber-duck', 'balloon', 'elastic-band'],
  // the only intentional duplicate: three paperclips for the magnet to pull
  magnet: ['horseshoe-magnet', 'paperclip', 'paperclip', 'paperclip'],
  chaos: ['paint-tube', 'rubber-stamp', 'broken-mug'],
  world: ['planet', 'paper-plane'], // the moon is the moon button
  satisfying: ['slime-jar', 'bubble-wrap-roll', 'sand-timer'],
  bad: ['cookie', 'popup-stack', 'loading-wheel'],
  press: [],
  end: [],
};

// Stage unit in px: the width of a "1.0" object.
export function unit(w, h) {
  const m = Math.min(w, h);
  return Math.max(64, Math.min(200, m * (w < 640 ? 0.26 : 0.17)));
}

export const MAX_PROPS = { phone: 2, other: 4 };

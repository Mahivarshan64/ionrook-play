// Chess pieces turned on a lathe: [radius, height] profiles, heights 0 to 1.
import { LatheGeometry, Vector2, Mesh, Group, BoxGeometry, SphereGeometry, CylinderGeometry, TorusGeometry } from 'three';

const PROFILE = {
  pawn: [[0, 0], [0.3, 0], [0.31, 0.05], [0.29, 0.1], [0.24, 0.13], [0.25, 0.17], [0.17, 0.24], [0.12, 0.38], [0.1, 0.54], [0.12, 0.6], [0.2, 0.63], [0.2, 0.66], [0.11, 0.69]],
  rook: [[0, 0], [0.36, 0], [0.37, 0.05], [0.35, 0.1], [0.29, 0.13], [0.31, 0.18], [0.23, 0.25], [0.19, 0.42], [0.18, 0.6], [0.2, 0.66], [0.27, 0.69], [0.27, 0.72], [0.24, 0.74], [0.3, 0.8], [0.3, 0.92], [0.22, 0.92], [0.22, 0.84], [0, 0.84]],
  king: [[0, 0], [0.32, 0], [0.33, 0.04], [0.31, 0.08], [0.25, 0.1], [0.27, 0.14], [0.18, 0.2], [0.13, 0.36], [0.11, 0.54], [0.13, 0.6], [0.22, 0.63], [0.22, 0.66], [0.14, 0.68], [0.2, 0.82], [0.21, 0.86], [0.1, 0.9], [0, 0.91]],
};

function lathe(name, h, seg) {
  return new LatheGeometry(PROFILE[name].map(([r, y]) => new Vector2(r * h * (name === 'king' ? 0.78 : 1), y * h)), seg);
}

// origin at the piece's middle, so it doubles as the physics body's centre
export function piece(name, h, mat, ring) {
  const g = new Group();
  const add = (geo, m, x, y, z) => {
    const e = new Mesh(geo, m);
    e.position.set(x, y - h / 2, z);
    e.castShadow = true;
    e.receiveShadow = true;
    g.add(e);
    return e;
  };
  add(lathe(name, h, 40), mat, 0, 0, 0);
  if (name === 'pawn') add(new SphereGeometry(0.17 * h, 28, 20), mat, 0, 0.83 * h, 0);
  if (name === 'king') {
    add(new BoxGeometry(0.05 * h, 0.15 * h, 0.05 * h), mat, 0, 0.965 * h, 0);
    add(new BoxGeometry(0.13 * h, 0.05 * h, 0.05 * h), mat, 0, 0.975 * h, 0);
  }
  if (name === 'rook') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = add(new CylinderGeometry(0.3 * h, 0.3 * h, 0.1 * h, 5, 1, true, a - 0.3, 0.6), mat, 0, 0.96 * h, 0);
      b.material = mat;
      const t = add(new BoxGeometry(0.17 * h, 0.1 * h, 0.075 * h), mat, Math.sin(a) * 0.258 * h, 0.965 * h, Math.cos(a) * 0.258 * h);
      t.rotation.y = a;
    }
  }
  if (ring) {
    const t = add(new TorusGeometry(0.275 * h, 0.014 * h, 10, 48), ring, 0, 0.705 * h, 0);
    t.rotation.x = Math.PI / 2;
  }
  return g;
}

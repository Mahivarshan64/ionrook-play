// THE BOARD: chess, played as bowling. Pull the rook back and let go. Ten
// pieces, one of them the king.

import {
  Scene, PerspectiveCamera, DirectionalLight, HemisphereLight, Mesh, BoxGeometry, MeshStandardMaterial, MeshPhysicalMaterial,
  InstancedMesh, Matrix4, Color, Vector3, Vector2, Raycaster, Plane, CircleGeometry, MeshBasicMaterial, Group,
} from 'three';
import { World, Body, Box, Cylinder, Vec3, Material, ContactMaterial, SAPBroadphase } from 'cannon-es';
import { host } from '../gl/gl.js';
import { piece } from '../gl/pieces.js';
import { env } from '../core/env.js';
import { sound } from '../core/sound.js';
import { ui } from '../core/ui.js';
import { find } from '../core/finds.js';
import { wake } from '../core/loop.js';
import { gesture, clamp } from '../toys/kit.js';

const COLS = 6;
const ROWS = 11;
const Z0 = 4.2; // the rook's end of the board
const START = { x: 0, z: 2.6 };

export default function create(section) {
  const el = section.querySelector('.board-stage');
  const score = section.querySelector('.board-score');
  const line = section.querySelector('.board-line');
  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 80);

  // ---------- the look ----------
  const css = getComputedStyle(section);
  const bone = new MeshPhysicalMaterial({ color: '#efe6d6', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25 });
  const ink = new MeshPhysicalMaterial({ color: '#1b1815', roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const gold = new MeshPhysicalMaterial({ color: '#ffd02e', roughness: 0.28, clearcoat: 0.8 });
  const copper = new MeshStandardMaterial({ color: '#b5603a', metalness: 0.9, roughness: 0.3 });
  const sun = new DirectionalLight(0xfff4e2, 2.2);
  sun.position.set(-5, 9, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 8, bottom: -8, near: 1, far: 24 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, new HemisphereLight(0xffffff, 0x1d5c45, 0.35));

  const midZ = Z0 - ROWS / 2;
  const slab = new Mesh(new BoxGeometry(COLS + 0.5, 0.5, ROWS + 0.5), new MeshStandardMaterial({ color: '#16130f', roughness: 0.6 }));
  slab.position.set(0, -0.27, midZ);
  slab.receiveShadow = true;
  scene.add(slab);
  const squares = new InstancedMesh(new BoxGeometry(1, 0.04, 1), new MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.55 }), COLS * ROWS);
  const m4 = new Matrix4();
  const light = new Color('#ede8df');
  const dark = new Color('#2f7a5c');
  for (let r = 0, i = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++, i++) {
      m4.setPosition(c - (COLS - 1) / 2, -0.02, Z0 - 0.5 - r);
      squares.setMatrixAt(i, m4);
      squares.setColorAt(i, (r + c) % 2 ? light : dark);
    }
  }
  squares.receiveShadow = true;
  scene.add(squares);

  // ---------- the bodies ----------
  const world = new World({ gravity: new Vec3(0, -16, 0) });
  world.broadphase = new SAPBroadphase(world);
  world.allowSleep = true;
  const mWood = new Material('wood');
  world.addContactMaterial(new ContactMaterial(mWood, mWood, { friction: 0.22, restitution: 0.22 }));
  // the rook glides (felt on its foot): with the pawns' friction it tripped and vaulted them
  const mFelt = new Material('felt');
  world.addContactMaterial(new ContactMaterial(mWood, mFelt, { friction: 0.02, restitution: 0.3 }));
  const floor = new Body({ mass: 0, material: mWood, shape: new Box(new Vec3((COLS + 0.5) / 2, 0.5, (ROWS + 0.5) / 2)), position: new Vec3(0, -0.5, midZ) });
  world.addBody(floor);

  const pins = [];
  const tilt = new Vec3();
  const up = new Vec3(0, 1, 0);
  function addPiece(name, h, r, mass, x, z, mat, ring, wood = mWood) {
    const g = piece(name, h, mat, ring);
    scene.add(g);
    // a wide foot and a narrower body: it wobbles before it goes over
    const b = new Body({ mass, material: wood, linearDamping: 0.12, angularDamping: 0.18, sleepSpeedLimit: 0.15, sleepTimeLimit: 0.4 });
    b.addShape(new Cylinder(r, r, h * 0.2, 12), new Vec3(0, -h * 0.4, 0));
    b.addShape(new Cylinder(r * 0.66, r * 0.6, h * 0.8, 10), new Vec3(0, h * 0.1, 0));
    world.addBody(b);
    const p = { name, g, b, h, home: new Vec3(x, h / 2 + 0.005, z), down: false, back: 0, fx: 0, from: null };
    b.addEventListener('collide', (e) => {
      const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
      if (v > 1.1 && e.body !== floor) sound.thud(60 + h * 40, clamp(v / 9, 0.15, 0.8));
      else if (v > 1.6) sound.tick(50);
    });
    return p;
  }
  let n = 0;
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i <= r; i++) {
      const king = r === 2 && i === 1;
      const p = addPiece(king ? 'king' : 'pawn', king ? 1.7 : 1.05, king ? 0.4 : 0.31, king ? 0.9 : 0.45, (i - r / 2) * 1.02, -2.1 - r * 0.92, king ? gold : bone);
      p.king = king;
      pins.push(p);
      n++;
    }
  }
  const rook = addPiece('rook', 1.35, 0.5, 8, START.x, START.z, ink, copper, mFelt);
  rook.b.angularDamping = 0.35;
  const all = [...pins, rook];

  function home(p) {
    p.b.position.copy(p.home);
    p.b.quaternion.set(0, 0, 0, 1);
    p.b.velocity.setZero();
    p.b.angularVelocity.setZero();
    p.down = false;
    p.b.wakeUp();
  }
  all.forEach(home);

  // ---------- aiming ----------
  const dots = Array.from({ length: 9 }, (_, i) => {
    const d = new Mesh(new CircleGeometry(0.12 - i * 0.007, 20), new MeshBasicMaterial({ color: '#ff4a2b', toneMapped: false }));
    d.rotation.x = -Math.PI / 2;
    d.position.y = 0.03;
    d.visible = false;
    scene.add(d);
    return d;
  });
  const band = new Group();
  scene.add(band);

  let state = 'idle'; // idle, aim, roll, settle, back
  let clock = 0;
  let throws = 0;
  let best = 0;
  let mate = false;
  let shake = 0;
  let follow = 0;
  let view = { w: 1, h: 1 };
  const aim = new Vector3();
  const ray = new Raycaster();
  const ndc = new Vector2();
  const ground = new Plane(new Vector3(0, 1, 0), -0.4);
  const camAt = new Vector3();
  const base = { pos: new Vector3(), look: new Vector3() };

  function onGround(x, y, out) {
    ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(ground, out);
  }
  function rookPx() {
    const v = new Vector3(rook.b.position.x, rook.b.position.y, rook.b.position.z).project(camera);
    return { x: ((v.x + 1) / 2) * view.w, y: ((1 - v.y) / 2) * view.h };
  }

  let from = null;
  gesture(el, {
    down(p) {
      if (state !== 'idle') return false;
      const r = rookPx();
      if (Math.hypot(p.x - r.x, p.y - r.y) > Math.max(70, view.h * 0.13)) return false;
      from = { x: p.x, y: p.y };
      state = 'aim';
      aim.set(0, 0, 0);
      sound.tick(40);
      return true;
    },
    move(p) {
      if (state !== 'aim') return;
      const s = Math.min(view.w, view.h) * 0.3;
      aim.set((from.x - p.x) / s, 0, -(p.y - from.y) / s);
      // pushed forward instead of pulled back: read it as a throw that way
      if (aim.z > 0.12) aim.multiplyScalar(-1);
      if (aim.length() > 1) aim.normalize();
      sound.squeak(aim.length() * 0.7);
    },
    up(p) {
      if (state !== 'aim') return;
      const flick = Math.hypot(p.vx, p.vy) > 900 && p.vy < 0;
      if (flick) aim.set(clamp(p.vx / 2600, -0.5, 0.5), 0, -clamp(-p.vy / 2200, 0.5, 1));
      dots.forEach((d) => (d.visible = false));
      if (aim.length() < 0.14) {
        state = 'idle';
        home(rook);
        return;
      }
      launch();
    },
  });

  function launch() {
    const pow = 7 + aim.length() * 15;
    const dir = aim.clone().normalize();
    home(rook);
    rook.b.velocity.set(dir.x * pow, 0, dir.z * pow);
    rook.b.angularVelocity.set(0, (Math.random() - 0.5) * 5, 0);
    state = 'roll';
    clock = 0;
    mate = false;
    throws++;
    sound.whoosh(0.35, true);
    find('bowl');
    wake();
  }

  function count() {
    let k = 0;
    for (const p of pins) {
      if (!p.down) {
        p.b.quaternion.vmult(up, tilt);
        if (tilt.y < 0.72 || p.b.position.y < -0.3) {
          p.down = true;
          ui.broke(1);
          if (p.king) {
            mate = true;
            shake = 1;
            say('checkmate.');
            sound.chime();
            find('mate');
          }
        }
      }
      if (p.down) k++;
    }
    return k;
  }

  let said = '';
  function say(s) {
    if (s === said) return;
    said = s;
    line.textContent = s;
  }
  function verdict(k) {
    if (k === pins.length) {
      find('cleared');
      return 'cleared the board. chess is solved.';
    }
    if (mate) return `checkmate. ${k} down. the button is next.`;
    if (!k) return 'nothing. the pawns are laughing.';
    if (k < 4) return 'the king didn’t even look up.';
    return `${k} down. the king is still standing.`;
  }

  const q0 = { x: 0, y: 0, z: 0 };
  function step(dt) {
    clock += dt;
    if (state === 'back') {
      // everyone climbs back to their square
      const k = Math.min(1, clock / 0.7);
      const e = 1 - (1 - k) ** 3;
      for (const p of all) {
        p.g.position.set(
          p.from.x + (p.home.x - p.from.x) * e,
          p.from.y + (p.home.y - p.from.y) * e + Math.sin(k * Math.PI) * 0.9,
          p.from.z + (p.home.z - p.from.z) * e
        );
        p.g.quaternion.set(p.from.q.x * (1 - e), p.from.q.y * (1 - e), p.from.q.z * (1 - e), p.from.q.w + (1 - p.from.q.w) * e).normalize();
      }
      if (k >= 1) {
        all.forEach(home);
        state = 'idle';
        sound.thud(90, 0.4);
      }
      return;
    }
    if (state === 'aim') {
      const pull = aim.length();
      rook.b.position.set(rook.home.x - aim.x * 0.9, rook.home.y, rook.home.z - aim.z * 0.9);
      rook.b.velocity.setZero();
      rook.b.angularVelocity.setZero();
      rook.b.quaternion.setFromAxisAngle(new Vec3(1, 0, 0), pull * 0.16);
      dots.forEach((d, i) => {
        d.visible = pull > 0.12 && i / dots.length < pull + 0.15;
        const k = 0.9 + i * 0.5;
        const l = aim.length() || 1;
        d.position.x = rook.home.x + (aim.x / l) * k;
        d.position.z = rook.home.z + (aim.z / l) * k;
      });
    }
    world.step(1 / 90, dt, 6);
    if (state === 'roll') {
      const k = count();
      score.textContent = `${k} of ${pins.length}`;
      const still = all.every((p) => p.b.sleepState === 2 || p.b.position.y < -3 || p.b.velocity.length() < 0.12);
      if (clock > 5 || (clock > 1.4 && still)) {
        best = Math.max(best, k);
        say(verdict(k));
        state = 'settle';
        clock = 0;
      }
    }
    if (state === 'settle' && clock > 1.7) {
      for (const p of all) {
        const b = p.b;
        p.from = { x: b.position.x, y: Math.max(-2, b.position.y), z: b.position.z, q: { x: b.quaternion.x, y: b.quaternion.y, z: b.quaternion.z, w: b.quaternion.w } };
      }
      state = 'back';
      clock = 0;
    }
    for (const p of all) {
      p.g.position.copy(p.b.position);
      p.g.quaternion.copy(p.b.quaternion);
    }
  }

  let t = 0;
  function frame(dt) {
    dt = Math.min(dt, 1 / 30);
    t += dt;
    step(dt);
    // the camera leans in after the rook, and drifts a little while it waits
    const go = state === 'roll' || state === 'settle' ? 1 : 0;
    follow += (go - follow) * Math.min(1, dt * 2.6);
    shake = Math.max(0, shake - dt * 1.8);
    const s = shake * shake * 0.16;
    camera.position.copy(base.pos);
    camera.position.z -= follow * 2.1;
    camera.position.y -= follow * 0.9;
    camera.position.x += Math.sin(t * 0.4) * 0.22 + (Math.random() - 0.5) * s;
    camera.position.y += (Math.random() - 0.5) * s;
    camAt.copy(base.look);
    camAt.z -= follow * 0.5;
    camera.lookAt(camAt);
    // the rook hops now and then, to be picked up
    if (state === 'idle' && !env.reduced) {
      const k = (t % 3.4) / 0.5;
      if (k < 1) rook.g.position.y += Math.sin(k * Math.PI) * 0.22;
    }
    return true;
  }

  const h = host({
    el,
    scene,
    camera,
    layout(w, hh) {
      view = { w, h: hh };
      camera.aspect = w / hh;
      const tall = clamp((1.5 - camera.aspect) / 1, 0, 1); // 1 on a phone
      camera.fov = 34 + tall * 12;
      base.pos.set(0, 5.4 + tall * 4.2, 9.4 + tall * 2.4);
      base.look.set(0, 0.1 - tall * 0.2, -0.9 + tall * 0.1);
      camera.updateProjectionMatrix();
    },
    frame,
  });
  if (!h) section.classList.add('no-gl');

  return {
    activate() {
      wake();
    },
    keyboard() {
      if (state !== 'idle') return;
      aim.set((Math.random() - 0.5) * 0.2, 0, -0.9);
      launch();
    },
    reset() {
      all.forEach(home);
      state = 'idle';
      score.textContent = `0 of ${pins.length}`;
      say('');
    },
  };
}

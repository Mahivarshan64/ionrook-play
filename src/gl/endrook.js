// The ending on a laptop: the rook, full size, turning. Drag it round.
import { Scene, PerspectiveCamera, DirectionalLight, MeshPhysicalMaterial, MeshStandardMaterial, Group, Mesh, CircleGeometry, ShadowMaterial } from 'three';
import { host } from './gl.js';
import { piece } from './pieces.js';
import { input } from '../core/input.js';
import { modes } from '../core/chaosmode.js';
import { sound } from '../core/sound.js';
import { gesture, clamp } from '../toys/kit.js';

export default function endRook(el) {
  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 50);
  const ink = new MeshPhysicalMaterial({ color: '#1b1815', roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const ring = new MeshStandardMaterial({ color: '#b5603a', metalness: 0.9, roughness: 0.28 });
  const g = new Group();
  const rook = piece('rook', 2.4, ink, ring);
  g.add(rook);
  scene.add(g);
  const sun = new DirectionalLight(0xffffff, 2.4);
  sun.position.set(-3, 5, 4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  scene.add(sun);
  const floor = new Mesh(new CircleGeometry(4, 40), new ShadowMaterial({ opacity: 0.22 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.205;
  floor.receiveShadow = true;
  scene.add(floor);
  let ry = 0;
  let v = 0.5;
  let rx = 0;
  let held = false;
  gesture(el, {
    down() {
      held = true;
      sound.tick(40);
      return true;
    },
    move(p) {
      v = clamp(p.vx / 130, -14, 14);
    },
    up() {
      held = false;
      if (Math.abs(v) > 8) sound.whoosh(0.4, true);
    },
  });
  return host({
    el,
    scene,
    camera,
    layout(w, h) {
      camera.aspect = w / h;
      camera.position.set(0, 1.5, w / h < 0.9 ? 9.4 : 8);
      camera.lookAt(0, -0.05, 0);
      camera.updateProjectionMatrix();
    },
    frame(dt) {
      if (modes.gold) ink.color.set('#d9a520');
      v += ((held ? v : 0.5) - v) * dt * 0.8;
      ry += v * dt;
      const lean = input.present ? (input.y / innerHeight - 0.5) * 0.25 : 0;
      rx += (lean - rx) * dt * 4;
      g.rotation.set(rx, ry, 0);
      return true;
    },
  });
}

// One WebGL renderer for every 3D moment on the site (YOURS, THE BOARD, the
// ending's rook). Phones cap how many GL contexts a page may hold, so the
// scenes share one canvas: it moves into whichever host is on screen.
// host({ el, scene, camera, frame, layout }) registers a scene; frame(dt)
// runs only while its element is visible.

import {
  WebGLRenderer, PMREMGenerator, NeutralToneMapping, PCFShadowMap, Scene, Mesh,
  BoxGeometry, MeshBasicMaterial, BackSide, Color,
} from 'three';
import { addTick, wake } from '../core/loop.js';
import { env, onEnvChange } from '../core/env.js';

let renderer = null;
let envMap = null;
let failed = false;
const hosts = new Set();
let owner = null;
let slow = 0; // seconds of slow frames: drop the resolution, then the shadows
let scale = 1;

// a photographer's studio: dark room, a big soft light above, strips each side
function studio() {
  const s = new Scene();
  const room = new Mesh(new BoxGeometry(20, 20, 20), new MeshBasicMaterial({ color: new Color(0.16, 0.155, 0.15), side: BackSide }));
  s.add(room);
  const light = (x, y, z, w, h, d, k) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(k, k * 0.98, k * 0.94) }));
    m.position.set(x, y, z);
    s.add(m);
  };
  light(0, 9.5, 0, 9, 0.2, 7, 9);
  light(-9.5, 2, 3, 0.2, 9, 3, 6);
  light(9.5, 3, -2, 0.2, 6, 2, 4);
  light(3, 4, 9.5, 5, 2.4, 0.2, 5);
  return s;
}

export function ready() {
  if (renderer || failed) return renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    failed = true; // no WebGL: the section keeps its words and controls
    return null;
  }
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.domElement.className = 'gl-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const pm = new PMREMGenerator(renderer);
  envMap = pm.fromScene(studio(), 0.03).texture;
  pm.dispose();
  return renderer;
}
export const environment = () => envMap;

function claim(h) {
  if (owner === h) return;
  owner = h;
  h.el.appendChild(renderer.domElement);
  size(h);
}
function size(h) {
  h.w = h.el.clientWidth;
  h.h = h.el.clientHeight;
  if (!h.w || !h.h) return;
  h.layout?.(h.w, h.h);
  if (owner !== h) return;
  renderer.setPixelRatio(Math.min(env.dpr, env.compact ? 1.75 : 2) * scale);
  renderer.setSize(h.w, h.h, false);
}

export function host(h) {
  if (!ready()) return null;
  hosts.add(h);
  h.visible = false;
  h.scene.environment = envMap;
  size(h);
  new IntersectionObserver(
    (es) => {
      h.visible = es[es.length - 1].isIntersecting;
      if (h.visible) claim(h);
      wake();
    },
    { rootMargin: '4% 0px' }
  ).observe(h.el);
  return h;
}

onEnvChange((r) => {
  if (r === 'viewport') return;
  for (const h of hosts) size(h);
  wake();
});

addTick((dt) => {
  if (!owner?.visible) return false;
  // a slow phone: fewer pixels first, then no shadows
  slow = dt > 0.03 ? slow + dt : Math.max(0, slow - dt * 2);
  if (slow > 1.6) {
    slow = 0;
    if (scale > 0.6) scale -= 0.2;
    else renderer.shadowMap.enabled = false;
    size(owner); // clears the canvas: always before the render, never after
  }
  const busy = owner.frame(dt) !== false;
  renderer.render(owner.scene, owner.camera);
  return busy;
});

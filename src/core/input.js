// Unified pointer input: one source of truth for where the cursor/fingers are,
// how fast they move, and a few derived gestures (shake, modifier repel).

import { env } from './env.js';

const pointers = new Map(); // id -> {x, y, type}

export const input = {
  x: -9999,
  y: -9999,
  vx: 0, // px per second, smoothed
  vy: 0,
  speed: 0,
  down: false,
  shift: false,
  right: false,
  present: false, // a mouse is over the page, or a finger is down
  pointers,
  get count() {
    return pointers.size;
  },
};

const bus = new Map();
export function on(type, fn) {
  if (!bus.has(type)) bus.set(type, new Set());
  bus.get(type).add(fn);
  return () => bus.get(type).delete(fn);
}
function emit(type, data) {
  const set = bus.get(type);
  if (set) for (const fn of set) fn(data);
}

let lastT = 0;
let lastX = 0;
let lastY = 0;

function track(e) {
  const now = e.timeStamp || performance.now();
  const dt = Math.max(1, now - lastT) / 1000;
  if (lastT) {
    const ivx = (e.clientX - lastX) / dt;
    const ivy = (e.clientY - lastY) / dt;
    input.vx += (ivx - input.vx) * 0.35;
    input.vy += (ivy - input.vy) * 0.35;
    input.speed = Math.hypot(input.vx, input.vy);
  }
  lastT = now;
  lastX = input.x = e.clientX;
  lastY = input.y = e.clientY;
}

// ---- shake (mouse) : count sharp direction reversals in a short window ----
let reversals = [];
let lastDirX = 0;
function detectShake(e) {
  if (e.pointerType !== 'mouse') return;
  const dir = Math.sign(input.vx);
  if (dir && lastDirX && dir !== lastDirX && Math.abs(input.vx) > 900) {
    const now = performance.now();
    reversals.push(now);
    reversals = reversals.filter((t) => now - t < 700);
    if (reversals.length >= 4) {
      reversals = [];
      emit('shake', { source: 'mouse' });
    }
  }
  if (dir) lastDirX = dir;
}

window.addEventListener(
  'pointermove',
  (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    if (e.isPrimary || e.pointerType === 'mouse') {
      track(e);
      input.present = e.pointerType === 'mouse' || pointers.size > 0;
      input.shift = e.shiftKey;
      detectShake(e);
      emit('move', e);
    }
  },
  { passive: true }
);

window.addEventListener(
  'pointerdown',
  (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    if (e.isPrimary) {
      lastT = 0;
      input.vx = input.vy = input.speed = 0;
      track(e);
    }
    input.down = true;
    input.present = true;
    input.right = e.button === 2;
    input.shift = e.shiftKey;
    emit('down', e);
  },
  { passive: true }
);

function up(e) {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    input.down = false;
    input.right = false;
    if (e.pointerType !== 'mouse') input.present = false;
  }
  emit('up', e);
}
window.addEventListener('pointerup', up, { passive: true });
window.addEventListener('pointercancel', up, { passive: true });
document.documentElement.addEventListener('pointerleave', (e) => {
  if (e.pointerType === 'mouse') {
    input.present = false;
    emit('leave', e);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Shift') input.shift = true;
});
window.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') input.shift = false;
});
window.addEventListener('blur', () => {
  input.shift = false;
  input.down = false;
  pointers.clear();
});

// Right-click is a play gesture (repel) inside chapters, so no context menu there.
window.addEventListener('contextmenu', (e) => {
  if (e.target.closest?.('.chapter[data-play-right]')) e.preventDefault();
  // a long press on a word is a play gesture (melt, black hole), never a menu
  else if (e.target.closest?.('.headline, [data-noinkmenu]')) e.preventDefault();
});

// ---- device motion (shake) + orientation (tilt), behind iOS permission ----
// Only iOS Safari really gates motion behind a prompt. Chrome exposes the same
// function but delivers events without it, so the button is iOS-only.
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const motion = {
  enabled: false,
  needsPermission:
    isIOS && typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function',
  tiltX: 0, // -1..1 left/right
  tiltY: 0, // -1..1 forward/back
};

let lastShake = 0;
function onMotion(e) {
  const a = e.accelerationIncludingGravity || e.acceleration;
  if (!a) return;
  const mag = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
  // gravity alone reads ~9.8; a real shake spikes well past it
  if (mag > 24 && performance.now() - lastShake > 900) {
    lastShake = performance.now();
    emit('shake', { source: 'device' });
  }
}
function onOrient(e) {
  if (e.gamma == null) return;
  motion.enabled = true;
  const angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  let g = e.gamma;
  let b = e.beta - 35; // phones are held tipped back
  if (angle === 90) [g, b] = [b, -g];
  else if (angle === -90 || angle === 270) [g, b] = [-b, g];
  motion.tiltX = Math.max(-1, Math.min(1, g / 45));
  motion.tiltY = Math.max(-1, Math.min(1, b / 45));
}

let motionStarted = false;
function startMotion() {
  if (motionStarted) return;
  motionStarted = true;
  window.addEventListener('devicemotion', onMotion, { passive: true });
  window.addEventListener('deviceorientation', onOrient, { passive: true });
}

// Call from a tap handler. Resolves true when motion events are flowing.
export async function requestMotion() {
  if (motion.needsPermission) {
    try {
      const r1 = await DeviceOrientationEvent.requestPermission();
      if (typeof DeviceMotionEvent !== 'undefined' && DeviceMotionEvent.requestPermission) {
        await DeviceMotionEvent.requestPermission().catch(() => 'denied');
      }
      if (r1 !== 'granted') return false;
    } catch {
      return false;
    }
  }
  startMotion();
  motion.needsPermission = false;
  return true;
}

// Android and desktop need no permission prompt: listen straight away on touch devices.
if (!motion.needsPermission && env.touch) startMotion();

export function localPoint(el, x = input.x, y = input.y) {
  const r = el.getBoundingClientRect();
  return { x: x - r.left, y: y - r.top };
}

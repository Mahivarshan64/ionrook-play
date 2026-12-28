// Web Audio synth. Nothing is loaded: every sound is generated.
// Silent until the first user gesture (browser autoplay rule).
// Pitch follows size: pass a letter's height in px, big = low.

const KEY = 'ionrook-play-muted';

let ctx = null;
let master = null;
let noiseBuf = null;
let muted = false;
let level = 0.8;
let voices = 0;
const MAX_VOICES = 14;
const lastPlayed = new Map();
const listeners = new Set();
const ksCache = new Map();

try {
  muted = localStorage.getItem(KEY) === '1';
} catch {
  /* storage blocked: default to sound on after first tap */
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 12;
  comp.ratio.value = 6;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : level;
  master.connect(comp).connect(ctx.destination);
  const len = ctx.sampleRate;
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return ctx;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

// size in px -> 0 (tiny) .. 1 (huge)
const norm = (px) => clamp((px - 12) / 260, 0, 1);

function gate(name, minGapMs) {
  const now = performance.now();
  if (now - (lastPlayed.get(name) || 0) < minGapMs) return false;
  if (voices >= MAX_VOICES) return false;
  lastPlayed.set(name, now);
  return true;
}

function ready() {
  return ctx && ctx.state === 'running' && !muted;
}

function voice(node, dur) {
  voices++;
  setTimeout(() => {
    voices--;
    try {
      node.disconnect();
    } catch {
      /* already gone */
    }
  }, (dur + 0.1) * 1000);
}

function env(gainNode, t, attack, peak, decay) {
  const g = gainNode.gain;
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(peak, t + attack);
  g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function noise(t, dur, { type = 'bandpass', freq = 1200, q = 1, gain = 0.3, attack = 0.002 } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.playbackRate.value = rand(0.8, 1.2);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, attack, gain, dur);
  src.connect(f).connect(g).connect(master);
  src.start(t, Math.random() * 0.5);
  src.stop(t + attack + dur + 0.05);
  voice(g, attack + dur);
  return f;
}

function tone(t, { type = 'sine', from, to = from, dur, gain = 0.4, attack = 0.003, glide = dur }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  if (to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + glide);
  const g = ctx.createGain();
  env(g, t, attack, gain, dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
  voice(g, attack + dur);
  return o;
}

// Karplus-Strong string, rendered once per pitch and cached.
function ksBuffer(freq, seconds = 1.6, damp = 0.996) {
  const k = Math.round(freq) + ':' + damp;
  if (ksCache.has(k)) return ksCache.get(k);
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(1, n, sr);
  const d = buf.getChannelData(0);
  const period = Math.max(2, Math.round(sr / freq));
  const ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < n; i++) {
    const next = (idx + 1) % period;
    const v = (ring[idx] + ring[next]) * 0.5 * damp;
    d[i] = ring[idx];
    ring[idx] = v;
    idx = next;
  }
  if (ksCache.size > 40) ksCache.clear();
  ksCache.set(k, buf);
  return buf;
}

export const sound = {
  get unlocked() {
    return !!ctx && ctx.state === 'running';
  },
  get muted() {
    return muted;
  },

  // Call inside a user gesture.
  unlock() {
    if (!ensure()) return;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  },

  setMuted(v) {
    muted = !!v;
    try {
      localStorage.setItem(KEY, muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (ctx) master.gain.setTargetAtTime(muted ? 0 : level, ctx.currentTime, 0.02);
    for (const fn of listeners) fn(muted);
  },

  // the worst volume slider sets this (0 to 1)
  level(v) {
    level = clamp(v, 0, 1);
    if (ctx && !muted) master.gain.setTargetAtTime(level, ctx.currentTime, 0.03);
  },

  // an air horn, politely limited
  horn() {
    if (!ready() || !gate('horn', 500)) return;
    const t = ctx.currentTime;
    for (const [at, dur] of [[0, 0.16], [0.2, 0.16], [0.4, 0.62]]) {
      for (const f of [466, 470, 587]) tone(t + at, { type: 'sawtooth', from: f * 0.97, to: f, dur, gain: 0.1, glide: 0.03 });
    }
  },

  // a fly, near
  fly(amt = 0.4, dur = 0.16) {
    if (!ready() || !gate('fly', 110)) return;
    const f = 176 + Math.random() * 46;
    tone(ctx.currentTime, { type: 'sawtooth', from: f, to: f * (0.92 + Math.random() * 0.16), dur, gain: 0.035 * amt });
  },

  onMute(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  // heavy landing; px = letter height, force 0..1
  thud(px = 120, force = 0.6) {
    if (!ready() || !gate('thud', 28)) return;
    const s = norm(px);
    const t = ctx.currentTime;
    const f0 = 190 - s * 135;
    const gain = clamp(force, 0.15, 1) * 0.55;
    tone(t, { from: f0 * 1.6, to: f0 * 0.55, dur: 0.16 + s * 0.22, gain, glide: 0.12 });
    noise(t, 0.05, { type: 'lowpass', freq: 900 - s * 500, gain: gain * 0.6 });
  },

  // small, high contact
  tick(px = 30) {
    if (!ready() || !gate('tick', 22)) return;
    const s = norm(px);
    const t = ctx.currentTime;
    tone(t, { type: 'triangle', from: 2400 - s * 1700, to: 1400 - s * 900, dur: 0.05, gain: 0.16 });
  },

  click() {
    if (!ready() || !gate('click', 30)) return;
    const t = ctx.currentTime;
    tone(t, { type: 'square', from: 1800, to: 900, dur: 0.03, gain: 0.08 });
    noise(t, 0.02, { type: 'highpass', freq: 3000, gain: 0.08 });
  },

  // balloon pop; px = letter size
  pop(px = 120) {
    if (!ready() || !gate('pop', 40)) return;
    const s = norm(px);
    const t = ctx.currentTime;
    noise(t, 0.09 + s * 0.08, { type: 'bandpass', freq: 2200 - s * 1200, q: 0.7, gain: 0.7 });
    tone(t, { from: 500 - s * 250, to: 90, dur: 0.12, gain: 0.35, glide: 0.08 });
  },

  // stretched rubber squeak while pulling; amt 0..1
  squeak(amt = 0.5) {
    if (!ready() || !gate('squeak', 90)) return;
    const t = ctx.currentTime;
    tone(t, { type: 'triangle', from: 300 + amt * 500, to: 340 + amt * 620, dur: 0.08, gain: 0.07 });
  },

  // a squeezed rubber duck: up and back down, a bit wheezy
  duck(amt = 0.7) {
    if (!ready() || !gate('duck', 120)) return;
    const t = ctx.currentTime;
    tone(t, { type: 'sawtooth', from: 820, to: 1250 + amt * 300, dur: 0.11, gain: 0.07, glide: 0.08 });
    tone(t + 0.1, { type: 'sawtooth', from: 1250 + amt * 300, to: 700, dur: 0.16, gain: 0.06, glide: 0.12 });
    noise(t, 0.2, { type: 'bandpass', freq: 1600, q: 1.2, gain: 0.04 });
  },

  // wet paint landing
  splat(amt = 0.6) {
    if (!ready() || !gate('splat', 50)) return;
    const t = ctx.currentTime;
    noise(t, 0.14, { type: 'lowpass', freq: 700 + amt * 500, gain: 0.35 * amt, attack: 0.002 });
    tone(t, { from: 180, to: 70, dur: 0.1, gain: 0.12, glide: 0.08 });
  },

  // a bite of cookie: three dry cracks
  crunch() {
    if (!ready() || !gate('crunch', 150)) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) noise(t + i * 0.045, 0.04, { type: 'bandpass', freq: 1700 + i * 500, q: 1.5, gain: 0.4 - i * 0.08, attack: 0.001 });
  },

  // rubber snap-back with a wobble
  boing(px = 120, amt = 0.6) {
    if (!ready() || !gate('boing', 60)) return;
    const s = norm(px);
    const t = ctx.currentTime;
    const base = 260 - s * 150;
    const o = tone(t, { from: base * 2.2, to: base, dur: 0.45, gain: 0.3 * clamp(amt, 0.3, 1), glide: 0.08 });
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    lfo.frequency.value = 14;
    lg.gain.value = base * 0.18;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + 0.5);
  },

  // swollen letter getting bigger; step 0..1
  inflate(step = 0.5) {
    if (!ready() || !gate('inflate', 40)) return;
    const t = ctx.currentTime;
    tone(t, { type: 'sine', from: 220 + step * 520, to: 260 + step * 640, dur: 0.09, gain: 0.18 });
  },

  // plucked ruled line. freq in Hz, force 0..1
  pluck(freq = 220, force = 0.7) {
    if (!ready() || !gate('pluck', 50)) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = ksBuffer(freq, 1.8, 0.997);
    const g = ctx.createGain();
    g.gain.setValueAtTime(clamp(force, 0.2, 1) * 0.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1800 + force * 4000;
    src.connect(f).connect(g).connect(master);
    // twang: pitch dips then settles, like a ruler on a desk
    src.playbackRate.setValueAtTime(1.06, t);
    src.playbackRate.exponentialRampToValueAtTime(1, t + 0.18);
    src.start(t);
    src.stop(t + 1.85);
    voice(g, 1.85);
  },

  whoosh(dur = 0.5, up = true) {
    if (!ready() || !gate('whoosh', 120)) return;
    const t = ctx.currentTime;
    const f = noise(t, dur, { type: 'bandpass', freq: up ? 300 : 2400, q: 1.4, gain: 0.35, attack: dur * 0.6 });
    f.frequency.exponentialRampToValueAtTime(up ? 2400 : 260, t + dur);
  },

  // low rumble for the black hole; returns stop()
  hum() {
    if (!ready()) return () => {};
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(48, t);
    o.frequency.linearRampToValueAtTime(70, t + 2);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 220;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.4);
    o.connect(f).connect(g).connect(master);
    o.start(t);
    return () => {
      const n = ctx.currentTime;
      g.gain.cancelScheduledValues(n);
      g.gain.setTargetAtTime(0.0001, n, 0.06);
      o.stop(n + 0.4);
    };
  },

  // melting: a slow downward wah
  melt() {
    if (!ready() || !gate('melt', 400)) return;
    const t = ctx.currentTime;
    tone(t, { type: 'triangle', from: 420, to: 70, dur: 1.2, gain: 0.2, glide: 1.1 });
  },

  // windscreen crack: three dry snaps
  crack() {
    if (!ready() || !gate('crack', 200)) return;
    const t = ctx.currentTime;
    [0, 0.045, 0.11].forEach((d, i) => {
      noise(t + d, 0.04, { type: 'highpass', freq: 2500 + i * 900, gain: 0.55 - i * 0.12 });
      tone(t + d, { type: 'square', from: 3200 - i * 600, to: 900, dur: 0.03, gain: 0.08 });
    });
  },

  // Synthesised glass break (no sample shipped): a noise burst plus a shower
  // of short, inharmonic high pings scattered over ~1.2s.
  // a find: two soft notes a fifth apart
  chime() {
    if (!ready() || !gate('chime', 200)) return;
    const t = ctx.currentTime;
    tone(t, { type: 'triangle', from: 784, dur: 0.22, gain: 0.14 });
    tone(t + 0.09, { type: 'triangle', from: 1175, dur: 0.34, gain: 0.12 });
  },

  // bubble wrap: a crisp snap, slightly different every time
  bubble() {
    if (!ready() || !gate('bubble', 18)) return;
    const t = ctx.currentTime;
    noise(t, 0.035, { type: 'bandpass', freq: rand(2600, 4200), q: 2.5, gain: 0.55, attack: 0.001 });
    tone(t, { type: 'sine', from: rand(900, 1300), to: 260, dur: 0.05, gain: 0.18, glide: 0.04 });
  },

  // dry grains pouring; amt 0..1
  sand(amt = 0.5) {
    if (!ready() || !gate('sand', 70)) return;
    noise(ctx.currentTime, 0.09, { type: 'highpass', freq: 4200, gain: 0.05 + amt * 0.12, attack: 0.01 });
  },

  // scissors through rope
  snip() {
    if (!ready() || !gate('snip', 40)) return;
    const t = ctx.currentTime;
    noise(t, 0.04, { type: 'highpass', freq: 3500, gain: 0.5, attack: 0.001 });
    tone(t, { type: 'square', from: 2600, to: 1400, dur: 0.025, gain: 0.06 });
  },

  // three rising notes: the page "loaded"
  cheer() {
    if (!ready() || !gate('cheer', 400)) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.08, { type: 'triangle', from: f, dur: 0.25, gain: 0.13 }));
  },

  // a tiny snore: low filtered noise swelling and falling
  snore() {
    if (!ready() || !gate('snore', 900)) return;
    noise(ctx.currentTime, 0.7, { type: 'lowpass', freq: 260, q: 4, gain: 0.08, attack: 0.35 });
  },

  glass() {
    if (!ctx || ctx.state !== 'running' || muted) return;
    const t = ctx.currentTime;
    noise(t, 0.35, { type: 'highpass', freq: 1800, gain: 0.9 });
    noise(t, 0.12, { type: 'lowpass', freq: 400, gain: 0.5 });
    voices = Math.max(0, voices - 6); // the shatter is allowed to be loud
    for (let i = 0; i < 26; i++) {
      const d = Math.pow(Math.random(), 1.8) * 1.2;
      const f = rand(2200, 7800);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const o2 = ctx.createOscillator();
      o2.frequency.value = f * rand(1.47, 1.53); // inharmonic partial
      const g = ctx.createGain();
      env(g, t + d, 0.001, rand(0.04, 0.14) * (1 - d * 0.5), rand(0.08, 0.3));
      o.connect(g);
      o2.connect(g);
      g.connect(master);
      o.start(t + d);
      o2.start(t + d);
      o.stop(t + d + 0.4);
      o2.stop(t + d + 0.4);
    }
  },
};

// First gesture anywhere unlocks audio. iOS only accepts touchend/click as a
// gesture, so listen to all of them until the context is actually running.
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'];
function firstGesture() {
  sound.unlock();
  if (ctx && ctx.state === 'running') {
    GESTURES.forEach((g) => window.removeEventListener(g, firstGesture, true));
  } else if (ctx) {
    ctx.onstatechange = () => {
      if (ctx.state === 'running') GESTURES.forEach((g) => window.removeEventListener(g, firstGesture, true));
    };
  }
}
GESTURES.forEach((g) => window.addEventListener(g, firstGesture, { capture: true, passive: true }));

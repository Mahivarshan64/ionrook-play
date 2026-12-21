// Unlocks (v3): finding things opens things.
//   10 finds  chaos mode: a toggle; gravity wanders, props bounce
//   25 finds  the golden rook, with a sparkle trail
//   40 finds  the room we don't talk about (a link on the ending)
//   all       the ending's copper button pulses, and letters rain on it
// Progress is the finds themselves; which unlocks have been announced, and
// whether chaos mode is on, live in localStorage (try/catch). The counter
// shows one tick per unlock.

import { env } from './env.js';
import { finds, onFind, TOTAL } from './finds.js';
import { ui } from './ui.js';
import { sound } from './sound.js';
import { onActiveChange, onResetAll } from './chapters.js';
import { modes } from './chaosmode.js';
import { addFx, theme } from '../fx/canvas.js';

const KEY = 'ionrook-play-unlocks';
export const LEVELS = [
  { id: 'chaos', at: 10, title: 'chaos mode unlocked.', note: 'you did this.' },
  { id: 'gold', at: 25, title: 'the rook respects you now.', note: '' },
  { id: 'room', at: 40, title: 'there’s a room we don’t talk about.', note: 'it’s on the last page.' },
  { id: 'all', at: TOTAL, title: 'you touched everything.', note: 'we should talk.' },
];

function load() {
  try {
    if (new URLSearchParams(location.search).get('fresh') === '1') localStorage.removeItem(KEY);
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}
const state = { told: [], chaosOn: false, ...load() };
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage blocked: lasts for this visit */
  }
}

export const unlocked = (id) => finds.count >= LEVELS.find((l) => l.id === id).at;

export function initUnlocks() {
  const root = document.documentElement;
  const ticks = [...document.querySelectorAll('.ui-ticks i')];
  const ticksLabel = document.querySelector('.ui-ticks-label');
  const chaosBtn = document.querySelector('.ui-chaos');
  const roomLink = document.querySelector('.end-room');
  let confettiDone = false;

  function setChaos(on) {
    modes.chaos = on && unlocked('chaos');
    state.chaosOn = modes.chaos;
    root.classList.toggle('is-chaos', modes.chaos);
    if (chaosBtn) {
      chaosBtn.setAttribute('aria-pressed', String(modes.chaos));
      chaosBtn.setAttribute('aria-label', modes.chaos ? 'Chaos mode is on. Turn it off' : 'Chaos mode is off. Turn it on');
    }
    save();
  }

  function paint(announce) {
    const n = LEVELS.filter((l) => unlocked(l.id)).length;
    ticks.forEach((t, i) => t.classList.toggle('is-on', i < n));
    if (ticksLabel) ticksLabel.textContent = `, ${n} of ${LEVELS.length} unlocks`;
    if (chaosBtn) chaosBtn.hidden = !unlocked('chaos');
    root.classList.toggle('has-chaos', unlocked('chaos'));
    modes.gold = unlocked('gold');
    root.classList.toggle('is-gold', modes.gold);
    if (roomLink) roomLink.hidden = !unlocked('room');
    root.classList.toggle('is-all-found', unlocked('all'));
    for (const l of LEVELS) {
      if (!unlocked(l.id) || state.told.includes(l.id)) continue;
      state.told.push(l.id);
      save();
      // the last one speaks on the ending, not in a toast
      if (announce && l.id !== 'all') {
        ui.announce(l.title, l.note, 4200);
        sound.chime();
      }
    }
  }

  chaosBtn?.addEventListener('click', () => {
    setChaos(!modes.chaos);
    sound.boing(modes.chaos ? 70 : 140, 0.5);
  });
  roomLink?.addEventListener('click', (e) => {
    e.preventDefault();
    openRoom(roomLink);
  });

  // the last page, with everything found: letters rain, once a visit
  onActiveChange((id) => {
    if (id !== 'end' || confettiDone || !unlocked('all') || env.reduced) return;
    confettiDone = true;
    setTimeout(confetti, 500);
  });
  onResetAll(() => (confettiDone = false));

  onFind(() => paint(true));
  // unlocks already earned on an earlier visit are not announced again
  paint(false);
  setChaos(state.chaosOn);

  // reel tool: ?ch=room opens the room straight away
  if (env.startChapter === 'room') setTimeout(() => openRoom(null), 600);
}

// ---------- the room ----------
let room = null;
function openRoom(from) {
  (room ||= import('../fx/room.js').then((m) => m.createRoom())).then((r) => r.open(from));
}

// ---------- confetti made of tiny letters ----------
const LETTERS = 'IONROOKWEBUILDSYSTEMSTHATSELL';
function confetti() {
  const n = env.compact ? 70 : 150;
  const parts = [];
  for (let i = 0; i < n; i++) {
    parts.push({
      ch: LETTERS[(Math.random() * LETTERS.length) | 0],
      x: Math.random() * innerWidth,
      y: -20 - Math.random() * innerHeight * 0.9,
      vx: (Math.random() - 0.5) * 60,
      vy: 80 + Math.random() * 120,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 6,
      s: 12 + Math.random() * 12,
      sway: Math.random() * Math.PI * 2,
      accent: i % 3 === 0,
    });
  }
  theme.refresh();
  let t = 0;
  addFx({
    update(dt) {
      t += dt;
      let alive = false;
      for (const p of parts) {
        p.vy = Math.min(p.vy + 140 * dt, 260);
        p.x += (p.vx + Math.sin(t * 2 + p.sway) * 40) * dt;
        p.y += p.vy * dt;
        p.r += p.vr * dt;
        if (p.y < innerHeight + 30) alive = true;
      }
      return alive;
    },
    draw(ctx) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of parts) {
        if (p.y < -30 || p.y > innerHeight + 30) continue;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.accent ? theme.accent : theme.fg;
        ctx.font = `800 ${p.s.toFixed(0)}px ${theme.font}`;
        ctx.fillText(p.ch, 0, 0);
        ctx.restore();
      }
    },
  });
}

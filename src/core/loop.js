// One requestAnimationFrame for the whole site. Subscribers get (dt seconds, now ms).
// The loop sleeps when nothing is subscribed and asks to keep running.

const subs = new Set();
let raf = 0;
let last = 0;
// ms of script work in the last frame, for frame-budget checks
export const loopStats = { work: 0 };

function frame(now) {
  raf = 0;
  const dt = Math.min((now - (last || now)) / 1000, 1 / 20);
  last = now;
  let busy = false;
  const t0 = performance.now();
  for (const fn of subs) {
    if (fn(dt, now) !== false) busy = true;
  }
  loopStats.work = performance.now() - t0;
  // a subscriber may already have called wake() during this frame; queue at
  // most one callback, or the chain doubles every frame
  if (busy) {
    if (!raf) raf = requestAnimationFrame(frame);
  } else if (!raf) last = 0;
}

export function wake() {
  if (!raf) raf = requestAnimationFrame(frame);
}

// fn returns false when it has nothing left to animate this frame.
export function addTick(fn) {
  subs.add(fn);
  wake();
  return () => subs.delete(fn);
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    last = 0;
    wake();
  }
});

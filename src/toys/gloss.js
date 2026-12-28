// Light for the canvas toys. A flat silhouette becomes a soft, lit object:
// a gradient body, a shadow that hugs the inside of the edge away from the
// lamp, a bright rim on the lamp's side, and a window-shaped highlight.
// The lamp is always top left, like the photographed props and the 3D scenes.

const hex = (c) => {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(c.trim());
  if (m) return [1, 2, 3].map((i) => parseInt(m[i], 16));
  const n = c.match(/[\d.]+/g);
  return n ? n.slice(0, 3).map(Number) : [128, 128, 128];
};
export const mix = (a, b, t) => {
  const p = hex(a);
  const q = hex(b);
  return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`;
};
export const alpha = (c, a) => `rgba(${hex(c).join(',')},${a})`;

// shadow cast from outside the shape onto its inside
function inner(cv, path, color, dx, dy, blur) {
  const { ctx, dpr } = cv;
  ctx.save();
  ctx.clip(path);
  const frame = new Path2D();
  frame.rect(-2000, -2000, cv.w + 4000, cv.h + 4000);
  frame.addPath(path);
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * dpr;
  ctx.shadowOffsetX = dx * dpr;
  ctx.shadowOffsetY = dy * dpr;
  ctx.fillStyle = '#000';
  ctx.fill(frame, 'evenodd');
  ctx.restore();
}

// box: { x, y, w, h } around the path. gloss 0 (matte clay) to 1 (wet rubber)
export function lit(cv, path, color, box, { gloss = 1, depth = 1, deep = null } = {}) {
  const { ctx } = cv;
  const m = Math.min(box.w, box.h);
  const dark = deep || mix(color, '#2a0d00', 0.42);
  const g = ctx.createRadialGradient(box.x + box.w * 0.34, box.y + box.h * 0.24, m * 0.04, box.x + box.w * 0.46, box.y + box.h * 0.46, Math.max(box.w, box.h) * 0.74);
  g.addColorStop(0, mix(color, '#ffffff', 0.34));
  g.addColorStop(0.42, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.fill(path);
  inner(cv, path, alpha(dark, 0.95), -m * 0.05 * depth, -m * 0.07 * depth, m * 0.16 * depth);
  inner(cv, path, 'rgba(255,255,255,0.6)', m * 0.018, m * 0.022, m * 0.045);
  if (!gloss) return;
  ctx.save();
  ctx.clip(path);
  // light coming back up from the floor
  const b = ctx.createRadialGradient(box.x + box.w * 0.62, box.y + box.h * 0.98, 0, box.x + box.w * 0.62, box.y + box.h * 0.98, box.w * 0.42);
  b.addColorStop(0, alpha(mix(color, '#ffffff', 0.5), 0.5 * gloss));
  b.addColorStop(1, alpha(color, 0));
  ctx.fillStyle = b;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  shine(ctx, box.x + box.w * 0.3, box.y + box.h * 0.2, box.w * 0.17, box.h * 0.085, -0.5, 0.92 * gloss);
  shine(ctx, box.x + box.w * 0.17, box.y + box.h * 0.38, box.w * 0.035, box.h * 0.05, -0.3, 0.7 * gloss);
  ctx.restore();
}

export function shine(ctx, x, y, rx, ry, rot, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0.35, 0, 0, 1);
  g.addColorStop(0, `rgba(255,255,255,${a})`);
  g.addColorStop(0.7, `rgba(255,255,255,${a * 0.75})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// a soft shadow on the floor
export function floorShadow(ctx, x, y, rx, ry, a = 0.6) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// a china plate seen from just above
export function dish(ctx, x, y, w, color = '#ede8df') {
  floorShadow(ctx, x, y + w * 0.07, w * 0.56, w * 0.06, 0.8);
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, mix(color, '#ffffff', 0.5));
  g.addColorStop(0.6, color);
  g.addColorStop(1, mix(color, '#4a4036', 0.45));
  ctx.fillStyle = mix(color, '#4a4036', 0.5);
  ctx.beginPath();
  ctx.ellipse(x, y + w * 0.028, w * 0.47, w * 0.066, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, w * 0.072, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mix(color, '#4a4036', 0.16);
  ctx.beginPath();
  ctx.ellipse(x, y + w * 0.003, w * 0.37, w * 0.048, 0, 0, Math.PI * 2);
  ctx.fill();
}

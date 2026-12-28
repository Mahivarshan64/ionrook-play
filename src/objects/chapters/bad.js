// BAD WEBSITE: a real cookie, a stack of popup windows, a loading wheel, on
// shelves under the headline. Tap a cookie twice to eat it. Accept the
// cookie banner and it drops real cookies. The rook stands on the cookie
// banner; every few seconds the banner rises to swallow it, and it hops clear.

import Matter from 'matter-js';
import { env } from '../../core/env.js';
import { find } from '../../core/finds.js';
import { sound } from '../../core/sound.js';
import { wake } from '../../core/loop.js';
import { burst } from '../../fx/particles.js';
import { chapterKit, shelves } from '../kit.js';
import { squish } from '../stage.js';
import { swapImage } from '../assets.js';
import { boxIn } from '../util.js';

const { Body } = Matter;
const CRUMB = '#b07a3c'; // biscuit, a neutral material colour, not a new accent
const MAX_COOKIES = 5;

export default function setup(ctx) {
  const { section } = ctx;
  const head = section.querySelector('.toys-head');
  const toy = section.querySelector('.toy-cookie');
  const banner = toy.querySelector('.cookie');
  const ledge = () => {
    const b = boxIn(head, section);
    return b.y + b.h;
  };
  const spotsFor = (s, names) =>
    names.map((n, i) => ({ x: s.width * (env.compact ? [0.2, 0.8][i] ?? 0.5 : [0.58, 0.72, 0.85][i] ?? 0.5), on: ledge() }));
  const bannerUp = () => !banner.classList.contains('is-gone');
  const bannerBox = () => boxIn(banner, section);
  const toyFloor = () => {
    const t = boxIn(toy, section);
    return t.y + t.h - 6;
  };

  // shelves for the props, the cookie toy's floor, and the banner's top while it's up
  function proxyList(st, names) {
    const list = [...shelves(st, spotsFor(st, names), ledge())];
    const t = boxIn(toy, section);
    list.push({ x: t.cx, y: toyFloor() + 10, w: t.w, h: 20, ref: 'toy-floor' });
    if (bannerUp()) {
      const b = bannerBox();
      list.push({ x: b.cx, y: b.y + 10, w: b.w, h: 20, ref: 'banner' });
    }
    return list;
  }

  const kit = chapterKit(ctx, {
    stage: { gravity: 2.2, floor: () => section.clientHeight - 4 },
    proxies: proxyList,
    spots: spotsFor,
    placed(k) {
      for (const p of k.props) wire(p);
    },
  });
  const { stage } = kit;

  // ---------- cookies ----------
  function bite(p) {
    const c = kit.toView(p.body.position.x, p.body.position.y);
    sound.crunch();
    burst(c.x, c.y, { color: CRUMB, count: 12, speed: 280, size: 5, shape: 'square', life: 0.6 });
    if (!p.data.bitten) {
      p.data.bitten = true;
      swapImage(p.el, 'cookie-bitten');
      squish(p, 0.25);
      return;
    }
    // second bite: gone
    find('bite');
    burst(c.x, c.y, { color: CRUMB, count: 22, speed: 380, size: 6, shape: 'square', life: 0.8 });
    stage.remove(p);
    kit.props = kit.props.filter((x) => x !== p);
    if (p.data.extra) return;
    // the shelf cookie comes back
    setTimeout(() => {
      const q = stage.add('cookie', p.home.x, -stage.unit, { home: p.home });
      wire(q);
      kit.props.push(q);
      wake();
    }, env.reduced ? 400 : 2600);
  }

  function wire(p) {
    if (p.name === 'cookie') p.on.tap = bite;
    if (p.name === 'popup-stack') {
      p.on.tap = (q) => {
        squish(q, -0.3);
        Body.setVelocity(q.body, { x: (Math.random() - 0.5) * 3, y: -7 });
        sound.click();
      };
    }
    if (p.name === 'loading-wheel') {
      p.on.tap = (q) => {
        Body.setAngularVelocity(q.body, 0.55);
        sound.tick(20);
      };
    }
  }

  // accepting the banner rains real cookies out of it
  section.addEventListener('cookies', () => {
    const b = bannerBox();
    const n = Math.min(env.compact ? 2 : 3, MAX_COOKIES - kit.byName('cookie').length);
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const q = stage.add('cookie', b.x + b.w * (0.25 + 0.25 * i), b.y, { home: { x: b.x + b.w * (0.25 + 0.25 * i), y: toyFloor() - stage.unit * 0.3, a: 0 } });
        q.data.extra = true;
        q.homing = false;
        Body.setVelocity(q.body, { x: (Math.random() - 0.5) * 4, y: -8 });
        Body.setAngularVelocity(q.body, (Math.random() - 0.5) * 0.3);
        wire(q);
        kit.props.push(q);
        wake();
      }, i * 140);
    }
    // the banner leaves: the rook loses its footing
    setTimeout(() => stage.setProxies(kit.proxiesNow()), env.reduced ? 320 : 950);
  });
  kit.proxiesNow = () => proxyList(stage, kit.names);

  // ---------- the banner tries to cover the rook ----------
  let coverTimer = 0;
  function cover() {
    const r = kit.rook;
    clearTimeout(coverTimer);
    coverTimer = setTimeout(cover, 6000);
    if (!r || !stage.active || env.reduced || !bannerUp() || stage.grabbing === r || r.returning) return;
    const b = bannerBox();
    const onTop = Math.abs(r.body.position.y + (r.h - r.cy) - b.y) < 24;
    if (!onTop) {
      // banner back after the cookies? stand on it again
      if (bannerUp()) stage.setProxies(kit.proxiesNow());
      return;
    }
    const lift = r.h * 0.9;
    banner.style.translate = `0 ${-lift.toFixed(0)}px`;
    setTimeout(() => {
      // just in time
      Body.setVelocity(r.body, { x: (Math.random() < 0.5 ? -1 : 1) * 2.5, y: -15 });
      Body.setAngularVelocity(r.body, (Math.random() - 0.5) * 0.15);
      squish(r, -0.3);
      sound.boing(80, 0.5);
      wake();
    }, 300);
    setTimeout(() => (banner.style.translate = ''), 1100);
  }
  coverTimer = setTimeout(cover, 6000);

  kit.rookIn = (rook) => (kit.rook = rook);
  kit.rookOut = () => (kit.rook = null);
  kit.rookSpot = () => {
    if (!bannerUp()) return { x: boxIn(toy, section).cx, on: toyFloor() };
    const b = bannerBox();
    return { x: b.x + b.w * 0.82, on: b.y };
  };
  return kit;
}

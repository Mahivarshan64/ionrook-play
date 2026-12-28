// Finds: every interaction on the site is something to discover.
// find(id) records it once (localStorage, try/catch), bumps "found N of 40"
// and slides in a toast with its name. 1 to 40 are the letters and toys,
// 41 to 53 the rook and the props. hintFor(chapter) hands the rotating
// hint line one interaction the visitor hasn't found yet.

import { env } from './env.js';

const KEY = 'ionrook-play-finds';

// n matches the interaction numbers in CLAUDE.md.
// hint: [mouse, touch]; a single string serves both.
export const FINDS = [
  { id: 'touch', n: 1, ch: 'arrival', name: 'you touched it. obviously.', hint: 'touch a letter. go on.' },
  { id: 'drop', n: 2, ch: 'gravity', name: 'it fell. you were standing right there.', hint: ['get close to a letter. closer.', 'put a finger near a letter. closer.'] },
  { id: 'shove', n: 3, ch: 'gravity', name: 'pushing them while they’re down.', hint: ['push the pile around. it’s already down.', 'drag through the pile. it’s already down.'] },
  { id: 'squash', n: 4, ch: 'gravity', name: 'it hit the floor. the floor won.', hint: 'throw one at the floor. hard.' },
  { id: 'flick', n: 10, ch: 'gravity', name: 'throwing letters now. great.', hint: 'grab one. throw it. we’ll wait.' },
  { id: 'domino', n: 14, ch: 'gravity', name: 'knocked over every i. one push.', hint: 'knock over the row of i’s. it’s asking for it.' },
  { id: 'stretch', n: 7, ch: 'rubber', name: 'stretched it. it remembers.', hint: 'drag a letter. further.' },
  { id: 'pop', n: 8, ch: 'rubber', name: 'you popped it. happy?', hint: ['click one letter. keep clicking.', 'tap one letter. keep tapping.'] },
  { id: 'jelly', n: 11, ch: 'rubber', name: 'it wobbles. you checked. twice.', hint: ['run the cursor over the letters. they wobble.', 'tap a few letters. they wobble.'] },
  { id: 'pluck', n: 13, ch: 'rubber', name: 'played the line. nobody clapped.', hint: 'pluck the line. a few times.' },
  { id: 'cling', n: 5, ch: 'magnet', name: 'it followed you. it’s attached now.', hint: ['hover near the word. let it follow you.', 'rest a finger near the word. let it follow.'] },
  { id: 'repel', n: 6, ch: 'magnet', name: 'pushed it away. it took it well.', hint: ['hold shift. it needs space.', 'two fingers. it needs space.'] },
  { id: 'lens', n: 9, ch: 'magnet', name: 'looked closer. it looked back.', hint: ['sweep across the whole word. slowly.', 'slide a finger across the whole word. slowly.'] },
  { id: 'hole', n: 17, ch: 'magnet', name: 'made a black hole. they came back.', hint: ['hold the mouse down. stay still.', 'hold one finger still.'] },
  { id: 'explode', n: 15, ch: 'chaos', name: 'blew it up. it’s coming back slowly.', hint: ['double click. it can take it.', 'double tap. it can take it.'] },
  { id: 'melt', n: 16, ch: 'chaos', name: 'you melted it. on purpose.', hint: 'hold it. long enough and it melts.' },
  { id: 'shake', n: 20, ch: 'chaos', name: 'shaking it won’t fix it.', hint: ['shake the mouse. like you mean it.', 'shake your phone. like you mean it.'] },
  { id: 'type', n: 21, ch: 'chaos', name: 'you added letters. bold.', hint: ['type something. anything.', 'press type. type anything.'] },
  { id: 'warp', n: 22, ch: 'cross', name: 'scrolled so fast the words bent.', hint: 'scroll fast. really fast.' },
  { id: 'swing', n: 12, ch: 'world', name: 'over the top. it’s dizzy now.', hint: 'swing a letter right over the top.' },
  { id: 'moon', n: 18, ch: 'world', name: 'upside down, on purpose.', hint: 'press the moon. see what happens.' },
  { id: 'tilt', n: 19, ch: 'world', name: 'tilted the whole world. it noticed.', hint: ['move the mouse to one side.', 'tilt your phone.'] },
  { id: 'spin', n: 27, ch: 'world', name: 'you spun the world.', hint: 'drag the empty bits. the whole thing turns.' },
  { id: 'press', n: 28, ch: 'press', name: 'you pressed it. we said don’t.', hint: 'there’s a button at the end. don’t.' },
  { id: 'wipe', n: 23, ch: 'cross', name: 'new chapter. same mess.', hint: 'keep scrolling. there’s more.' },
  { id: 'ink', n: 24, ch: 'cross', name: 'ink blot. we see a rook.', hint: ['click the empty space. it won’t stay empty.', 'tap the empty space. it won’t stay empty.'] },
  { id: 'scramble', n: 25, ch: 'cross', name: 'scrambled the small print.', hint: ['hover the small words.', 'tap the small words.'] },
  { id: 'trail', n: 26, ch: 'cross', name: 'you leave a trail.', hint: ['move fast.', 'drag a finger across the page.'] },
  { id: 'bubble', n: 29, ch: 'satisfying', name: 'popped a whole row. no regrets.', hint: ['drag across the bubbles.', 'run a finger along a row.'] },
  { id: 'sand', n: 30, ch: 'satisfying', name: 'the word is sand now. thanks.', hint: ['drag through the sand.', 'drag a finger through the sand.'] },
  { id: 'slime', n: 31, ch: 'satisfying', name: 'don’t eat the slime.', hint: 'pull the slime. let go.' },
  { id: 'rope', n: 32, ch: 'satisfying', name: 'cut all three ropes. it fell.', hint: 'swipe through all three ropes.' },
  { id: 'cookie', n: 33, ch: 'bad', name: 'caught the accept button. finally.', hint: 'accept the cookies. if you can.' },
  { id: 'whack', n: 34, ch: 'bad', name: 'closed the popups. more are coming.', hint: 'smack the popups. they deserve it.' },
  { id: 'loader', n: 35, ch: 'bad', name: 'it finally loaded.', hint: 'spin the loader. faster.' },
  { id: 'close', n: 36, ch: 'bad', name: 'hit the x. it didn’t survive.', hint: 'close the popup. the x shrinks.' },
  { id: 'form', n: 37, ch: 'bad', name: 'form survivor. it’s been submitted.', hint: ['fill in the form. hit enter fast.', 'fill in the form. hit next fast.'] },
  { id: 'cheat', n: 38, ch: 'secret', name: 'you know the code. of course you do.', hint: ['there’s a famous code. up, up.', 'tap the ionrook name seven times.'] },
  { id: 'sleep', n: 39, ch: 'secret', name: 'you left. they slept.', hint: 'leave it alone for a while.' },
  { id: 'quake', n: 40, ch: 'secret', name: 'earthquake. you did that.', hint: ['shake the mouse. three times, quickly.', 'shake your phone hard. three times.'] },
  // object layer (2026-12-19): the rook and the props
  { id: 'rook', n: 41, ch: 'cross', name: 'the rook did nothing wrong.', hint: 'grab the rook. throw it.' },
  { id: 'strike', n: 42, ch: 'gravity', name: 'strike. on the word.', hint: 'throw the bowling ball at the word.' },
  { id: 'duck', n: 43, ch: 'rubber', name: 'it squeaks. that’s the feature.', hint: ['click the duck.', 'tap the duck.'] },
  { id: 'balloon', n: 44, ch: 'rubber', name: 'popped the balloon. classic.', hint: ['click the balloon until it pops.', 'tap the balloon until it pops.'] },
  { id: 'clips', n: 45, ch: 'magnet', name: 'office supplies, attracted.', hint: 'drag the magnet over the paperclips.' },
  { id: 'paint', n: 46, ch: 'chaos', name: 'abstract period.', hint: ['click the paint tube.', 'tap the paint tube.'] },
  { id: 'stamp', n: 47, ch: 'chaos', name: 'officially a mess.', hint: ['click the stamp.', 'tap the stamp.'] },
  { id: 'buried', n: 48, ch: 'chaos', name: 'buried the rook. it’ll be fine.', hint: ['type a lot. the rook is under there.', 'press type. type a lot.'] },
  { id: 'plane', n: 49, ch: 'world', name: 'air traffic control.', hint: 'scroll fast. catch the plane.' },
  { id: 'eye', n: 50, ch: 'satisfying', name: 'poked it in the eye. it saw that.', hint: ['poke the slime in the eye.', 'poke the slime in the eye.'] },
  { id: 'roll', n: 51, ch: 'satisfying', name: 'bubble wrap, to go.', hint: ['click the bubble wrap roll.', 'tap the bubble wrap roll.'] },
  { id: 'bite', n: 52, ch: 'bad', name: 'you ate the cookie. the real one.', hint: ['click a cookie. twice.', 'tap a cookie. twice.'] },
  { id: 'guilty', n: 53, ch: 'press', name: 'it was the rook. obviously.', hint: 'throw the rook at the button.' },
  // v3: the form that answers back
  { id: 'named', n: 54, ch: 'bad', name: 'the form knows your name now.', hint: 'tell the form your name.' },
  { id: 'mash', n: 55, ch: 'bad', name: 'keyboard smash. very human.', hint: 'answer the form with a keyboard smash.' },
  { id: 'gaveup', n: 56, ch: 'bad', name: 'the form gave up first.', hint: 'say no to the form. keep saying it.' },
  // v3: squishy toys (the GRAVITY, RUBBER and CHAOS ones live in trays below their chapter)
  { id: 'slinky', n: 57, ch: 'gravity', name: 'it walked. all the way down.', hint: 'below: tip the slinky off the top step.' },
  { id: 'slinkyflick', n: 58, ch: 'gravity', name: 'boing. technically.', hint: 'below: pull the slinky’s top and let go.' },
  { id: 'squeeze', n: 59, ch: 'rubber', name: 'squeezed. it felt that.', hint: 'below: squeeze the stress ball.' },
  { id: 'please', n: 60, ch: 'rubber', name: 'it said please. you kept going.', hint: 'below: squeeze the stress ball. a lot. fast.' },
  { id: 'launch', n: 61, ch: 'rubber', name: 'rook, airborne.', hint: 'below: pull the rook back in the slingshot.' },
  { id: 'bullseye', n: 62, ch: 'rubber', name: 'direct hit. the target had it coming.', hint: 'below: hit the target with the rook.' },
  { id: 'sculpt', n: 63, ch: 'chaos', name: 'sculptor. allegedly.', hint: 'below: push the play-dough around.' },
  { id: 'bake', n: 64, ch: 'chaos', name: 'baked it. it’s art now. it’s permanent.', hint: 'below: bake your play-dough.' },
  { id: 'popall', n: 65, ch: 'satisfying', name: 'every single one. you monster.', hint: 'pop every bubble on the pop-it.' },
  { id: 'flipit', n: 66, ch: 'satisfying', name: 'flipped it. here we go again.', hint: 'flip the pop-it over.' },
  { id: 'jiggle', n: 67, ch: 'satisfying', name: 'jiggled. it’s still going.', hint: 'poke the jelly.' },
  { id: 'slice', n: 68, ch: 'satisfying', name: 'sliced the jelly. it’ll heal.', hint: 'swipe fast through the jelly.' },
  { id: 'slimename', n: 69, ch: 'satisfying', name: 'named a slime. it answers to it.', hint: 'give the slime a name.' },
  { id: 'glitter', n: 70, ch: 'satisfying', name: 'glitter. there’s no going back.', hint: 'add glitter to the slime.' },
  { id: 'review', n: 71, ch: 'bad', name: 'five stars. forced, but five.', hint: 'rate us. honestly.' },
  // v4: your name in balloons, the board, and the lines in between
  { id: 'yourname', n: 73, ch: 'yours', name: 'your name. our problem now.', hint: 'type your name. go on.' },
  { id: 'namepop', n: 74, ch: 'yours', name: 'popped a letter. nobody needed it.', hint: ['click one letter four times. quickly.', 'tap one letter four times. quickly.'] },
  { id: 'nametug', n: 75, ch: 'yours', name: 'pulled it. it pulled back.', hint: 'drag a letter off its string.' },
  { id: 'namestring', n: 76, ch: 'yours', name: 'played the strings. badly.', hint: ['run the cursor across the strings.', 'run a finger across the strings.'] },
  { id: 'nameall', n: 77, ch: 'yours', name: 'popped the lot. feel better?', hint: 'pop more than one. you know you want to.' },
  { id: 'sendname', n: 78, ch: 'yours', name: 'sent it to someone. poor them.', hint: 'copy the link. it has the name in it.' },
  { id: 'bowl', n: 79, ch: 'board', name: 'that’s not how chess works.', hint: 'pull the rook back. let go.' },
  { id: 'mate', n: 80, ch: 'board', name: 'checkmate. technically.', hint: 'hit the king. he’s the gold one.' },
  { id: 'cleared', n: 81, ch: 'board', name: 'cleared the board. all ten.', hint: 'knock down all ten. in one go.' },
  { id: 'harp', n: 82, ch: 'cross', name: 'played the gaps. nice.', hint: 'there are strings between the chapters. pluck them.' },
  { id: 'needles', n: 83, ch: 'magnet', name: 'they’re all looking at you.', hint: 'scroll up a bit. move around the needles.' },
  // v4.1: the annoying ones
  { id: 'fly', n: 84, ch: 'cross', name: 'got the fly. it had a family.', hint: ['there’s a fly. get it.', 'there’s a fly. get it.'] },
  { id: 'peek', n: 85, ch: 'cross', name: 'nearly caught the rook looking.', hint: 'something keeps looking in from the side.' },
  { id: 'premium', n: 86, ch: 'bad', name: 'scroll premium member. congratulations.', hint: 'you’ll run out of scrolls. everyone does.' },
  { id: 'human', n: 87, ch: 'bad', name: 'human. there was some doubt.', hint: 'prove you’re not a robot. try.' },
  { id: 'horn', n: 88, ch: 'bad', name: 'the neighbours heard that.', hint: 'test the sound. once.' },
  { id: 'balance', n: 89, ch: 'bad', name: 'fifty percent. steady hands.', hint: 'keep the volume at 50 for three seconds.' },
  { id: 'share', n: 72, ch: 'end', name: 'shared the mess. it’s evidence now.', hint: 'save your mess as a picture. it’s on the last page.' },
];

export const TOTAL = FINDS.length;
const byId = new Map(FINDS.map((f) => [f.id, f]));

let found = new Set();
try {
  if (new URLSearchParams(location.search).get('fresh') === '1') localStorage.removeItem(KEY);
  const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
  if (Array.isArray(raw)) found = new Set(raw.filter((id) => byId.has(id)));
} catch {
  /* storage blocked: finds last for this visit only */
}

const listeners = new Set();
export function onFind(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify([...found]));
  } catch {
    /* ignore */
  }
}

export function find(id) {
  const f = byId.get(id);
  if (!f || found.has(id)) return false;
  found.add(id);
  save();
  for (const fn of listeners) fn(f, found.size);
  return true;
}

// what was found, in the order it was found (oldest first)
export const foundList = () => [...found].map((id) => byId.get(id));

export const finds = {
  get count() {
    return found.size;
  },
  has: (id) => found.has(id),
  get all() {
    return found.size === TOTAL;
  },
};

export function hintText(f) {
  const h = f.hint;
  return Array.isArray(h) ? h[env.touch ? 1 : 0] : h;
}

// Unfound finds for a chapter, falling back to the page-wide ones.
export function unfound(ch) {
  const own = FINDS.filter((f) => f.ch === ch && !found.has(f.id));
  if (own.length) return own;
  return FINDS.filter((f) => f.ch === 'cross' && !found.has(f.id));
}

// The ending reads the count.
export function verdict(n = found.size) {
  if (n >= TOTAL) return 'you touched everything. we should talk.';
  if (n >= TOTAL - 9) return 'nearly all of it. we noticed.';
  if (n >= 10) return 'not bad.';
  return 'you barely touched it.';
}

// The endless form's brain. Pure rules, no AI, no network: it classifies
// each answer, picks a reply, remembers what you said this visit (memory
// only, never stored or sent) and picks the next question from that.
//
// respond(text) -> { lines: [reply lines], question, step, total, done, finds: [ids] }

const VOWELS = /[aeiouy]/i;
const ROWS = ['qwer', 'wert', 'erty', 'rtyu', 'tyui', 'yuio', 'uiop', 'asdf', 'sdfg', 'dfgh', 'fghj', 'ghjk', 'hjkl', 'zxcv', 'xcvb', 'cvbn', 'vbnm', 'jkl;', 'asdfgh'];
// small, on purpose: catches the usual, never printed back
const RUDE = ['stupid', 'idiot', 'dumb', 'shut up', 'sucks', 'crap', 'loser', 'moron', 'hate you', 'hate this', 'wtf', 'stfu', 'damn', 'fuck', 'shit', 'bitch', 'bastard', 'arse', 'asshole', 'piss off'];
const GENERIC = [
  'noted. ignored. filed.',
  'interesting. not really.',
  'we’ll keep that on file. there is no file.',
  'bold answer. wrong, but bold.',
  'that’s going straight to legal.',
  'the form has read your answer. the form is unmoved.',
  'sure. why not.',
  'we’ve heard worse. today, even.',
  'that answer has been forwarded to nobody.',
  'great. moving on before you explain.',
  'the form will remember that. it won’t.',
  'thank you. we hated it.',
];

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
const norm = (s) => s.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();

export function classify(raw, { question = '', previous = [] } = {}) {
  const text = raw.trim();
  const low = text.toLowerCase();
  if (!text) return 'empty';
  const letters = low.replace(/[^a-z]/g, '');
  if (
    (letters.length >= 3 && /^[a-z;]+$/.test(low.replace(/\s/g, '')) && (!VOWELS.test(letters) || /[bcdfghjklmnpqrstvwxz]{4,}/.test(letters))) ||
    ROWS.some((r) => low.replace(/\s/g, '').includes(r))
  )
    return 'mash';
  if (RUDE.some((w) => low.includes(w))) return 'rude';
  if (/^\d+$/.test(text)) return 'digits';
  if (text.length >= 40) return 'long';
  if (text.includes('?') || /^(why|what|no)\b/.test(low)) return 'question';
  if (/^[\p{Extended_Pictographic}\p{Emoji_Component}\s\u200d\ufe0f]+$/u.test(text) && !/^[\d#*\s]+$/.test(text)) return 'emoji';
  if (previous.some((p) => norm(p) === norm(text))) return 'repeat';
  if (question && norm(text) === norm(question)) return 'copy';
  if (/^(yes|yeah|yep|yup|ok|okay|sure|fine|y)\.?$/.test(low)) return 'yes';
  if (/^[\p{L}][\p{L}'’-]{1,19}$/u.test(text)) return 'name';
  return 'other';
}

export function createBrain() {
  const s = {
    name: '',
    answers: [], // { q, a, kind }
    mashes: 0,
    noes: 0,
    rude: 0,
    asked: 0,
    typing: false, // the typing test is on
    typingTries: 0,
    gaveUp: false,
    lastGeneric: -1,
    times: [],
    queue: [], // questions still to ask
    done: false,
    found: new Set(),
  };
  const TOTAL = 14; // hard stop

  // question pool: functions so they can use the name
  const Q = {
    name: () => 'your name',
    nameAgain: () => 'your name. we’ll wait.',
    confirm: () => `confirm ${s.name}.`,
    sure: () => `${s.name}, are you sure you’re ${s.name}?`,
    rate: () => `rate ${s.name} out of 10`,
    robotName: () => `is ${s.name} a robot`,
    robot: () => 'are you a robot',
    heard: () => 'how did you hear about this form',
    tabs: () => 'how many tabs do you have open',
    spinner: () => 'your favourite loading spinner',
    opinion: () => 'your honest opinion of this form',
    terms: () => 'type yes to agree to the terms you didn’t read',
    password: () => 'your password. kidding. do not.',
    still: () => 'why are you still here',
    louder: () => 'your name, but louder',
    typing: () => 'ok, typing test then. type “i am a human”',
  };
  let current = 'name';

  function plan() {
    // after the name: questions about the name if we have one, then the rest
    const named = s.name ? ['confirm', 'sure', 'rate', 'robotName'] : ['nameAgain', 'robot', 'louder'];
    s.queue = [...named, 'heard', 'tabs', 'password', 'spinner', 'opinion', 'still', 'terms'];
  }
  plan();

  const ask = () => Q[current]();
  const say = (...lines) => lines.filter(Boolean);
  function generic() {
    let i;
    do i = Math.floor(Math.random() * GENERIC.length);
    while (i === s.lastGeneric);
    s.lastGeneric = i;
    return GENERIC[i];
  }
  function finding(id) {
    if (s.found.has(id)) return [];
    s.found.add(id);
    return [id];
  }

  function nextQuestion() {
    s.asked++;
    if (s.asked >= TOTAL || !s.queue.length) {
      s.done = true;
      return null;
    }
    current = s.queue.shift();
    return ask();
  }

  function respond(raw) {
    if (s.done) return { lines: [], question: null, done: true, finds: [] };
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    s.times.push(now);
    const text = raw.trim();
    const prev = s.answers.map((a) => a.a).filter(Boolean);
    let finds = [];
    let lines;
    let stay = false; // ask the same question again

    // the typing test checks its own answer first
    if (s.typing) {
      s.answers.push({ q: ask(), a: text, kind: 'typing' });
      if (norm(text) === 'i am a human') {
        s.typing = false;
        lines = say('welcome, human. probably.');
      } else if (++s.typingTries < 2) {
        lines = say('close. no. again.');
        stay = true;
      } else {
        s.typing = false;
        lines = say('the form has concluded you are a cat on a keyboard.', 'moving on.');
      }
      const question = stay ? ask() : nextQuestion();
      return out(lines, question, finds);
    }

    const kind = classify(text, { question: ask(), previous: prev });
    s.answers.push({ q: ask(), a: text, kind });
    const isNo = /^(no|nope|nah|n)\b/.test(text.toLowerCase());
    if (isNo) s.noes++;

    if (s.noes >= 3 && !s.gaveUp) {
      s.gaveUp = true;
      finds = finding('gaveup');
      lines = say('fine. you win. the form is tired.');
      // skips ahead: straight to the last question
      s.queue = ['terms'];
      s.asked = Math.max(s.asked, TOTAL - 2);
      return out(lines, nextQuestion(), finds);
    }

    switch (kind) {
      case 'empty':
        lines = say('silence. bold. we respect it.', s.name ? `no we don’t. answer the question, ${s.name}.` : 'no we don’t. your name.');
        stay = !s.name && /name/.test(current);
        break;
      case 'mash':
        s.mashes++;
        finds = finding('mash');
        lines = say('bless you.', s.name ? 'now an actual answer.' : 'now your actual name.');
        if (s.mashes >= 2 && !s.typingTries) {
          s.typing = true;
          current = 'typing';
          return out(say('bless you. again.'), ask(), finds);
        }
        stay = !s.name && /name/.test(current);
        break;
      case 'rude':
        s.rude++;
        lines = s.rude === 1 ? say('the form has feelings.') : s.rude === 2 ? say('one more and it tells your mum.') : say('that’s it. we’re telling your mum.');
        break;
      case 'digits':
        lines = say(`nice to meet you, ${text}.`, `is ${text} your name or your age. don’t answer that.`);
        break;
      case 'long':
        lines = say(/name/.test(current) ? 'we said name, not autobiography.' : 'we asked a question, not for your autobiography.');
        break;
      case 'question':
        // a bare no is counted (three and the form gives up); real questions are refused
        lines = isNo && !text.includes('?')
          ? say(s.noes === 1 ? 'no is not an answer. it’s a mood.' : 'that’s two. the form is counting.')
          : say('this form doesn’t take questions. it asks them.');
        break;
      case 'emoji':
        lines = say('we don’t speak hieroglyphics.');
        break;
      case 'repeat':
        lines = say('déjà vu. same answer. suspicious.');
        break;
      case 'copy':
        lines = say('copying the question. top student.');
        break;
      case 'yes':
        lines = say('you agree too easily. that’s how they get you.');
        break;
      case 'name':
        if (!s.name && /name/.test(current)) {
          s.name = cap(text);
          finds = finding('named');
          lines = say(`ok ${s.name}.`);
          plan();
          s.queue = s.queue.filter((k) => k !== 'nameAgain');
        } else if (s.name && /name|louder/.test(current) && cap(text) !== s.name) {
          lines = say(`${cap(text)}? we had you down as ${s.name}.`, 'we’ll allow it.');
          s.name = cap(text);
        } else {
          lines = say(generic());
        }
        break;
      default:
        lines = say(generic());
    }
    const question = stay ? ask() : nextQuestion();
    return out(lines, question, finds);
  }

  function out(lines, question, finds) {
    if (s.done) finds = [...finds, ...finding('form')];
    return { lines, question, step: s.asked + 1, total: s.asked + 1 + s.queue.length, done: s.done, finds };
  }

  // the "submitted" card, read back with a straight face
  function recap() {
    const gaps = s.times.slice(1).map((t, i) => t - s.times[i]);
    const avg = gaps.length ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 0;
    const honest = s.mashes + s.rude + s.answers.filter((a) => a.kind === 'repeat' || a.kind === 'copy').length;
    return [
      `name: ${s.name || 'withheld. mysterious.'}`,
      `honesty: ${honest === 0 ? 'suspiciously high.' : honest < 3 ? 'questionable.' : 'none detected.'}`,
      `typing speed: ${avg && avg < 1400 ? 'alarming.' : avg < 4000 ? 'acceptable.' : 'geological.'}`,
      `manners: ${s.rude ? 'your mum has been informed.' : s.gaveUp ? 'you broke the form.' : 'adequate.'}`,
    ];
  }

  return {
    get question() {
      return ask();
    },
    get step() {
      return s.asked + 1;
    },
    get total() {
      return s.asked + 1 + s.queue.length;
    },
    get name() {
      return s.name;
    },
    get typing() {
      return s.typing;
    },
    respond,
    recap,
  };
}

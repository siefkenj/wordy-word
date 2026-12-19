// Builds the daily puzzle calendar: src/game/calendar.json, plus a readable copy for review at
// scripts/review/calendar.txt. Each day gets its own set of six letters (never repeated), the
// common six-letter word it spells, and five more hidden words. When the letters can spell three
// or more words from one reviewed theme list (scripts/review/themes/*.txt), the day takes that theme.
//
// Each day also has two other sets of hidden words for the vocab difficulty, using the same letters:
//   easy  the most common words the letters spell
//   hard  the regular words with one or two swapped for an obscure word of the same length
//         (SCOWL sizes 50-70 with a WordNet entry, less obscure ones more often). Obscure words
//         used are listed in scripts/review/obscure-used.txt for hand review; rejects go in
//         review/not-answers.txt like any other.
// Run after `npm run words` with: npm run calendar
import { createRequire } from 'node:module';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const lists = require('wordlist-english');

const START = '2026-12-01';
const END = '2031-12-31';
const HIDDEN = 6;
const MAX_THEMED = 4;
/** Lengths to aim for after the six-letter word, so the grid has a spread. */
const LENGTH_PLAN = [5, 4, 4, 3, 3];

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');
const answers = read('../src/game/words-answers.txt').split('\n').filter(Boolean);
const answerSet = new Set(answers);

// Commonness: the SCOWL size a word first appears in (10 = most common).
const tier = new Map();
for (const n of [35, 20, 10]) for (const w of lists[`english/${n}`]) tier.set(w, n);
const rank = (w) => tier.get(w) ?? 35;

// Base words (WordNet lists only dictionary forms), so "lotion" is preferred over "waxier" or "felled".
const wordnet = require('wordnet-db').path;
const baseWords = new Set(
  ['noun', 'verb', 'adj', 'adv'].flatMap((pos) =>
    readFileSync(`${wordnet}/index.${pos}`, 'utf8')
      .split('\n')
      .filter((l) => l && !l.startsWith('  '))
      .map((l) => l.split(' ')[0]),
  ),
);
const isBase = (w) => baseWords.has(w);

// Hand-reviewed words that never become hidden words.
const notAnswers = new Set(
  read('./review/not-answers.txt')
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean),
);

// Obscure words for hard vocab: rarer SCOWL sizes, only dictionary forms (so no "trines"), with
// a weight that makes the less obscure ones come up more often.
const OBSCURE_WEIGHT = { 50: 4, 55: 3, 60: 2, 70: 1 };
const obscureTier = new Map();
for (const n of [70, 60, 55, 50]) for (const w of lists[`english/${n}`]) obscureTier.set(w, n);
const obscure = [...obscureTier.keys()]
  .filter((w) => w.length >= 3 && w.length <= 6 && /^[a-z]+$/.test(w))
  .filter((w) => !tier.has(w) && isBase(w) && !notAnswers.has(w))
  .sort();
const obscureSet = new Set(obscure);

const themeDir = new URL('./review/themes/', import.meta.url);
const themes = Object.fromEntries(
  readdirSync(themeDir)
    .filter((f) => f.endsWith('.txt') && !f.includes('.suggested'))
    .map((f) => [f.replace('.txt', ''), new Set(read(`./review/themes/${f}`).split('\n').filter((w) => answerSet.has(w)))]),
);

// Seeded randomness so the calendar is reproducible.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261201);
const shuffle = (xs) => {
  const out = xs.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

const counts = (w) => [...w].reduce((m, c) => m.set(c, (m.get(c) ?? 0) + 1), new Map());
const canSpell = (w, pool) => {
  const used = new Map();
  for (const c of w) {
    const n = (used.get(c) ?? 0) + 1;
    if (n > (pool.get(c) ?? 0)) return false;
    used.set(c, n);
  }
  return true;
};
// A to Z by character code, the same on every machine (localeCompare follows the system language).
const alphabetical = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
// Shortest first, then A to Z: the order the game shows the words in (puzzle.ts sorts the same way).
const byLength = (a, b) => a.length - b.length || alphabetical(a, b);
// Most common first; among equals, base words before inflected forms.
const byCommonness = (a, b) => rank(a) - rank(b) || Number(isBase(b)) - Number(isBase(a)) || alphabetical(a, b);

// ---------- one puzzle per distinct letter set ----------
const sets = new Map();
for (const w of answers.filter((w) => w.length === 6)) {
  const key = [...w].sort().join('');
  if (!sets.has(key)) sets.set(key, []);
  sets.get(key).push(w);
}

const puzzles = [];
for (const [key, sixes] of sets) {
  const pool = counts(key);
  const cands = shuffle(answers.filter((w) => canSpell(w, pool))).sort(byCommonness);
  if (cands.length < HIDDEN) continue;
  const root = sixes.sort(byCommonness)[0];
  const words = [root];

  // The theme with the most members these letters can spell.
  let theme = null;
  let themed = [];
  for (const [name, members] of Object.entries(themes)) {
    const m = cands.filter((w) => members.has(w));
    if (m.length >= 3 && m.length > themed.length) [theme, themed] = [name, m];
  }
  if (theme) {
    for (const w of themed) {
      if (words.filter((x) => themes[theme].has(x)).length >= MAX_THEMED) break;
      if (!words.includes(w)) words.push(w);
    }
  }
  for (const len of LENGTH_PLAN) {
    if (words.length >= HIDDEN) break;
    if (words.filter((w) => w.length === len).length >= LENGTH_PLAN.filter((l) => l === len).length) continue;
    const pick = cands.find((w) => w.length === len && !words.includes(w));
    if (pick) words.push(pick);
  }
  for (const w of cands) {
    if (words.length >= HIDDEN) break;
    if (!words.includes(w)) words.push(w);
  }
  if (theme && words.filter((w) => themes[theme].has(w)).length < 3) theme = null;

  // How pleasant the puzzle is: common hidden words, a common root, and a theme.
  const score =
    words.reduce((s, w) => s + (rank(w) === 10 ? 3 : rank(w) === 20 ? 2 : 0) + (isBase(w) ? 1 : 0), 0) +
    (rank(root) <= 20 ? 4 : 0) +
    (isBase(root) ? 4 : 0) +
    (theme ? 20 : 0);
  puzzles.push({ key, root, words, theme, score });
}

// ---------- assign days ----------
const days = [];
for (let d = new Date(`${START}T00:00:00Z`); d <= new Date(`${END}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
  days.push(d.toISOString().slice(0, 10));
}
if (puzzles.length < days.length) throw new Error(`Only ${puzzles.length} puzzles for ${days.length} days`);

// Published days never change: keep every day already in calendar.json whose hidden words are
// all still allowed (and whose theme still holds), and only fill days that are new or broken.
const calendarUrl = new URL('../src/game/calendar.json', import.meta.url);
let previous = [];
let previousEasy = [];
let previousHard = [];
try {
  const old = JSON.parse(readFileSync(calendarUrl, 'utf8'));
  if (old.start === START) [previous, previousEasy, previousHard] = [old.days, old.easy ?? [], old.hard ?? []];
} catch {
  // No calendar yet: build from scratch.
}
const parse = (line) => {
  const [letters, ...rest] = line.toLowerCase().split(' ');
  const theme = rest[rest.length - 1]?.startsWith('#') ? rest.pop().slice(1) : null;
  return { letters, words: rest, theme, key: [...letters].sort().join('') };
};
const stillGood = (p) =>
  p.words.length === HIDDEN &&
  p.words.every((w) => answerSet.has(w)) &&
  (!p.theme || (themes[p.theme] && p.words.filter((w) => themes[p.theme].has(w)).length >= 3));

const kept = days.map((_, i) => (previous[i] ? parse(previous[i]) : null)).map((p) => (p && stillGood(p) ? p : null));
const usedKeys = new Set(kept.filter(Boolean).map((p) => p.key));
const fresh = shuffle(
  puzzles
    .filter((p) => !usedKeys.has(p.key))
    .sort((a, b) => b.score - a.score)
    .slice(0, kept.filter((p) => !p).length),
);
// Spread themes out among the new days: avoid the same theme two days running where a swap fixes it.
for (let i = 1; i < fresh.length; i++) {
  if (fresh[i].theme && fresh[i].theme === fresh[i - 1].theme) {
    const j = fresh.findIndex((p, k) => k > i + 1 && p.theme !== fresh[i].theme && p.theme !== fresh[i - 1].theme);
    if (j > 0) [fresh[i], fresh[j]] = [fresh[j], fresh[i]];
  }
}

const chosen = kept.map((p) => {
  if (p) return p;
  const n = fresh.shift();
  let letters = shuffle([...n.root]);
  while (letters.join('') === n.root) letters = shuffle(letters);
  return { letters: letters.join(''), words: n.words, theme: n.theme, key: n.key, root: n.root, replaced: true };
});
for (const p of chosen) p.root ??= p.words.find((w) => w.length === 6);

// ---------- vocab difficulty: easy and hard words for the same letters ----------
const holds = (words, theme) => theme && words.filter((w) => themes[theme].has(w)).length >= 3;
// Easy and hard days are stored as changes to the regular words: +added -removed #theme.
const parseWords = (line, p) => {
  const parts = line.toLowerCase().split(' ').filter(Boolean);
  const removed = parts.filter((x) => x.startsWith('-')).map((x) => x.slice(1));
  const added = parts.filter((x) => x.startsWith('+')).map((x) => x.slice(1));
  const theme = parts.find((x) => x.startsWith('#'))?.slice(1) ?? null;
  return { words: [...p.words.filter((w) => !removed.includes(w)), ...added], theme };
};

/** Easy: only the most common words (SCOWL 10 and 20) where the letters spell enough of them. */
function easyWords(p) {
  const pool = counts(p.key);
  const cands = answers.filter((w) => canSpell(w, pool)).sort(byCommonness);
  const common = cands.filter((w) => rank(w) <= 20);
  const words = [];
  const six = common.find((w) => w.length === 6);
  if (six) words.push(six);
  if (p.theme) {
    for (const w of common.filter((x) => themes[p.theme].has(x))) {
      if (words.filter((x) => themes[p.theme].has(x)).length >= MAX_THEMED) break;
      if (!words.includes(w)) words.push(w);
    }
  }
  for (const len of [6, ...LENGTH_PLAN]) {
    if (words.length >= HIDDEN) break;
    const want = [6, ...LENGTH_PLAN].filter((l) => l === len).length;
    if (words.filter((w) => w.length === len).length >= want) continue;
    const pick = common.find((w) => w.length === len && !words.includes(w));
    if (pick) words.push(pick);
  }
  for (const w of [...common, ...cands]) {
    if (words.length >= HIDDEN) break;
    if (!words.includes(w)) words.push(w);
  }
  return { words, theme: holds(words, p.theme) ? p.theme : null };
}

const hashString = (str) => [...str].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** Times each obscure word has been used so far, so the same few don't keep coming back. */
const obscureUses = new Map();
/** Less obscure words come up more often; three-letter ones and words used before, less. */
const obscureWeight = (w) => (OBSCURE_WEIGHT[obscureTier.get(w)] * (w.length === 3 ? 0.4 : 1)) / (1 + 3 * (obscureUses.get(w) ?? 0));

/** Hard: the regular words with one or two swapped for an obscure word of the same length. */
function hardWords(p, day) {
  const pick = mulberry32(hashString(`${day}:hard`));
  const pool = counts(p.key);
  let cands = obscure.filter((w) => canSpell(w, pool));
  const words = p.words.slice();
  let swaps = pick() < 0.5 ? 1 : 2;
  while (swaps > 0 && cands.length) {
    const total = cands.reduce((t, w) => t + obscureWeight(w), 0);
    let at = pick() * total;
    const w = cands.find((c) => (at -= obscureWeight(c)) < 0) ?? cands[cands.length - 1];
    cands = cands.filter((c) => c !== w);
    // Replace the least common regular word of the same length, keeping the six-letter word
    // and the day's theme words.
    const out = words
      .filter((x) => x.length === w.length && x !== p.root && !(p.theme && themes[p.theme].has(x)) && !obscureSet.has(x))
      .sort(byCommonness)
      .pop();
    if (!out) continue;
    words[words.indexOf(out)] = w;
    obscureUses.set(w, (obscureUses.get(w) ?? 0) + 1);
    swaps--;
  }
  return { words, theme: holds(words, p.theme) ? p.theme : null };
}

// Published days keep their easy and hard words too, unless the day itself changed or a word
// was rejected since.
const vocabStillGood = (entry, p, allowed) =>
  entry.words.length === HIDDEN &&
  entry.words.every((w) => allowed(w) && canSpell(w, counts(p.key))) &&
  (!entry.theme || holds(entry.words, entry.theme));
const easyDays = chosen.map((p, i) => {
  const old = !p.replaced && previousEasy[i] !== undefined ? parseWords(previousEasy[i], p) : null;
  return old && vocabStillGood(old, p, (w) => answerSet.has(w)) ? old : easyWords(p);
});
const hardDays = chosen.map((p, i) => {
  const old = !p.replaced && previousHard[i] !== undefined ? parseWords(previousHard[i], p) : null;
  if (old && vocabStillGood(old, p, (w) => answerSet.has(w) || obscureSet.has(w))) {
    for (const w of old.words.filter((x) => obscureSet.has(x))) obscureUses.set(w, (obscureUses.get(w) ?? 0) + 1);
    return old;
  }
  return hardWords(p, days[i]);
});
const vocabLine = ({ words, theme }, p) =>
  [
    ...words.filter((w) => !p.words.includes(w)).map((w) => `+${w}`),
    ...p.words.filter((w) => !words.includes(w)).map((w) => `-${w}`),
    theme ? `#${theme}` : '',
  ]
    .join(' ')
    .trim()
    .toUpperCase();

const lines = [];
const review = [];
chosen.forEach((p, i) => {
  const words = p.words.slice().sort(byLength);
  lines.push([p.letters, ...words, p.theme ? `#${p.theme}` : ''].join(' ').trim().toUpperCase());
  const show = (w) => (rank(w) === 35 ? `${w}*` : w) + (p.theme && themes[p.theme].has(w) ? '+' : '');
  review.push(`${days[i]}  ${p.letters.toUpperCase()}  ${words.map(show).join(' ').padEnd(46)} ${p.theme ?? ''}`);
});

writeFileSync(
  calendarUrl,
  JSON.stringify({ start: START, days: lines, easy: easyDays.map((e, i) => vocabLine(e, chosen[i])), hard: hardDays.map((e, i) => vocabLine(e, chosen[i])) }) + '\n',
);
const showVocab = (entry, mark) =>
  entry.words
    .slice()
    .sort(byLength)
    .map(mark)
    .join(' ');
writeFileSync(
  new URL('./review/calendar-easy.txt', import.meta.url),
  `# Easy vocab ${START} to ${END}. * = less common word (SCOWL 35).\n${easyDays
    .map((e, i) => `${days[i]}  ${chosen[i].letters.toUpperCase()}  ${showVocab(e, (w) => (rank(w) === 35 ? `${w}*` : w)).padEnd(46)} ${e.theme ?? ''}`)
    .join('\n')}\n`,
);
writeFileSync(
  new URL('./review/calendar-hard.txt', import.meta.url),
  `# Hard vocab ${START} to ${END}. ! = obscure word (SCOWL size after it).\n${hardDays
    .map((e, i) => `${days[i]}  ${chosen[i].letters.toUpperCase()}  ${showVocab(e, (w) => (obscureSet.has(w) ? `${w}!${obscureTier.get(w)}` : w)).padEnd(56)} ${e.theme ?? ''}`)
    .join('\n')}\n`,
);
const obscureUsed = [...new Set(hardDays.flatMap((e) => e.words.filter((w) => obscureSet.has(w))))].sort();
writeFileSync(
  new URL('./review/obscure-used.txt', import.meta.url),
  `# Obscure words used on hard vocab days (${obscureUsed.length}). Reject any by adding it to not-answers.txt.\n${obscureUsed.join('\n')}\n`,
);
writeFileSync(
  new URL('./review/calendar.txt', import.meta.url),
  `# Daily puzzles ${START} to ${END}. * = less common word (SCOWL 35), + = counts toward the day's theme.\n${review.join('\n')}\n`,
);
const replaced = chosen.map((p, i) => (p.replaced ? days[i] : null)).filter(Boolean);
console.log(previous.length ? `kept ${days.length - replaced.length} existing days; new or replaced: ${replaced.length ? replaced.join(' ') : 'none'}` : 'built from scratch');

const themedDays = chosen.filter((p) => p.theme).length;
const perTheme = Object.fromEntries(Object.keys(themes).map((t) => [t, chosen.filter((p) => p.theme === t).length]));
const lessCommon = chosen.reduce((s, p) => s + p.words.filter((w) => rank(w) === 35).length, 0);
console.log(`${days.length} days from ${puzzles.length} possible puzzles (${puzzles.filter((p) => p.theme).length} themed); ${themedDays} themed days (${Math.round((100 * themedDays) / days.length)}%)`);
console.log(`six-letter words: ${chosen.filter((p) => rank(p.root) <= 20).length} common, ${chosen.filter((p) => isBase(p.root)).length} base words`);
console.log(`themes: ${JSON.stringify(perTheme)}`);
console.log(`less-common hidden words: ${lessCommon} of ${days.length * HIDDEN}`);
const easyLess = easyDays.reduce((t, e) => t + e.words.filter((w) => rank(w) === 35).length, 0);
const hardSwaps = hardDays.map((e) => e.words.filter((w) => obscureSet.has(w)).length);
console.log(`easy: ${easyLess} less-common hidden words; ${easyDays.filter((e) => !e.words.some((w) => w.length === 6)).length} days without a six-letter word`);
console.log(
  `hard: obscure words per day ${JSON.stringify([0, 1, 2].map((k) => hardSwaps.filter((n) => n === k).length))} (0/1/2); ${obscureUsed.length} distinct, from a pool of ${obscure.length}`,
);

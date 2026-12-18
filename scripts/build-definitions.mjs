// Builds the game's definitions from Wiktionary (scripts/data/wiktionary.jsonl.gz, see
// extract-wiktionary.mjs), falling back to WordNet (the wordnet-db package) for words Wiktionary
// lacks.
//
//   public/definitions/<first two letters>.json  a short definition per word, for the dictionary's
//       lists: the main meaning of up to two parts of speech ("n. … | v. …"); "@base " in front
//       when the word is only a form of another ("walked": "@walk v. …").
//   public/lexicon/<first three letters>.json  the full entry shown in a word's card: each part of
//       speech with its meanings, examples that use the word, synonyms, and the word's origin.
//
// Both are split by how words begin, and served as plain files, so the game downloads only the
// pieces it needs, when needed.
// They are not committed (they are large and rebuilt exactly from the committed extract): the dev
// container and CI run this script before building.
// Text from Wiktionary is CC BY-SA 4.0, and the game credits it where definitions are shown.
// Run after `npm run words` with: npm run definitions
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const dict = require('wordnet-db').path;

const POS = { noun: 'n.', verb: 'v.', adj: 'adj.', adv: 'adv.' };
const MAX_SENSES = 2;
const MAX_GLOSS = 110;

const words = readFileSync(new URL('../src/game/words-valid.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);

// data.<pos>: offset -> synset line.
const data = Object.fromEntries(
  Object.keys(POS).map((pos) => [
    pos,
    new Map(
      readFileSync(`${dict}/data.${pos}`, 'utf8')
        .split('\n')
        .filter((l) => l && !l.startsWith(' '))
        .map((l) => [l.slice(0, l.indexOf(' ')), l]),
    ),
  ]),
);
const synsetLine = (pos, offset) => data[pos].get(offset);
/** Whether the synset lists the word in lower case, i.e. not only as a name. */
function lowerCaseSense(line, lemma) {
  const f = line.split(' ');
  const count = parseInt(f[3], 16);
  for (let i = 0; i < count; i++) if (f[4 + 2 * i].replace(/\(.*\)$/, '') === lemma) return true;
  return false;
}
function glossOf(line) {
  // The gloss follows "|": a definition, then examples in quotes after semicolons.
  let text = line.slice(line.indexOf('|') + 1).trim();
  text = text.split(/;\s*"/)[0].split('; ')[0].replace(/\s+/g, ' ').trim();
  if (text.length > MAX_GLOSS) text = `${text.slice(0, MAX_GLOSS).replace(/\s+\S*$/, '')}…`;
  return text;
}

// index.<pos>: lemma -> { tagged: how often its senses are used, gloss of its first sense that
// isn't a name }.
const index = {};
for (const pos of Object.keys(POS)) {
  index[pos] = new Map();
  for (const line of readFileSync(`${dict}/index.${pos}`, 'utf8').split('\n')) {
    if (!line || line.startsWith(' ')) continue;
    const f = line.trim().split(' ');
    const ptrCount = Number(f[3]);
    const tagged = Number(f[5 + ptrCount]);
    const offsets = f.slice(6 + ptrCount);
    // Senses that aren't only a name.
    const own = offsets.filter((o) => lowerCaseSense(synsetLine(pos, o), f[0]));
    if (own.length) index[pos].set(f[0], { tagged, gloss: glossOf(synsetLine(pos, own[0])), offsets: own });
  }
}

// WordNet's own suffix rules for finding a dictionary form, plus doubled consonants (stopped -> stop).
const RULES = {
  noun: [['s', ''], ['ses', 's'], ['xes', 'x'], ['zes', 'z'], ['ches', 'ch'], ['shes', 'sh'], ['men', 'man'], ['ies', 'y'], ['ves', 'f'], ['ves', 'fe']],
  verb: [['s', ''], ['ies', 'y'], ['ied', 'y'], ['es', 'e'], ['es', ''], ['ed', 'e'], ['ed', ''], ['ing', 'e'], ['ing', '']],
  adj: [['er', ''], ['est', ''], ['er', 'e'], ['est', 'e']],
  adv: [],
};
function baseForms(word, pos) {
  const out = [];
  for (const [end, repl] of RULES[pos]) {
    if (!word.endsWith(end) || word.length <= end.length + 1) continue;
    const stem = word.slice(0, -end.length);
    out.push(stem + repl);
    if (repl === '' && /([b-df-hj-np-tv-z])\1$/.test(stem)) out.push(stem.slice(0, -1));
  }
  if (pos === 'adj' && word.endsWith('ier')) out.push(`${word.slice(0, -3)}y`);
  if (pos === 'adj' && word.endsWith('iest')) out.push(`${word.slice(0, -4)}y`);
  return out;
}

/** Senses of a word as written, most used first. */
const sensesOf = (word) =>
  Object.keys(POS)
    .filter((pos) => index[pos].has(word))
    .map((pos) => ({ pos, ...index[pos].get(word) }))
    .sort((a, b) => b.tagged - a.tagged);
const describe = (senses) =>
  senses
    .slice(0, MAX_SENSES)
    .map((s) => `${POS[s.pos]} ${s.gloss}`)
    .join(' | ');
// ---------- Wiktionary ----------
const wiktionary = new Map();
for (const line of gunzipSync(readFileSync(new URL('./data/wiktionary.jsonl.gz', import.meta.url))).toString('utf8').split('\n')) {
  if (!line) continue;
  const entry = JSON.parse(line);
  if (!wiktionary.has(entry.w)) wiktionary.set(entry.w, []);
  wiktionary.get(entry.w).push(entry);
}

const ABBREVIATIONS = {
  noun: 'n.', verb: 'v.', adj: 'adj.', adv: 'adv.', prep: 'prep.', conj: 'conj.', pron: 'pron.',
  intj: 'interj.', det: 'det.', num: 'num.', article: 'art.', particle: 'part.', contraction: 'contr.',
};
const MAX_SHORT = 140;
const shorten = (text) => (text.length > MAX_SHORT ? `${text.slice(0, MAX_SHORT).replace(/\s+\S*$/, '')}…` : text);
const isForm = (sense) => Boolean(sense.of || sense.alt);

/**
 * When a word's first meaning is "a form of" another word ("ran": simple past of run), that word,
 * if Wiktionary has meanings of its own for it; otherwise null. Wiktionary lists a word's most
 * important entry first, so "found" leads with find, while "left" leads with the side.
 */
function wiktionaryBase(word) {
  const first = wiktionary.get(word)?.[0]?.senses[0];
  const base = first?.of ?? first?.alt;
  return base && base !== word && wiktionary.get(base)?.some((e) => e.senses.some((s) => !isForm(s))) ? base : null;
}

/** "n. main meaning | v. main meaning" from a word's own (not "form of") meanings. */
function wiktionaryShort(word) {
  const parts = [];
  for (const entry of wiktionary.get(word) ?? []) {
    if (parts.some((p) => p.pos === entry.pos)) continue;
    const sense = entry.senses.find((s) => !isForm(s));
    if (sense) parts.push({ pos: entry.pos, text: `${ABBREVIATIONS[entry.pos]} ${shorten(sense.g)}` });
    if (parts.length >= MAX_SENSES) break;
  }
  return parts.length ? parts.map((p) => p.text).join(' | ') : null;
}

/** A card shows up to this many meanings per part of speech; Wiktionary's first are the main ones. */
const MAX_CARD_SENSES = 8;

/**
 * Card groups: one per Wiktionary entry, each origin shown once where entries share it.
 * `ownOnly` leaves out the entries that only say the word is a form of another.
 */
function wiktionaryGroups(word, ownOnly = false) {
  let lastEty = null;
  const groups = [];
  for (const entry of wiktionary.get(word) ?? []) {
    const senses = entry.senses.filter((s) => !ownOnly || !isForm(s));
    if (!senses.length) continue;
    const group = {
      pos: entry.pos,
      senses: senses.slice(0, MAX_CARD_SENSES).map((s) => {
        const sense = { def: s.g };
        if (s.ex) sense.ex = s.ex.slice(0, 2);
        if (s.syn) sense.syn = s.syn;
        if (s.kind) sense.kind = s.kind;
        return sense;
      }),
    };
    if (entry.ety && entry.ety !== lastEty) group.ety = entry.ety;
    if (entry.ety) lastEty = entry.ety;
    groups.push(group);
  }
  return groups.length ? groups : null;
}

/** How a form describes itself, e.g. "simple past and past participle of walk". */
const formNote = (word) => (wiktionary.get(word) ?? []).flatMap((e) => e.senses).find(isForm)?.g ?? null;

// ---------- short definitions: Wiktionary, then WordNet ----------
function wordnetShort(word) {
  const own = sensesOf(word);
  if (own.length) return describe(own);
  const bases = Object.keys(POS).flatMap((pos) => baseForms(word, pos).map((b) => ({ pos, b })));
  const hit = bases.find(({ pos, b }) => index[pos].has(b)) ?? bases.find(({ b }) => sensesOf(b).length);
  if (!hit) return null;
  const senses = index[hit.pos].has(hit.b) ? [{ pos: hit.pos, ...index[hit.pos].get(hit.b) }] : sensesOf(hit.b);
  return `@${hit.b} ${describe(senses)}`;
}

const definitions = {};
const from = { wiktionary: 0, wordnet: 0 };
for (const word of words) {
  const base = wiktionaryBase(word);
  let text = base ? `@${base} ${wiktionaryShort(base)}` : wiktionaryShort(word);
  if (text) from.wiktionary++;
  else if ((text = wordnetShort(word))) from.wordnet++;
  if (text) definitions[word] = text;
}

/** Writes one JSON file per word beginning (the first `prefix` letters) into public/<folder>/. */
function writeByPrefix(folder, entries, prefix) {
  const outDir = new URL(`../public/${folder}/`, import.meta.url);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const parts = new Map();
  for (const [word, entry] of Object.entries(entries)) {
    const key = word.slice(0, prefix);
    if (!parts.has(key)) parts.set(key, {});
    parts.get(key)[word] = entry;
  }
  for (const [key, part] of parts) writeFileSync(new URL(`${key}.json`, outDir), JSON.stringify(part) + '\n');
}

writeByPrefix('definitions', definitions, 2);
console.log(
  `definitions: ${Object.keys(definitions).length} of ${words.length} words (Wiktionary ${from.wiktionary}, WordNet ${from.wordnet})`,
);

// ---------- WordNet card entries, for words Wiktionary lacks ----------
const POINTER_POS = { n: 'noun', v: 'verb', a: 'adj', s: 'adj', r: 'adv' };
const readable = (w) => w.replace(/\(.*\)$/, '').replace(/_/g, ' ');

/** One meaning from a synset line: definition, examples using the word, words that mean the same, what it is a kind of. */
function meaning(line, lemma) {
  const f = line.split(' ');
  const count = parseInt(f[3], 16);
  const members = Array.from({ length: count }, (_, i) => f[4 + 2 * i]);
  const ptrAt = 4 + 2 * count;
  const pointers = Array.from({ length: Number(f[ptrAt]) }, (_, i) => f.slice(ptrAt + 1 + 4 * i, ptrAt + 5 + 4 * i));
  const gloss = line.slice(line.indexOf('|') + 1).trim();
  // Examples belong to the whole synset, often showing another of its words; keep only those
  // that use this word or a form of it.
  const uses = new RegExp(`\\b${lemma.replace(/ /g, '[ _-]')}\\w*`, 'i');
  const examples = [...gloss.matchAll(/"([^"]+)"/g)].map((m) => m[1].trim()).filter((ex) => uses.test(ex));
  const def = gloss.split(/;?\s*"/)[0].replace(/[;\s]+$/, '').replace(/\s+/g, ' ');
  const similar = members.map(readable).filter((w) => w !== lemma && w === w.toLowerCase());
  const hypernym = pointers.find(([symbol]) => symbol === '@');
  const kind = hypernym ? readable(synsetLine(POINTER_POS[hypernym[2]], hypernym[1]).split(' ')[4]) : null;
  const out = { def };
  if (examples.length) out.ex = examples;
  if (similar.length) out.syn = similar;
  if (kind && kind === kind.toLowerCase()) out.kind = kind;
  return out;
}

function wordnetGroups(word, only = null) {
  const groups = sensesOf(word)
    .filter(({ pos }) => !only || pos === only)
    .map(({ pos, offsets }) => ({ pos, senses: offsets.map((o) => meaning(synsetLine(pos, o), word)) }));
  return groups.length ? groups : null;
}

// ---------- card entries for every word ----------
const lexicon = {};
const cardFrom = { wiktionary: 0, wordnet: 0 };
for (const word of words) {
  const base = wiktionaryBase(word);
  // A form of another word: that word's meanings, then any the form has of its own ("ran" is
  // also a nautical term).
  const groups = base ? wiktionaryGroups(base) : wiktionaryGroups(word);
  if (groups) {
    const entry = base ? { base, note: formNote(word), groups } : { groups };
    const own = base && wiktionaryGroups(word, true);
    if (own) entry.also = own;
    lexicon[word] = entry;
    cardFrom.wiktionary++;
    continue;
  }
  const wn = wordnetGroups(word);
  if (wn) {
    lexicon[word] = { groups: wn };
    cardFrom.wordnet++;
  }
}
writeByPrefix('lexicon', lexicon, 3);
console.log(
  `cards: ${Object.keys(lexicon).length} of ${words.length} words (Wiktionary ${cardFrom.wiktionary}, WordNet ${cardFrom.wordnet})`,
);

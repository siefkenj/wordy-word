// Builds the game's definitions from Wiktionary (scripts/data/wiktionary.jsonl.gz, see
// extract-wiktionary.mjs), falling back to WordNet (the wordnet-db package) for words Wiktionary
// lacks.
//
//   public/lexicon/<first three letters>.json  the full entry shown in a word's card: each part of
//       speech with its meanings, examples that use the word, and synonyms.
//
// Split by how words begin, and served as plain files, so the game downloads only the pieces it
// needs, when needed.
// They are not committed (they are large and rebuilt exactly from the committed extract): the dev
// container and CI run this script before building.
// Text from Wiktionary is CC BY-SA 4.0, and the game credits it where definitions are shown.
// Run after `npm run words` with: npm run definitions
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const require = createRequire(import.meta.url);
const dict = require('wordnet-db').path;

const POS = ['noun', 'verb', 'adj', 'adv'];

const words = readFileSync(new URL('../src/game/words-valid.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);

// data.<pos>: offset -> synset line.
const data = Object.fromEntries(
  POS.map((pos) => [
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
// index.<pos>: lemma -> { tagged: how often its senses are used, offsets of its senses that aren't
// only a name }.
const index = {};
for (const pos of POS) {
  index[pos] = new Map();
  for (const line of readFileSync(`${dict}/index.${pos}`, 'utf8').split('\n')) {
    if (!line || line.startsWith(' ')) continue;
    const f = line.trim().split(' ');
    const ptrCount = Number(f[3]);
    const tagged = Number(f[5 + ptrCount]);
    const offsets = f.slice(6 + ptrCount);
    // Senses that aren't only a name.
    const own = offsets.filter((o) => lowerCaseSense(synsetLine(pos, o), f[0]));
    if (own.length) index[pos].set(f[0], { tagged, offsets: own });
  }
}

/** Senses of a word as written, most used first. */
const sensesOf = (word) =>
  POS.filter((pos) => index[pos].has(word))
    .map((pos) => ({ pos, ...index[pos].get(word) }))
    .sort((a, b) => b.tagged - a.tagged);

// ---------- Wiktionary ----------
const wiktionary = new Map();
for (const line of gunzipSync(readFileSync(new URL('./data/wiktionary.jsonl.gz', import.meta.url))).toString('utf8').split('\n')) {
  if (!line) continue;
  const entry = JSON.parse(line);
  if (!wiktionary.has(entry.w)) wiktionary.set(entry.w, []);
  wiktionary.get(entry.w).push(entry);
}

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

/** A card shows up to this many meanings per part of speech; Wiktionary's first are the main ones. */
const MAX_CARD_SENSES = 8;
/** A quotation's heading that Wiktionary has in place of a meaning ("1923 June 18, ‘President Wilson’, Time:"). */
const QUOTATION_HEADING = /^(c\. )?\d{3,4}\b.*:$/;

/**
 * A label saying only whether a noun is countable: "countable", "chiefly uncountable", "countable and uncountable",
 * "often treated as uncountable", "uncountable or in the plural".
 */
const COUNTABILITY =
  /^(?:(?:chiefly|usually|often|mostly|now|also|sometimes|rarely|formerly|typically|generally|normally) )*(?:treated as )?(?:countable|uncountable)(?: (?:and|or) (?:countable|uncountable|invariant|(?:in the )?singular|(?:in the )?plural))?$/i;

/**
 * A meaning without countability labels in its brackets, wherever they are ("(countable, informal) A ...; (uncountable)
 * ..." becomes "(informal) A ...; ..."; brackets left empty go): players don't need them. Brackets saying more than a
 * label, like "(the noun must be plural or uncountable)", stay.
 */
function withoutCountability(def) {
  const out = def.replace(/ ?\(([^()]*)\) ?/g, (whole, label, at, text) => {
    // Its labels, each with the separator before it.
    const tokens = label.split(/([,;] )/);
    const parts = [{ sep: '', text: tokens[0] }];
    for (let k = 1; k < tokens.length; k += 2) parts.push({ sep: tokens[k], text: tokens[k + 1] });
    const kept = parts.filter((p) => !COUNTABILITY.test(p.text.trim()));
    if (kept.length === parts.length) return whole;
    const lead = whole.startsWith(' ') ? ' ' : '';
    const trail = whole.endsWith(' ') ? ' ' : '';
    // Gone entirely: one space stays between the words either side (none at the start, the end, or before a stop).
    const next = text[at + whole.length];
    if (!kept.length) return at === 0 || next === undefined || /[.,;:)]/.test(next) ? '' : lead || trail;
    return `${lead}(${kept.map((p, k) => (k ? p.sep : '') + p.text).join('')})${trail}`;
  });
  return out.trim() ? out.trim() : def;
}

/**
 * Card groups: one per Wiktionary entry.
 * `ownOnly` leaves out the entries that only say the word is a form of another.
 */
function wiktionaryGroups(word, ownOnly = false) {
  const groups = [];
  for (const entry of wiktionary.get(word) ?? []) {
    // A meaning Wiktionary lists twice is shown once, with the examples and synonyms of both.
    const byDef = new Map();
    for (const s of entry.senses) {
      if ((ownOnly && isForm(s)) || QUOTATION_HEADING.test(s.g)) continue;
      // Two that differ only in countability labels are the same once those go.
      const def = withoutCountability(s.g);
      const sense = byDef.get(def) ?? { def };
      byDef.set(def, sense);
      for (const field of ['ex', 'syn']) if (s[field]) sense[field] = [...new Set([...(sense[field] ?? []), ...s[field]])];
      if (s.kind) sense.kind ??= s.kind;
    }
    const senses = [...byDef.values()].slice(0, MAX_CARD_SENSES);
    if (!senses.length) continue;
    for (const sense of senses) if (sense.ex) sense.ex = sense.ex.slice(0, 2);
    const group = { pos: entry.pos, senses };
    groups.push(group);
  }
  return groups.length ? groups : null;
}

/** How a form describes itself, e.g. "simple past and past participle of walk". */
const formNote = (word) => (wiktionary.get(word) ?? []).flatMap((e) => e.senses).find(isForm)?.g ?? null;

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
// Short definitions are no longer made; remove any left from older runs, which the build would ship.
rmSync(new URL('../public/definitions/', import.meta.url), { recursive: true, force: true });
console.log(
  `cards: ${Object.keys(lexicon).length} of ${words.length} words (Wiktionary ${cardFrom.wiktionary}, WordNet ${cardFrom.wordnet})`,
);

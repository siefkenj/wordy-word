// Extracts the game's words from Wiktionary, via kaikki.org's machine-readable English dictionary
// (https://kaikki.org/dictionary/English/, made with wiktextract), into scripts/data/wiktionary.jsonl.gz.
// Only the words a player may spell are kept (src/game/words-valid.txt), plus the words they are
// forms of, and only what the game
// shows: meanings, their labels, short examples that use the word, and synonyms.
// The extract is committed, so building the game never needs the full download.
//
// Wiktionary's text is licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/);
// so is the extract, and the game credits Wiktionary where definitions are shown.
//
// Download kaikki.org-dictionary-English.jsonl.gz (about 530 MB), then run:
//   node scripts/extract-wiktionary.mjs path/to/kaikki.org-dictionary-English.jsonl.gz
import { createReadStream, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip, gzipSync } from 'node:zlib';

const source = process.argv[2];
if (!source) {
  console.error('usage: node scripts/extract-wiktionary.mjs kaikki.org-dictionary-English.jsonl.gz');
  process.exit(1);
}

const words = new Set(readFileSync(new URL('../src/game/words-valid.txt', import.meta.url), 'utf8').split('\n').filter(Boolean));

/** Parts of speech the game shows; names, abbreviations, affixes, symbols and phrases are left out. */
const POS = new Set(['noun', 'verb', 'adj', 'adv', 'prep', 'conj', 'pron', 'intj', 'det', 'num', 'article', 'particle', 'contraction']);
// Generous limits: the game downloads definitions in small pieces, only when they are shown.
const MAX_SENSES = 30;
const MAX_EXAMPLES = 3;
const MAX_EXAMPLE_LENGTH = 220;
const MAX_SYNONYMS = 8;

/** Short examples that use the word in today's spelling (no long or old-typeset quotations). */
function examplesOf(sense, word) {
  const uses = new RegExp(`\\b${word}`, 'i');
  return (sense.examples ?? [])
    .map((e) => (e.text ?? '').replace(/\s+/g, ' ').trim())
    .filter((t) => t && t.length <= MAX_EXAMPLE_LENGTH && !/[ſ\[\]]/.test(t) && uses.test(t))
    .slice(0, MAX_EXAMPLES);
}

/** Reads the dictionary, keeping the entries of the given words. */
async function extract(wanted) {
  const kept = [];
  let read = 0;
  const input = createInterface({ input: createReadStream(source).pipe(createGunzip()), crlfDelay: Infinity });
  for await (const line of input) {
    read++;
    const entry = JSON.parse(line);
    const word = entry.word;
    if (!wanted.has(word) || entry.lang_code !== 'en' || !POS.has(entry.pos)) continue;
    const out = compact(entry);
    if (out) kept.push(out);
  }
  return { kept, read };
}

function compact(entry) {
  const word = entry.word;
  const senses = [];
  for (const s of entry.senses ?? []) {
    // A sub-meaning lists the meanings it falls under first, then its own: keep its own, or every sub-meaning
    // would repeat the wording of the meaning above it.
    const gloss = (s.raw_glosses ?? s.glosses ?? []).at(-1);
    if (!gloss) continue;
    const sense = { g: gloss.replace(/\s+/g, ' ').trim() };
    // "simple past of walk", "plural of goose": the word this is a form of.
    const base = s.form_of?.[0]?.word;
    if (base) sense.of = base;
    const alt = s.alt_of?.[0]?.word;
    if (alt) sense.alt = alt;
    const ex = examplesOf(s, word);
    if (ex.length) sense.ex = ex;
    const syn = (s.synonyms ?? []).map((x) => x.word).filter((w) => w && w !== word && !w.includes(':'));
    if (syn.length) sense.syn = [...new Set(syn)].slice(0, MAX_SYNONYMS);
    const kind = (s.hypernyms ?? []).map((x) => x.word).find(Boolean);
    if (kind) sense.kind = kind;
    senses.push(sense);
    if (senses.length >= MAX_SENSES) break;
  }
  if (!senses.length) return null;
  const out = { w: word, pos: entry.pos, senses };
  return out;
}

// First the game's words; then the words they are forms of ("ampule" is a form of "ampoule",
// which is too long to spell but holds the meanings).
const first = await extract(words);
const bases = new Set(first.kept.flatMap((e) => e.senses.map((s) => s.of ?? s.alt)).filter((b) => b && !words.has(b)));
const second = await extract(bases);
const entries = [...first.kept, ...second.kept];
const read = first.read;

// Wiktionary's order within a word (main sense first); words alphabetically for a stable file.
entries.sort((a, b) => (a.w < b.w ? -1 : a.w > b.w ? 1 : 0));
mkdirSync(new URL('./data/', import.meta.url), { recursive: true });
// Gzipped to keep the repository small; Node's gzip output is the same for the same input.
writeFileSync(new URL('./data/wiktionary.jsonl.gz', import.meta.url), gzipSync(entries.map((e) => JSON.stringify(e)).join('\n') + '\n', { level: 9 }));
const found = new Set(entries.map((e) => e.w));
console.log(`read ${read} entries; kept ${entries.length}: the game's words (${[...words].filter((w) => found.has(w)).length} of ${words.size}) and ${second.kept.length} entries for words they are forms of`);

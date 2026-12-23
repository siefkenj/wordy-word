// Builds the game's word lists from SCOWL (via the wordlist-english package, see scowl.mjs).
//   src/game/words-answers.txt  words a puzzle may hide (SCOWL sizes 10, 20 and 35, minus review/not-answers.txt)
//   src/game/words-valid.txt    every word a player may spell (SCOWL up to size 70, all spellings), plus the
//                               reviewed words SCOWL leaves out (review/extra-valid.txt: slang, and singulars)
// Only lowercase a–z words that fit on the wheel are kept, so proper nouns and abbreviations drop out.
// Run with: npm run words. When the valid words change, run npm run frequencies too (it needs Python with wordfreq,
// which the dev container and CI don't have): this checks words-zipf.txt still has one line per valid word.
import { readFileSync, writeFileSync } from 'node:fs';
import { fits, scowlCommon, scowlValid } from './scowl.mjs';

/** A reviewed list's words: one or more per line, # starts a comment. */
const reviewed = (file) =>
  readFileSync(new URL(`./review/${file}`, import.meta.url), 'utf8')
    .split('\n')
    .map((l) => l.replace(/#.*/, ''))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean);

const valid = scowlValid();
for (const w of reviewed('extra-valid.txt')) if (fits(w)) valid.add(w);

// Hand-reviewed words that never become hidden words (they stay valid guesses).
const NOT_ANSWERS = new Set(reviewed('not-answers.txt'));

const common = scowlCommon();
// Plurals make dull answers ("cats" when "cat" is there too).
const isPlural = (w) => w.endsWith('s') && !w.endsWith('ss') && (common.has(w.slice(0, -1)) || (w.endsWith('es') && common.has(w.slice(0, -2))));
const answers = [...common].filter((w) => !isPlural(w) && !NOT_ANSWERS.has(w)).sort();

writeFileSync(new URL('../src/game/words-answers.txt', import.meta.url), answers.join('\n') + '\n');
writeFileSync(new URL('../src/game/words-valid.txt', import.meta.url), [...valid].sort().join('\n') + '\n');
console.log(`answers: ${answers.length} words, valid: ${valid.size} words`);

// How common each valid word is, one per line in the same order (build-frequencies.py).
const zipfs = readFileSync(new URL('../src/game/words-zipf.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
if (zipfs.length !== valid.size) {
  console.error(`words-zipf.txt has ${zipfs.length} lines for ${valid.size} valid words: run npm run frequencies`);
  process.exit(1);
}

// Builds the game's word lists from SCOWL (via the wordlist-english package).
//   src/game/words-answers.txt  words a puzzle may hide (SCOWL sizes 10, 20 and 35, minus review/not-answers.txt)
//   src/game/words-valid.txt    every word a player may spell (SCOWL up to size 70, all spellings)
// Only lowercase a–z words that fit on the wheel are kept, so proper nouns and abbreviations drop out.
// Run with: npm run words
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const lists = require('wordlist-english');

const MIN = 3;
const MAX = 6;
const fits = (w) => w.length >= MIN && w.length <= MAX && /^[a-z]+$/.test(w);
const tiers = (prefix, sizes) => sizes.flatMap((n) => lists[`${prefix}/${n}`] ?? []);

const SIZES = [10, 20, 35, 40, 50, 55, 60, 70];
const valid = new Set(
  ['english', 'english/american', 'english/british', 'english/canadian', 'english/australian']
    .flatMap((p) => tiers(p, SIZES))
    .filter(fits),
);

// Hand-reviewed words that never become hidden words (they stay valid guesses).
const NOT_ANSWERS = new Set(
  readFileSync(new URL('./review/not-answers.txt', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .join(' ')
    .split(/\s+/)
    .filter(Boolean),
);

const common = new Set(tiers('english', [10, 20, 35]).filter(fits));
// Plurals make dull answers ("cats" when "cat" is there too).
const isPlural = (w) => w.endsWith('s') && !w.endsWith('ss') && (common.has(w.slice(0, -1)) || (w.endsWith('es') && common.has(w.slice(0, -2))));
const answers = [...common].filter((w) => !isPlural(w) && !NOT_ANSWERS.has(w)).sort();

writeFileSync(new URL('../src/game/words-answers.txt', import.meta.url), answers.join('\n') + '\n');
writeFileSync(new URL('../src/game/words-valid.txt', import.meta.url), [...valid].sort().join('\n') + '\n');
console.log(`answers: ${answers.length} words, valid: ${valid.size} words`);

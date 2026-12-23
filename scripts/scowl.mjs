// The words SCOWL (via the wordlist-english package) gives, for build-words.mjs.
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const lists = require('wordlist-english');

const MIN = 3;
const MAX = 6;
/** Only lowercase a–z words that fit on the wheel, so proper nouns and abbreviations drop out. */
export const fits = (w) => w.length >= MIN && w.length <= MAX && /^[a-z]+$/.test(w);
const tiers = (prefix, sizes) => sizes.flatMap((n) => lists[`${prefix}/${n}`] ?? []);

/** Every word a player may spell, from SCOWL: up to size 70, all spellings. */
export const scowlValid = () =>
  new Set(
    ['english', 'english/american', 'english/british', 'english/canadian', 'english/australian']
      .flatMap((p) => tiers(p, [10, 20, 35, 40, 50, 55, 60, 70]))
      .filter(fits),
  );

/** Common words, which a puzzle may hide: SCOWL sizes 10, 20 and 35. */
export const scowlCommon = () => new Set(tiers('english', [10, 20, 35]).filter(fits));

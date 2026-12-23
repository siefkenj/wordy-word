import answersText from './words-answers.txt?raw';
import validText from './words-valid.txt?raw';
import zipfText from './words-zipf.txt?raw';

const toWords = (text: string) =>
  text
    .split('\n')
    .filter(Boolean)
    .map((w) => w.toUpperCase());

/** Common words the daily puzzle may hide. */
export const ANSWER_WORDS: readonly string[] = toWords(answersText);

/** Every word the game accepts. */
export const VALID_WORDS: readonly string[] = toWords(validText);

const VALID = new Set(VALID_WORDS);

/** How common each word is (scripts/build-frequencies.py): per million words, from wordfreq's Zipf values. */
const zipfs = zipfText.split('\n').filter(Boolean).map(Number);
// One per word, matched by line: a word list rebuilt without them would give each word another's.
if (zipfs.length !== VALID_WORDS.length) throw new Error('words-zipf.txt is out of date with words-valid.txt: run npm run frequencies');
const FREQUENCY = new Map(VALID_WORDS.map((w, i) => [w, 10 ** (zipfs[i] / 10 - 3)]));

/** How often a word is used, per million words (a little above 0 for those too rare to count). */
export function wordFrequency(word: string): number {
  return FREQUENCY.get(word.toUpperCase()) ?? 0.001;
}

/** Whether the player's word counts as English. */
export function isWord(word: string): boolean {
  return VALID.has(word.toUpperCase());
}

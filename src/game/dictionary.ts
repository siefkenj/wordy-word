import answersText from './words-answers.txt?raw';
import validText from './words-valid.txt?raw';

const toWords = (text: string) => text.split('\n').filter(Boolean).map((w) => w.toUpperCase());

/** Common words the daily puzzle may hide. */
export const ANSWER_WORDS: readonly string[] = toWords(answersText);

/** Every word the game accepts. */
export const VALID_WORDS: readonly string[] = toWords(validText);

const VALID = new Set(VALID_WORDS);

/** Whether the player's word counts as English. */
export function isWord(word: string): boolean {
  return VALID.has(word.toUpperCase());
}

import { isWord } from './dictionary';
import { MIN_WORD_LENGTH } from './puzzle';

export type Verdict = 'ok' | 'short' | 'unknown' | 'repeat';

/**
 * A guess is the word with any leading spaces that shift it (see placeGuess). The same
 * word shifted differently is a different guess.
 */
export function judge(guess: string, guesses: readonly string[]): Verdict {
  const word = guess.trimStart();
  if (word.length < MIN_WORD_LENGTH) return 'short';
  if (!isWord(word)) return 'unknown';
  if (guesses.includes(guess)) return 'repeat';
  return 'ok';
}

/**
 * Cells a spelled word matches, as [row, letter position in that row's hidden word].
 * The spelled word starts in the first column, or further right by its leading spaces;
 * each hidden word starts in its own column, and every column where both have the same
 * letter is matched.
 */
export function cellsMatched(word: string, hidden: readonly string[], offsets: readonly number[]): [number, number][] {
  const cells: [number, number][] = [];
  hidden.forEach((target, row) => {
    for (let col = 0; col < word.length; col++) {
      const pos = col - offsets[row];
      if (target[pos] === word[col]) cells.push([row, pos]);
    }
  });
  return cells;
}

/**
 * Where a guess goes in the grid. A hidden word goes into its own row's columns, whatever
 * spaces were typed, until its row is complete; any other word, or a hidden word whose row is
 * already complete, is shifted right by its leading spaces. `revealed` is the grid's revealed
 * state: one entry per row, each the index of the guess that revealed each cell (null while hidden).
 */
export function placeGuess(typed: string, hidden: readonly string[], offsets: readonly number[], revealed?: readonly (readonly (number | null)[])[]): string {
  const word = typed.trimStart();
  const row = hidden.indexOf(word);
  if (row === -1 || revealed?.[row].every((g) => g !== null)) return typed;
  return ' '.repeat(offsets[row]) + word;
}

/** The row a guess fills exactly (the same word, shifted into the same columns), or -1. */
export function rowFilled(guess: string, hidden: readonly string[], offsets: readonly number[]): number {
  const word = guess.trimStart();
  const shift = guess.length - word.length;
  return hidden.findIndex((h, r) => h === word && offsets[r] === shift);
}

/** revealed[row][letter] for a game of these guesses (as placed): which guess uncovered each cell, or null. */
export function revealedBy(words: readonly string[], offsets: readonly number[], guesses: readonly string[]): (number | null)[][] {
  const revealed = words.map((w) => [...w].map((): number | null => null));
  guesses.forEach((guess, g) => {
    for (const [r, c] of cellsMatched(guess, words, offsets)) revealed[r][c] ??= g;
  });
  return revealed;
}

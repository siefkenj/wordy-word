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
 * spaces were typed; any other word is shifted right by its leading spaces.
 */
export function placeGuess(typed: string, hidden: readonly string[], offsets: readonly number[]): string {
  const word = typed.trimStart();
  const row = hidden.indexOf(word);
  if (row === -1) return typed;
  // A hidden word typed with leading spaces keeps its spacing: the spacing is part of the guess, so it stays
  // where it was typed rather than snapping to the word's row.
  if (typed.length !== word.length) return typed;
  return ' '.repeat(offsets[row]) + word;
}

/** The row a guess fills exactly (the same word, shifted into the same columns), or -1. */
export function rowFilled(guess: string, hidden: readonly string[], offsets: readonly number[]): number {
  const word = guess.trimStart();
  const shift = guess.length - word.length;
  return hidden.findIndex((h, r) => h === word && offsets[r] === shift);
}

/** Whether a guess exactly fills an already fully-revealed hidden-word row: the same word at the row's spacing, with nothing left to reveal. A differently-spaced guess is not a repeat — it is another way to play the board. */
export function fullyRevealed(guess: string, hidden: readonly string[], offsets: readonly number[], revealed: readonly (readonly (number | null)[])[]): boolean {
  const row = rowFilled(guess, hidden, offsets);
  return row !== -1 && revealed[row].every((cell) => cell !== null);
}

/** revealed[row][letter] for a game of these guesses (as placed): which guess uncovered each cell, or null. */
export function revealedBy(words: readonly string[], offsets: readonly number[], guesses: readonly string[]): (number | null)[][] {
  const revealed = words.map((w) => [...w].map((): number | null => null));
  guesses.forEach((guess, g) => {
    for (const [r, c] of cellsMatched(guess, words, offsets)) revealed[r][c] ??= g;
  });
  return revealed;
}

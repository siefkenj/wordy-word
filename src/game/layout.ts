import { rngFor } from '../daily/random';
import type { Difficulty } from './difficulty';
import { LETTER_COUNT } from './puzzle';

/** The grid is as wide as the longest word that can be spelled. */
export const GRID_WIDTH = LETTER_COUNT;

/**
 * The column each hidden word starts in, kept within the grid.
 * Easy: as many words as possible share a letter in one column, then as many matching
 * letters share columns as possible, then words sit as far left as they can.
 * Regular: each word slides a random amount, the same for everyone on a given day.
 * Hard: as few matching letters as possible share a column.
 */
export function gridOffsets(words: readonly string[], difficulty: Difficulty, dayKey: string): number[] {
  const rng = rngFor(dayKey, 'layout', difficulty);
  if (difficulty === 'regular') return words.map((w) => Math.floor(rng() * (GRID_WIDTH - w.length + 1)));

  // Hard has many equally scattered layouts; a small random nudge picks one of them, so
  // the words don't all sit on the left.
  const score =
    difficulty === 'easy'
      ? (o: readonly number[]) => {
          const { biggest, pairs } = alignment(words, o);
          return biggest * 10_000 + pairs * 100 - o.reduce((a, b) => a + b, 0);
        }
      : (o: readonly number[]) => {
          const { biggest, pairs } = alignment(words, o);
          return -(pairs * 10_000 + biggest * 100) + rng();
        };

  const offsets = words.map(() => 0);
  let best = offsets.slice();
  let bestScore = -Infinity;
  const visit = (i: number) => {
    if (i === words.length) {
      const s = score(offsets);
      if (s > bestScore) [bestScore, best] = [s, offsets.slice()];
      return;
    }
    for (let o = 0; o <= GRID_WIDTH - words[i].length; o++) {
      offsets[i] = o;
      visit(i + 1);
    }
  };
  visit(0);
  return best;
}

/** biggest: most words sharing one letter in one column. pairs: pairs of words with the same letter in a column. */
export function alignment(words: readonly string[], offsets: readonly number[]) {
  let biggest = 0;
  let pairs = 0;
  for (let col = 0; col < GRID_WIDTH; col++) {
    const counts = new Map<string, number>();
    words.forEach((w, i) => {
      const ch = w[col - offsets[i]];
      if (ch) counts.set(ch, (counts.get(ch) ?? 0) + 1);
    });
    for (const n of counts.values()) {
      biggest = Math.max(biggest, n);
      pairs += (n * (n - 1)) / 2;
    }
  }
  return { biggest, pairs };
}

import { cellsMatched, rowFilled } from './rules';

export interface TriedWord {
  word: string;
  /** Letters this word revealed that weren't showing yet. */
  found: number;
}

export interface CompletedWord {
  word: string;
  /** True if the player spelled it in its own columns; false if other guesses finished it. */
  spelled: boolean;
}

/** Replays the day's words to list what was tried and which hidden words were completed, in order. */
export function wordLog(hidden: readonly string[], offsets: readonly number[], guesses: readonly string[]) {
  const revealed = hidden.map((w) => w.split('').map(() => false));
  const done = hidden.map(() => false);
  const tried: TriedWord[] = [];
  const completed: CompletedWord[] = [];

  for (const word of guesses) {
    let found = 0;
    for (const [r, c] of cellsMatched(word, hidden, offsets)) {
      if (!revealed[r][c]) {
        revealed[r][c] = true;
        found++;
      }
    }
    tried.push({ word, found });
    hidden.forEach((h, r) => {
      if (!done[r] && revealed[r].every(Boolean)) {
        done[r] = true;
        completed.push({ word: h, spelled: rowFilled(word, hidden, offsets) === r });
      }
    });
  }
  return { tried, completed };
}

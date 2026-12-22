/**
 * Fuel: a game starts with START_FUEL, every word used costs 1, and every unlocked row gives 1 back. Higher is
 * better. A row is unlocked when its last letter is uncovered by some other word, so its own word was never
 * needed; it stays unlocked if its word is spelled afterwards (that can still uncover letters in other rows).
 */

/** How each row was finished: by spelling its own word, by other words (unlocked), or not yet. */
export type RowFinish = 'spelled' | 'unlocked' | null;

/** The fuel a game starts with. */
export const START_FUEL = 10;

/** Fuel as shown: below zero, with a minus sign rather than a hyphen. */
export const fuelText = (fuel: number) => (fuel < 0 ? `−${-fuel}` : `${fuel}`);

export interface Score {
  words: number;
  unlocked: number;
  /** The fuel left: START_FUEL, less the words, plus the unlocked rows. */
  fuel: number;
  rows: RowFinish[];
  /** For each guess, the rows it unlocked. */
  unlocks: number[][];
}

/**
 * The score of a game, from its hidden words, which guess uncovered each letter (by number), and the
 * guesses (each with the leading spaces that shifted it).
 */
export function scoreOf(words: readonly string[], revealed: readonly (readonly (number | null)[])[], guesses: readonly string[]): Score {
  const unlocks: number[][] = guesses.map(() => []);
  const rows = words.map((word, r): RowFinish => {
    if (revealed[r].some((g) => g === null)) return null;
    // The guess that uncovered the row's last letter finished it.
    const last = Math.max(...(revealed[r] as number[]));
    if (guesses[last].trimStart() === word) return 'spelled';
    unlocks[last].push(r);
    return 'unlocked';
  });
  const unlocked = rows.filter((f) => f === 'unlocked').length;
  return { words: guesses.length, unlocked, fuel: START_FUEL - guesses.length + unlocked, rows, unlocks };
}

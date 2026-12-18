import { currentDayKey } from '../daily/random';
import type { Difficulty } from './difficulty';
import { dailyPuzzle } from './puzzle';

/** The day being played (local date, or ?day=YYYY-MM-DD). */
export const TODAY = currentDayKey();

/** The day's puzzle for a vocab difficulty. */
export const puzzleFor = (vocab: Difficulty) => dailyPuzzle(TODAY, vocab);

/** The day's letters, the same at every vocab difficulty. */
export const LETTERS = puzzleFor('regular').letters;

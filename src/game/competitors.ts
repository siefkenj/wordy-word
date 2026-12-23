import { rngFor, shuffled } from '../daily/random';
import { THEME_IDS, type ThemeId } from '../store/wheelSlice';
import { longestFirstPlayer, randomPlayer, type Board, type Play } from './strategies';

/** A computer player in the launch: another theme's mascot, and its game of the day's board. */
export interface Competitor extends Play {
  theme: ThemeId;
}

/**
 * The day's two competitors: two mascots other than the player's, each with one computer player's game (which
 * plays which isn't shown). Seeded by the date, so everyone races the same scores.
 */
export function competitorsFor(board: Board, playerTheme: ThemeId): Competitor[] {
  const rng = rngFor('competitors', board.dayKey);
  const [first, second] = shuffled(
    THEME_IDS.filter((t) => t !== playerTheme),
    rng,
  );
  const [a, b] = shuffled([randomPlayer(board), longestFirstPlayer(board)], rng);
  return [
    { theme: first, ...a },
    { theme: second, ...b },
  ];
}

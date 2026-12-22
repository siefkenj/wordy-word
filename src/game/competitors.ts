import { rngFor, shuffled } from '../daily/random';
import { THEME_IDS, type ThemeId } from '../store/wheelSlice';
import { carefulPlayer, randomPlayer, type Board } from './strategies';

/** A computer player in the launch: another theme's mascot, and the fuel it finished the day's board with. */
export interface Competitor {
  theme: ThemeId;
  fuel: number;
}

/**
 * The day's two competitors: two mascots other than the player's, each with one computer player's score (which
 * plays which isn't shown). Seeded by the date, so everyone races the same scores.
 */
export function competitorsFor(board: Board, playerTheme: ThemeId): Competitor[] {
  const rng = rngFor('competitors', board.dayKey);
  const [first, second] = shuffled(
    THEME_IDS.filter((t) => t !== playerTheme),
    rng,
  );
  const [a, b] = shuffled([randomPlayer(board), carefulPlayer(board)], rng);
  return [
    { theme: first, fuel: a },
    { theme: second, fuel: b },
  ];
}

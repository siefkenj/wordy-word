import { useMemo } from 'react';
import { useAppSelector } from '../store';
import { competitorsFor, type Competitor } from './competitors';

/** The day's two computer players, who race the player's mascot (worked out once the game is won). */
export function useCompetitors(): Competitor[] {
  const solved = useAppSelector((s) => s.game.solved);
  const dayKey = useAppSelector((s) => s.game.dayKey);
  // The board's six letters (the wheel's letters include the space keys).
  const letters = useAppSelector((s) => s.game.letters);
  const words = useAppSelector((s) => s.game.words);
  const offsets = useAppSelector((s) => s.game.offsets);
  const theme = useAppSelector((s) => s.wheel.theme);
  return useMemo(
    () => (solved ? competitorsFor({ dayKey, letters, words, offsets }, theme) : []),
    [solved, dayKey, letters, words, offsets, theme],
  );
}

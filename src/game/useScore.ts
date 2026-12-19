import { useMemo } from 'react';
import { useAppSelector } from '../store';
import { scoreOf } from './score';

/** The open game's score so far. */
export function useScore() {
  const words = useAppSelector((s) => s.game.words);
  const revealed = useAppSelector((s) => s.game.revealed);
  const guesses = useAppSelector((s) => s.game.guesses);
  return useMemo(() => scoreOf(words, revealed, guesses), [words, revealed, guesses]);
}

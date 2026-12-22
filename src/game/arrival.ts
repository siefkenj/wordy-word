import { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '../store';
import { spelled } from '../store/wheelSlice';
import { rowFilled } from './rules';

// A hidden word, once sent, first joins the other words above the grid in the columns it was typed in, then
// its letters move down into its own row: whatever spaces were typed, a hidden word goes to its own columns.

/** How long it sits with the other words, ms. */
export const ARRIVE_HOLD_MS = 550;
/** How long its letters take to move into their row, ms. */
export const ARRIVE_MOVE_MS = 450;

export interface Arrival {
  /** The submission's id. */
  id: number;
  /** The word in the columns it was typed in. */
  typed: string;
  /** The hidden word's row. */
  row: number;
}

export type ArrivalPhase = 'hold' | 'move' | 'done';

/** The hidden word on its way into its row, if one is: sitting above the grid ('hold'), then moving down ('move'). */
export function useArrival(): { arrival: Arrival | null; phase: ArrivalPhase } {
  const sub = useAppSelector((s) => s.wheel.lastSubmission);
  const letters = useAppSelector((s) => s.wheel.letters);
  const words = useAppSelector((s) => s.game.words);
  const offsets = useAppSelector((s) => s.game.offsets);
  const arrival = useMemo(() => {
    if (!sub || sub.verdict !== 'ok') return null;
    // Only a word going into its own row (not a hidden word sent again, with other spaces).
    const row = rowFilled(sub.word, words, offsets);
    return row === -1 ? null : { id: sub.id, typed: spelled(letters, sub.indices), row };
  }, [sub, letters, words, offsets]);

  // One already there when the page (or this part of it) appears has arrived.
  const [state, setState] = useState<{ id: number | null; phase: ArrivalPhase }>(() => ({ id: arrival?.id ?? null, phase: 'done' }));
  if (arrival && arrival.id !== state.id) setState({ id: arrival.id, phase: 'hold' });
  // Another word sent, or another game opened, cuts it short.
  if (!arrival && state.phase !== 'done') setState({ id: null, phase: 'done' });

  useEffect(() => {
    if (state.phase === 'done') return;
    const timer = setTimeout(
      () => setState((s) => ({ ...s, phase: s.phase === 'hold' ? 'move' : 'done' })),
      state.phase === 'hold' ? ARRIVE_HOLD_MS : ARRIVE_MOVE_MS,
    );
    return () => clearTimeout(timer);
  }, [state]);

  return { arrival: state.phase === 'done' ? null : arrival, phase: state.phase };
}

import { createAction } from '@reduxjs/toolkit';
import type { Verdict } from '../game/rules';
import type { GameState } from './gameSlice';

/** A finished word was submitted; both the wheel and the grid respond. */
export const wordSubmitted = createAction<{ word: string; indices: number[]; verdict: Verdict }>('wordSubmitted');

/** A game was opened (another day, other difficulties, or the start): it replaces the grid and resets the wheel. */
export const gameOpened = createAction<GameState>('gameOpened');

import { createAction } from '@reduxjs/toolkit';
import type { Verdict } from '../game/rules';

/** A finished word was submitted; both the wheel and the grid respond. */
export const wordSubmitted = createAction<{ word: string; indices: number[]; verdict: Verdict }>('wordSubmitted');

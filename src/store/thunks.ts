import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import { judge, placeGuess } from '../game/rules';
import type { RootState } from './index';
import { wordSubmitted } from './actions';
import { cleared, isSpace, spelled, swipeCancelled } from './wheelSlice';

type AppThunk = ThunkAction<void, RootState, unknown, UnknownAction>;

/** Check the connected letters as a word and submit them. */
export const submitWord = (): AppThunk => (dispatch, getState) => {
  const { wheel, game } = getState();
  if (!wheel.selected.length) return;
  // Only spaces: nothing to check.
  if (wheel.selected.every((i) => isSpace(wheel.letters, i))) {
    dispatch(cleared());
    return;
  }
  const word = placeGuess(spelled(wheel.letters, wheel.selected), game.words, game.offsets);
  dispatch(wordSubmitted({ word, indices: [...wheel.selected], verdict: judge(word, game.guesses) }));
};

/** The finger lifted: submit the word, unless only one letter was touched. */
export const swipeReleased = (): AppThunk => (dispatch, getState) => {
  const { input, selected, letters } = getState().wheel;
  if (input !== 'swipe') return;
  if (selected.filter((i) => !isSpace(letters, i)).length <= 1) dispatch(swipeCancelled());
  else dispatch(submitWord());
};

/** Enter pressed while typing. */
export const typedWordEntered = (): AppThunk => (dispatch, getState) => {
  if (getState().wheel.input === 'keyboard') dispatch(submitWord());
};

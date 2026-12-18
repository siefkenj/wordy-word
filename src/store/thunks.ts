import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import { judge, placeGuess } from '../game/rules';
import type { RootState } from './index';
import { wordSubmitted } from './actions';
import { cleared, isSpace, spelled, swipeCancelled, swipeEntered } from './wheelSlice';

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

/**
 * The finger lifted over the wheel index `at` (null if over neither a letter nor a space key). Lifting off the
 * letters cancels the word; lifting on a letter the swipe hadn't caught yet adds it first. A single letter is
 * no word, so that cancels too.
 */
export const swipeReleased =
  (at: number | null): AppThunk =>
  (dispatch, getState) => {
    const { input, letters } = getState().wheel;
    if (input !== 'swipe') return;
    if (at === null || isSpace(letters, at)) {
      dispatch(swipeCancelled());
      return;
    }
    if (!getState().wheel.selected.includes(at)) dispatch(swipeEntered(at));
    const { selected } = getState().wheel;
    if (selected.filter((i) => !isSpace(letters, i)).length <= 1) dispatch(swipeCancelled());
    else dispatch(submitWord());
  };

/** Enter pressed while typing. */
export const typedWordEntered = (): AppThunk => (dispatch, getState) => {
  if (getState().wheel.input === 'keyboard') dispatch(submitWord());
};

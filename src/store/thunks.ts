import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import type { Difficulty } from '../game/difficulty';
import { FIRST_DAY } from '../game/puzzle';
import { judge, placeGuess } from '../game/rules';
import { TODAY } from '../game/today';
import type { RootState } from './index';
import { gameOpened, wordSubmitted } from './actions';
import { replayOf, startGame } from './gameSlice';
import { savedGame, savedGamesOf } from './savedGames';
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

/** A difficulty changed: the same day's game at the new difficulties (as saved, if played before). */
export const layoutDifficultyChosen =
  (layout: Difficulty): AppThunk =>
  (dispatch, getState) => {
    const { dayKey, layoutDifficulty, vocabDifficulty } = getState().game;
    if (layout !== layoutDifficulty) dispatch(gameOpened(startGame(dayKey, layout, vocabDifficulty)));
  };

export const vocabDifficultyChosen =
  (vocab: Difficulty): AppThunk =>
  (dispatch, getState) => {
    const { dayKey, layoutDifficulty, vocabDifficulty } = getState().game;
    if (vocab !== vocabDifficulty) dispatch(gameOpened(startGame(dayKey, layoutDifficulty, vocab)));
  };

/** The open game again from the start (Restart or Replay); the play so far stays in History, and is saved with the new play's first word. */
export const replayed = (): AppThunk => (dispatch, getState) => {
  const { game } = getState();
  if (game.guesses.length) dispatch(gameOpened(replayOf(game)));
};

/**
 * Opens another day, from the first day of the game up to today (never a later one). A day already played
 * opens as it was played: at the current difficulties if it was played at them, otherwise the game played
 * there most recently, whose difficulties the sliders then show. A day not played yet starts fresh.
 */
export const dayOpened =
  (day: string): AppThunk =>
  (dispatch, getState) => {
    if (day < FIRST_DAY || day > TODAY || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const { dayKey, layoutDifficulty, vocabDifficulty } = getState().game;
    if (day === dayKey) return;
    const saved = savedGame(day, layoutDifficulty, vocabDifficulty) ?? savedGamesOf(day)[0];
    dispatch(gameOpened(saved ? startGame(day, saved.layout, saved.vocab) : startGame(day, layoutDifficulty, vocabDifficulty)));
  };

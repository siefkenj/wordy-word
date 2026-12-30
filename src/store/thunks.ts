import type { ThunkAction, UnknownAction } from '@reduxjs/toolkit';
import type { Difficulty } from '../game/difficulty';
import { FIRST_DAY } from '../game/puzzle';
import { fullyRevealed, judge, placeGuess } from '../game/rules';
import { TODAY } from '../game/today';
import type { RootState } from './index';
import { gameOpened, wordSubmitted } from './actions';
import { replayOf, startGame } from './gameSlice';
import { savedGame, savedGamesOf } from './savedGames';
import { cleared, isSpace, spelled, swipeCancelled, swipeEntered } from './wheelSlice';

type AppThunk = ThunkAction<void, RootState, unknown, UnknownAction>;

/**
 * Check the connected letters as a word and submit them. If they are refused, the word without some of the
 * letters the swipe only grazed (between the first and the last) is sent instead, if that one is accepted:
 * with the fewest left out, the first found.
 */
export const submitWord = (): AppThunk => (dispatch, getState) => {
  const { wheel, game } = getState();
  // Once the game is won, no more words.
  if (!wheel.selected.length || game.solved) return;
  // Only spaces: nothing to check.
  if (wheel.selected.every((i) => isSpace(wheel.letters, i))) {
    dispatch(cleared());
    return;
  }
  const guess = (indices: number[]) => {
    const word = placeGuess(spelled(wheel.letters, indices), game.words, game.offsets);
    // A guess that exactly fills an already fully-revealed hidden-word row is a repeat; a differently-spaced
    // guess is not — it is another way to play the board.
    const verdict = fullyRevealed(word, game.words, game.offsets, game.revealed) ? ('repeat' as const) : judge(word, game.guesses);
    return { word, indices, verdict };
  };
  const connected = guess([...wheel.selected]);
  const grazed = wheel.selected.slice(1, -1).filter((i) => wheel.grazed.includes(i));
  // Every choice of grazed letters to leave out, fewest first.
  const leftOut = Array.from({ length: 2 ** grazed.length }, (_, set) => grazed.filter((_, k) => set & (1 << k)))
    .filter((out) => out.length > 0)
    .sort((a, b) => a.length - b.length);
  const without = connected.verdict === 'ok' ? undefined : leftOut.map((out) => guess(wheel.selected.filter((i) => !out.includes(i))));
  dispatch(wordSubmitted(without?.find((g) => g.verdict === 'ok') ?? connected));
};

/**
 * The finger lifted near the letters (LetterWheel cancels a swipe let go clearly away from them), over the
 * wheel index `at` (null if over none). Lifting on a letter the swipe hadn't caught yet adds it first. A single
 * letter is no word, so that cancels too.
 */
export const swipeReleased =
  (at: number | null): AppThunk =>
  (dispatch, getState) => {
    const { input, letters } = getState().wheel;
    if (input !== 'swipe') return;
    if (at !== null && !getState().wheel.selected.includes(at)) dispatch(swipeEntered({ index: at, depth: 0 }));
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

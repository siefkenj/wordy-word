import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, useStore } from 'react-redux';
import game, { saveDifficulty, toSaved } from './gameSlice';
import { saveGame } from './savedGames';
import wheel, { saveTheme } from './wheelSlice';

export const store = configureStore({
  reducer: { wheel, game },
});

let savedTheme = store.getState().wheel.theme;
store.subscribe(() => {
  const theme = store.getState().wheel.theme;
  if (theme !== savedTheme) {
    savedTheme = theme;
    saveTheme(theme);
  }
});

let { layoutDifficulty: savedLayout, vocabDifficulty: savedVocab } = store.getState().game;
store.subscribe(() => {
  const { layoutDifficulty, vocabDifficulty } = store.getState().game;
  if (layoutDifficulty !== savedLayout) saveDifficulty('layout', (savedLayout = layoutDifficulty));
  if (vocabDifficulty !== savedVocab) saveDifficulty('vocab', (savedVocab = vocabDifficulty));
});

// Each game is saved after every accepted word (an unplayed day isn't saved, so it stays open to
// updates of the word lists until it is played).
let savedGuesses = store.getState().game.guesses;
store.subscribe(() => {
  const game = store.getState().game;
  if (game.guesses === savedGuesses) return;
  savedGuesses = game.guesses;
  if (game.guesses.length) saveGame(toSaved(game));
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

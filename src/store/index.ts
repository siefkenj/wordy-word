import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, useStore } from 'react-redux';
import game, { saveDifficulty } from './gameSlice';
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

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

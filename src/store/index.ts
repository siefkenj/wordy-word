import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { gameOpened } from './actions';
import game, { saveDifficulty, startGame, toSaved } from './gameSlice';
import { savedGameIn, saveGame, STORAGE_KEY } from './savedGames';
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
// updates of the word lists until it is played). Opening a game (another day or difficulty) isn't
// playing it, so it isn't saved again or marked as the latest played.
let last = store.getState().game;
store.subscribe(() => {
  const game = store.getState().game;
  if (game.guesses === last.guesses) return;
  const sameGame = game.dayKey === last.dayKey && game.layoutDifficulty === last.layoutDifficulty && game.vocabDifficulty === last.vocabDifficulty;
  last = game;
  if (sameGame && game.guesses.length) saveGame(toSaved(game));
});

// The same game played in another tab: take up its words here, so this tab's next word doesn't save over them.
// Only a change to this game's own record counts: this tab can be ahead of it (a restart is saved with its
// first word), and another tab saving some other game mustn't undo that.
window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_KEY) return;
  const { dayKey, layoutDifficulty, vocabDifficulty } = store.getState().game;
  const before = savedGameIn(e.oldValue, dayKey, layoutDifficulty, vocabDifficulty);
  const after = savedGameIn(e.newValue, dayKey, layoutDifficulty, vocabDifficulty);
  if (!after || JSON.stringify(before) === JSON.stringify(after)) return;
  const reopened = startGame(dayKey, layoutDifficulty, vocabDifficulty);
  // Already saved, by the other tab.
  last = reopened;
  store.dispatch(gameOpened(reopened));
});

export type AppStore = typeof store;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

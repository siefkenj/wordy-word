import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { DIFFICULTIES, type Difficulty } from '../game/difficulty';
import { gridOffsets } from '../game/layout';
import { cellsMatched, rowFilled } from '../game/rules';
import type { PuzzleTheme } from '../game/themes';
import { puzzleFor, TODAY } from '../game/today';
import { wordSubmitted } from './actions';

export interface GameState {
  dayKey: string;
  /** How the hidden words are slid across the grid. */
  layoutDifficulty: Difficulty;
  /** How obscure the hidden words are. */
  vocabDifficulty: Difficulty;
  /** The hidden words, one per row. */
  words: string[];
  /** Grid column each hidden word starts in. */
  offsets: number[];
  /** Shared theme of the day's words, if any. */
  theme: PuzzleTheme | null;
  /** revealed[row][col]: which guess (its index in `guesses`) revealed the cell, or null while hidden. */
  revealed: (number | null)[][];
  /** Accepted guesses in order, each with the leading spaces that shifted it. */
  guesses: string[];
  /** Guesses that don't exactly fill a hidden word's row, oldest first, with their leading spaces. */
  others: { id: number; word: string }[];
  /** Cells revealed by the latest word, for the reveal animation. */
  lastReveal: { id: number; cells: [number, number][] } | null;
  solved: boolean;
}

const STORAGE_KEYS = { layout: 'wordy-word:difficulty', vocab: 'wordy-word:vocab' } as const;
type Setting = keyof typeof STORAGE_KEYS;
/** Older ones have scrolled out of sight by then. */
const MAX_OTHERS = 12;

function loadDifficulty(setting: Setting): Difficulty {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS[setting]);
    if ((DIFFICULTIES as readonly string[]).includes(saved ?? '')) return saved as Difficulty;
  } catch {
    // Storage unavailable: use the default.
  }
  return 'regular';
}

export function saveDifficulty(setting: Setting, difficulty: Difficulty) {
  try {
    localStorage.setItem(STORAGE_KEYS[setting], difficulty);
  } catch {
    // Not fatal.
  }
}

function applyGuess(state: GameState, word: string) {
  const fresh = cellsMatched(word, state.words, state.offsets).filter(([r, c]) => state.revealed[r][c] === null);
  for (const [r, c] of fresh) state.revealed[r][c] = state.guesses.length;
  state.guesses.push(word);
  state.solved = state.revealed.every((row) => row.every((g) => g !== null));
  return fresh;
}

/** A fresh game: the day's words for the vocab difficulty, laid out for the layout difficulty. */
function newGame(layoutDifficulty: Difficulty, vocabDifficulty: Difficulty): GameState {
  const puzzle = puzzleFor(vocabDifficulty);
  return {
    dayKey: TODAY,
    layoutDifficulty,
    vocabDifficulty,
    words: puzzle.words,
    offsets: gridOffsets(puzzle.words, layoutDifficulty, TODAY),
    theme: puzzle.theme,
    revealed: puzzle.words.map((w) => w.split('').map(() => null)),
    guesses: [],
    others: [],
    lastReveal: null,
    solved: false,
  };
}

const gameSlice = createSlice({
  name: 'game',
  initialState: () => newGame(loadDifficulty('layout'), loadDifficulty('vocab')),
  reducers: {
    // Either difficulty changes the grid, so changing one starts the game again.
    layoutDifficultyChosen: (state, action: PayloadAction<Difficulty>) =>
      action.payload === state.layoutDifficulty ? state : newGame(action.payload, state.vocabDifficulty),
    vocabDifficultyChosen: (state, action: PayloadAction<Difficulty>) =>
      action.payload === state.vocabDifficulty ? state : newGame(state.layoutDifficulty, action.payload),
  },
  extraReducers: (builder) => {
    builder.addCase(wordSubmitted, (state, action) => {
      const { word, verdict } = action.payload;
      if (verdict !== 'ok') return;
      const cells = applyGuess(state, word);
      const id = (state.lastReveal?.id ?? 0) + 1;
      state.lastReveal = { id, cells };
      if (rowFilled(word, state.words, state.offsets) === -1) state.others = [...state.others, { id, word }].slice(-MAX_OTHERS);
    });
  },
});

export const { layoutDifficultyChosen, vocabDifficultyChosen } = gameSlice.actions;
export default gameSlice.reducer;

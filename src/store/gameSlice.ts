import { createSlice } from '@reduxjs/toolkit';
import { DIFFICULTIES, type Difficulty } from '../game/difficulty';
import { gridOffsets } from '../game/layout';
import { cellsMatched, rowFilled } from '../game/rules';
import type { PuzzleTheme } from '../game/themes';
import { dailyPuzzle } from '../game/puzzle';
import { TODAY } from '../game/today';
import { gameOpened, wordSubmitted } from './actions';
import { savedGame, type SavedGame } from './savedGames';

export interface GameState {
  dayKey: string;
  /** How the hidden words are slid across the grid. */
  layoutDifficulty: Difficulty;
  /** How obscure the hidden words are. */
  vocabDifficulty: Difficulty;
  /** The letters on the wheel. */
  letters: string[];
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
  /** The guesses of each earlier play of this board, oldest first. */
  earlier: string[][];
  /** Guesses that don't exactly fill a hidden word's row, oldest first, with their leading spaces. */
  others: { id: number; word: string }[];
  /** Cells revealed by the latest word, for the reveal animation. */
  lastReveal: { id: number; cells: [number, number][] } | null;
  solved: boolean;
}

const STORAGE_KEYS = { layout: 'wordy-word:difficulty', vocab: 'wordy-word:vocab' } as const;
type Setting = keyof typeof STORAGE_KEYS;

export function loadDifficulty(setting: Setting): Difficulty {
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

type Board = Pick<GameState, 'letters' | 'words' | 'offsets' | 'theme'>;

function emptyGame(day: string, layout: Difficulty, vocab: Difficulty, { letters, words, offsets, theme }: Board): GameState {
  return {
    dayKey: day,
    layoutDifficulty: layout,
    vocabDifficulty: vocab,
    letters,
    words,
    offsets,
    theme,
    revealed: words.map((w) => w.split('').map(() => null)),
    guesses: [],
    earlier: [],
    others: [],
    lastReveal: null,
    solved: false,
  };
}

/** A play of this game's board with these guesses (not judged again: they were accepted). */
export function playedWith(game: GameState, guesses: readonly string[]): GameState {
  const state = emptyGame(game.dayKey, game.layoutDifficulty, game.vocabDifficulty, game);
  guesses.forEach((word, i) => {
    applyGuess(state, word);
    if (rowFilled(word, state.words, state.offsets) === -1) state.others.push({ id: i + 1, word });
  });
  return state;
}

/** A saved game rebuilt as it was: its own board, its earlier plays, and the latest play's guesses. */
function restoredGame(saved: SavedGame): GameState {
  const board = emptyGame(saved.day, saved.layout, saved.vocab, saved);
  return { ...playedWith(board, saved.guesses), earlier: saved.earlier };
}

/** The same board again, unplayed, with the play so far kept among the earlier ones. */
export function replayOf(game: GameState): GameState {
  return { ...playedWith(game, []), earlier: [...game.earlier, game.guesses] };
}

/**
 * The game for a day at these difficulties: as saved, if it was played before; otherwise a fresh one, with
 * the day's words for the vocab difficulty, laid out for the layout difficulty.
 */
export function startGame(day: string, layout: Difficulty, vocab: Difficulty): GameState {
  const saved = savedGame(day, layout, vocab);
  if (saved) return restoredGame(saved);
  const puzzle = dailyPuzzle(day, vocab);
  return emptyGame(day, layout, vocab, {
    letters: puzzle.letters,
    words: puzzle.words,
    offsets: gridOffsets(puzzle.words, layout, day),
    theme: puzzle.theme,
  });
}

/** What the browser keeps of a game (store/index.ts saves it after each word). */
export function toSaved(state: GameState): SavedGame {
  return {
    day: state.dayKey,
    layout: state.layoutDifficulty,
    vocab: state.vocabDifficulty,
    letters: state.letters,
    words: state.words,
    offsets: state.offsets,
    theme: state.theme,
    guesses: state.guesses,
    earlier: state.earlier,
    at: Date.now(),
  };
}

/** Today's game at the saved difficulties, as the page opens. */
export const initialGame = startGame(TODAY, loadDifficulty('layout'), loadDifficulty('vocab'));

const gameSlice = createSlice({
  name: 'game',
  initialState: initialGame,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(gameOpened, (_, action) => action.payload);
    builder.addCase(wordSubmitted, (state, action) => {
      const { word, verdict } = action.payload;
      if (verdict !== 'ok') return;
      const cells = applyGuess(state, word);
      // The guess's number, as a restored game numbers its words, so ids stay unique after a restore.
      const id = state.guesses.length;
      state.lastReveal = { id, cells };
      if (rowFilled(word, state.words, state.offsets) === -1) state.others.push({ id, word });
    });
  },
});

export default gameSlice.reducer;

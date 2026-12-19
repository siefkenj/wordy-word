import { DIFFICULTIES, type Difficulty } from '../game/difficulty';
import type { PuzzleTheme } from '../game/themes';

/**
 * A game as played, kept in the browser. It holds the board itself (letters, hidden words, their columns,
 * theme), not just the date: going back to a day rebuilds the game from this record, so a later update to
 * the word lists or the layout rules can't change a game already played.
 */
export interface SavedGame {
  day: string;
  layout: Difficulty;
  vocab: Difficulty;
  letters: string[];
  words: string[];
  offsets: number[];
  theme: PuzzleTheme | null;
  /** Accepted guesses in order, each with the leading spaces that shifted it. */
  guesses: string[];
  /** The guesses of each earlier play of this board (Replay starts a new one), oldest first. */
  earlier: string[][];
  /** When it was last played (ms since 1970), to pick the latest of a day's games. */
  at: number;
}

/** Every saved game, under one key: { v: 1, games: { "<day>|<layout>|<vocab>": SavedGame } }. */
export const STORAGE_KEY = 'wordy-word:games';
const VERSION = 1;

const keyOf = (day: string, layout: Difficulty, vocab: Difficulty) => `${day}|${layout}|${vocab}`;

const isStrings = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === 'string');
const isDifficulty = (x: unknown): x is Difficulty => (DIFFICULTIES as readonly unknown[]).includes(x);

/** A record that can rebuild its board; anything else (damaged, or from an unknown version) is skipped. */
function isSavedGame(x: unknown): x is SavedGame {
  const g = x as SavedGame;
  return (
    typeof g === 'object' &&
    g !== null &&
    typeof g.day === 'string' &&
    isDifficulty(g.layout) &&
    isDifficulty(g.vocab) &&
    isStrings(g.letters) &&
    isStrings(g.words) &&
    g.words.length > 0 &&
    Array.isArray(g.offsets) &&
    g.offsets.length === g.words.length &&
    g.offsets.every((o) => Number.isInteger(o) && o >= 0) &&
    (g.theme === null || typeof g.theme === 'string') &&
    isStrings(g.guesses) &&
    // Saved before Replay: none.
    (g.earlier === undefined || (Array.isArray(g.earlier) && g.earlier.every(isStrings))) &&
    typeof g.at === 'number'
  );
}

/** Every game in a stored value (by default, what is stored now). */
function readAll(raw: () => string | null = () => localStorage.getItem(STORAGE_KEY)): Record<string, SavedGame> {
  try {
    const stored = JSON.parse(raw() ?? 'null');
    if (stored?.v !== VERSION || typeof stored.games !== 'object' || stored.games === null) return {};
    return Object.fromEntries(
      Object.entries(stored.games as Record<string, unknown>)
        .filter((e): e is [string, SavedGame] => isSavedGame(e[1]))
        .map(([key, g]) => [key, { ...g, earlier: g.earlier ?? [] }]),
    );
  } catch {
    // Storage unavailable or unreadable: nothing saved.
    return {};
  }
}

/** The game saved for this day and these difficulties, if any. */
export function savedGame(day: string, layout: Difficulty, vocab: Difficulty): SavedGame | null {
  return readAll()[keyOf(day, layout, vocab)] ?? null;
}

/** The game for this day and these difficulties in a stored value (as a storage event reports it), if any. */
export function savedGameIn(raw: string | null, day: string, layout: Difficulty, vocab: Difficulty): SavedGame | null {
  return readAll(() => raw)[keyOf(day, layout, vocab)] ?? null;
}

/** The day's saved games, the most recently played first. */
export function savedGamesOf(day: string): SavedGame[] {
  return Object.values(readAll())
    .filter((g) => g.day === day)
    .sort((a, b) => b.at - a.at);
}

/** Every day with a saved game, newest first. */
export function savedDays(): string[] {
  return [...new Set(Object.values(readAll()).map((g) => g.day))].sort().reverse();
}

export function saveGame(game: SavedGame) {
  try {
    const games = readAll();
    games[keyOf(game.day, game.layout, game.vocab)] = game;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: VERSION, games }));
  } catch {
    // Storage full or unavailable: the game goes on, unsaved.
  }
}

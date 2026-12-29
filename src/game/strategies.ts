import { rngFor, type Rng } from '../daily/random';
import { VALID_WORDS, wordFrequency } from './dictionary';
import { MIN_WORD_LENGTH, canSpell } from './puzzle';
import { cellsMatched, placeGuess } from './rules';
import { scoreOf } from './score';

// Two computer players, who race the player's mascot when it is launched. Each plays the day's board once,
// by the game's own rules and scoring, seeded by the date: everyone sees the same scores. One guesses at random;
// the other knows the hidden words. Neither plans for bonus fuel; any they get is by chance.

/** The board a game is played on. */
export interface Board {
  dayKey: string;
  letters: readonly string[];
  words: readonly string[];
  offsets: readonly number[];
}

/** A computer player's game: the words it sent, as placed in the grid, and the fuel it finished with. */
export interface Play {
  guesses: string[];
  fuel: number;
}

/** Gives up after this many words (it never should). */
const MAX_WORDS = 100;

/** A game in progress: which word uncovered each cell, and the words sent, as placed in the grid. */
class Game {
  readonly revealed: (number | null)[][];
  readonly guesses: string[] = [];
  constructor(readonly board: Board) {
    this.revealed = board.words.map((w) => [...w].map(() => null));
  }

  solvedRow = (r: number) => this.revealed[r].every((g) => g !== null);
  get solved() {
    return this.board.words.every((_, r) => this.solvedRow(r));
  }
  get fuel() {
    return scoreOf(this.board.words, this.revealed, this.guesses).fuel;
  }

  /** Where `typed` would go in the grid, or null if it was already sent there. */
  placed(typed: string) {
    const word = placeGuess(typed, this.board.words, this.board.offsets, this.revealed);
    return this.guesses.includes(word) ? null : word;
  }

  /** Sends `typed`; false if it was already sent there. */
  send(typed: string) {
    const word = this.placed(typed);
    if (word === null) return false;
    for (const [r, c] of cellsMatched(word, this.board.words, this.board.offsets)) this.revealed[r][c] ??= this.guesses.length;
    this.guesses.push(word);
    return true;
  }

  /**
   * The spaces to type before `word`: none if an unsolved row of its length starts in the first column (or
   * none is left); otherwise enough to line it up with one.
   */
  spacesFor(word: string, rng: Rng) {
    const { words, offsets } = this.board;
    const open = words.map((_, r) => r).filter((r) => words[r].length === word.length && !this.solvedRow(r));
    if (!open.length || open.some((r) => offsets[r] === 0)) return '';
    const row = open[Math.floor(rng() * open.length)];
    return ' '.repeat(offsets[row]);
  }
}

/** The words of `list` that can be spelled from the board's letters (each letter once). */
function spellable(list: readonly string[], letters: readonly string[]) {
  const pool = new Map<string, number>();
  for (const ch of letters) pool.set(ch, (pool.get(ch) ?? 0) + 1);
  return list.filter((w) => w.length >= MIN_WORD_LENGTH && canSpell(w, pool));
}

/**
 * Random games played each day, and which of their scores (counting from the best) represents random play: the
 * 11th best of 100 ends above zero on about half the days on regular (50%; 87% on easy, 19% on hard). Re-check
 * it when the words a player may spell, or how common they are, change (the random player plays them).
 */
const RANDOM_GAMES = 100;
const RANDOM_RANK = 11;

/**
 * The words in a random order where the more common a word is, the likelier it is to come early: each next word is
 * drawn with a chance in proportion to how often it's used (a word ten times as common, ten times as likely).
 */
function byFrequency(words: readonly string[], rng: Rng): string[] {
  // Efraimidis and Spirakis's weighted shuffle: each word's key is u^(1/weight) for a random u; highest first.
  const keyed = words.map((word) => ({ word, key: Math.log(1 - rng()) / wordFrequency(word) }));
  return keyed.sort((a, b) => b.key - a.key).map((k) => k.word);
}

/** One game sending any word it can spell, the commoner ones likelier first, until the board is solved. */
function randomGame(board: Board, words: readonly string[], rng: Rng): Play {
  const game = new Game(board);
  for (const word of byFrequency(words, rng)) {
    if (game.solved || game.guesses.length >= MAX_WORDS) break;
    game.send(game.spacesFor(word, rng) + word);
  }
  return { guesses: game.guesses, fuel: game.fuel };
}

/** Random play's score for the day: the RANDOM_RANK-th best of RANDOM_GAMES random games, each seeded by the date and its number. */
export function randomPlayer(board: Board): Play {
  return randomGames(board)[RANDOM_RANK - 1];
}

/** The day's RANDOM_GAMES random games, best first (in the order played on a tie). */
export function randomGames(board: Board): Play[] {
  const words = spellable(VALID_WORDS, board.letters);
  const games = Array.from({ length: RANDOM_GAMES }, (_, i) => randomGame(board, words, rngFor('competitor', 'random', board.dayKey, i)));
  return games.sort((a, b) => b.fuel - a.fuel);
}

/**
 * Knows the hidden words, and sends them longest first (rows of the same length in grid order), leaving out any
 * whose row other words have already uncovered.
 */
export function longestFirstPlayer(board: Board): Play {
  const game = new Game(board);
  const order = board.words.map((w, r) => ({ w, r })).sort((a, b) => b.w.length - a.w.length || a.r - b.r);
  for (const { w, r } of order) if (!game.solvedRow(r)) game.send(w);
  return { guesses: game.guesses, fuel: game.fuel };
}

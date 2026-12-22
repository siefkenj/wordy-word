import { rngFor, type Rng } from '../daily/random';
import { ANSWER_WORDS, VALID_WORDS, wordFrequency } from './dictionary';
import { MIN_WORD_LENGTH, canSpell } from './puzzle';
import { cellsMatched, placeGuess } from './rules';
import { scoreOf } from './score';

// Two computer players, who race the player's mascot when it is launched. Each plays the day's board once,
// by the game's own rules and scoring, seeded by the date: everyone sees the same scores. Neither plans for
// bonus fuel; any they get is by chance.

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
    const word = placeGuess(typed, this.board.words, this.board.offsets, this.guesses);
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
   * none is left); otherwise enough to line it up with one, `prefer` if that's one of them.
   */
  spacesFor(word: string, rng: Rng, prefer?: number) {
    const { words, offsets } = this.board;
    const open = words.map((_, r) => r).filter((r) => words[r].length === word.length && !this.solvedRow(r));
    if (!open.length || open.some((r) => offsets[r] === 0)) return '';
    const row = prefer !== undefined && open.includes(prefer) ? prefer : open[Math.floor(rng() * open.length)];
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
 * Works out the hidden words from what the board shows. For each unsolved row it keeps the common words that
 * could still be there: the right length, spelled from the letters, agreeing with every letter uncovered in it
 * and with none ruled out (a letter that went over one of its cells and didn't uncover it isn't there), and not
 * already sent without filling a row. It takes the row with the fewest left (the shorter on a tie), and sends
 * the one sharing the most letters, column by column, with the row's other possibilities.
 */
export function carefulPlayer(board: Board): Play {
  const rng = rngFor('competitor', 'careful', board.dayKey);
  const game = new Game(board);
  const { words, offsets } = board;
  const common = spellable(ANSWER_WORDS, board.letters);
  const every = spellable(VALID_WORDS, board.letters);
  // ruledOut[row][letter position]: letters that aren't there.
  const ruledOut = words.map((w) => [...w].map(() => new Set<string>()));
  // Words sent that didn't fill a row: none of them is hidden.
  const notHidden = new Set<string>();

  const fits = (r: number, w: string) =>
    w.length === words[r].length &&
    !notHidden.has(w) &&
    // A solved row's word is no other row's.
    !words.some((h, k) => k !== r && game.solvedRow(k) && h === w) &&
    [...w].every((ch, c) => {
      const by = game.revealed[r][c];
      return by !== null ? words[r][c] === ch : !ruledOut[r][c].has(ch);
    });
  const possible = (r: number) => {
    const found = common.filter((w) => fits(r, w));
    // The hidden word isn't a common one: any word the game accepts.
    return found.length ? found : every.filter((w) => fits(r, w));
  };

  while (!game.solved && game.guesses.length < MAX_WORDS) {
    const rows = words.map((_, r) => r).filter((r) => !game.solvedRow(r));
    const options = new Map(rows.map((r) => [r, possible(r)]));
    const fewest = Math.min(...rows.map((r) => options.get(r)!.length));
    const tied = rows.filter((r) => options.get(r)!.length === fewest);
    const shortest = Math.min(...tied.map((r) => words[r].length));
    const shortTied = tied.filter((r) => words[r].length === shortest);
    const row = shortTied[Math.floor(rng() * shortTied.length)];

    // The possibility sharing the most letters with the others, column by column.
    const choices = options.get(row)!;
    if (!choices.length) break;
    const shared = (w: string) => choices.reduce((n, other) => n + [...w].filter((ch, c) => other[c] === ch).length, 0);
    const best = Math.max(...choices.map(shared));
    const top = choices.filter((w) => shared(w) === best);
    const word = top[Math.floor(rng() * top.length)];

    const typed = game.spacesFor(word, rng, row) + word;
    const placed = game.placed(typed);
    if (placed === null || !game.send(typed)) {
      notHidden.add(word);
      continue;
    }
    // What it learned: each cell a letter went over and didn't uncover can't be that letter.
    words.forEach((h, r) => {
      for (let col = 0; col < placed.length; col++) {
        const c = col - offsets[r];
        if (c >= 0 && c < h.length && placed[col] !== ' ' && h[c] !== placed[col]) ruledOut[r][c].add(placed[col]);
      }
    });
    if (!words.includes(word)) notHidden.add(word);
  }
  return { guesses: game.guesses, fuel: game.fuel };
}

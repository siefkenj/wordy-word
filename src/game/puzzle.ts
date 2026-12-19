import { rngFor, shuffled } from '../daily/random';
import calendar from './calendar.json';
import { ANSWER_WORDS } from './dictionary';
import type { Difficulty } from './difficulty';
import type { PuzzleTheme } from './themes';

export const LETTER_COUNT = 6;
export const HIDDEN_WORD_COUNT = 6;
export const MIN_WORD_LENGTH = 3;
/** The first day of the game; History goes back no further. */
export const FIRST_DAY: string = calendar.start;

/**
 * Shortest first, then A to Z by character code. Not localeCompare: that follows the player's language
 * (Czech puts CH after H), and the order decides each word's row and column, so it must be the same for everyone.
 */
const byLength = (a: string, b: string) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0);

export interface Puzzle {
  /** The six letters on the wheel. */
  letters: string[];
  /** The hidden words, shortest first. */
  words: string[];
  /** Set when three or more hidden words share a theme. */
  theme: PuzzleTheme | null;
}

function letterCounts(word: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const ch of word) counts.set(ch, (counts.get(ch) ?? 0) + 1);
  return counts;
}

/** Whether `word` can be spelled using each of `pool`'s letters at most once. */
export function canSpell(word: string, pool: Map<string, number>): boolean {
  const used = new Map<string, number>();
  for (const ch of word) {
    const n = (used.get(ch) ?? 0) + 1;
    if (n > (pool.get(ch) ?? 0)) return false;
    used.set(ch, n);
  }
  return true;
}

/** Lengths to aim for after the six-letter word, so the grid has a spread. */
const LENGTH_PLAN = [5, 4, 4, 3, 3];

const DAY_MS = 86_400_000;
const dayNumber = (dayKey: string) => Date.UTC(+dayKey.slice(0, 4), +dayKey.slice(5, 7) - 1, +dayKey.slice(8, 10)) / DAY_MS;

/** Splits off a trailing #THEME from a calendar line's words. */
function wordsAndTheme(words: string[]): { words: string[]; theme: PuzzleTheme | null } {
  const theme = words[words.length - 1]?.startsWith('#') ? (words.pop()!.slice(1).toLowerCase() as PuzzleTheme) : null;
  return { words, theme };
}

/**
 * The day's puzzle for a vocab difficulty. Dates covered by the hand-reviewed calendar
 * (scripts/build-calendar.mjs) use it: the letters are the same at every level, and easy
 * and hard have their own hidden words. Any other date falls back to generating a puzzle
 * from the date, the same at every level.
 */
export function dailyPuzzle(dayKey: string, vocab: Difficulty): Puzzle {
  const day = dayNumber(dayKey) - dayNumber(calendar.start);
  const line = calendar.days[day];
  if (!line) return generatedPuzzle(dayKey);
  const [letters, ...rest] = line.split(' ');
  const regular = wordsAndTheme(rest);
  const change = vocab === 'easy' ? calendar.easy[day] : vocab === 'hard' ? calendar.hard[day] : undefined;
  if (change === undefined) return { letters: letters.split(''), ...regular };
  // Easy and hard are stored as changes to the regular words: +ADDED -REMOVED #THEME.
  const parts = change.split(' ');
  const removed = parts.filter((x) => x.startsWith('-')).map((x) => x.slice(1));
  const added = parts.filter((x) => x.startsWith('+')).map((x) => x.slice(1));
  const words = [...regular.words.filter((w) => !removed.includes(w)), ...added].sort(byLength);
  const theme = (parts.find((x) => x.startsWith('#'))?.slice(1).toLowerCase() as PuzzleTheme | undefined) ?? null;
  return { letters: letters.split(''), words, theme };
}

/**
 * Fallback for dates outside the calendar: a common six-letter word gives
 * the letters, and the hidden words are other common words spelled from
 * them. Seeded by the date, so everyone gets the same puzzle on the same day.
 */
export function generatedPuzzle(dayKey: string): Puzzle {
  const rng = rngFor('puzzle', dayKey);
  const roots = shuffled(ANSWER_WORDS.filter((w) => w.length === LETTER_COUNT), rng);

  for (const root of roots) {
    const pool = letterCounts(root);
    const candidates = shuffled(
      ANSWER_WORDS.filter((w) => w !== root && w.length >= MIN_WORD_LENGTH && canSpell(w, pool)),
      rng,
    );
    if (candidates.length < HIDDEN_WORD_COUNT - 1) continue;

    const words = [root];
    for (const len of LENGTH_PLAN) {
      const pick = candidates.find((w) => w.length === len && !words.includes(w));
      if (pick) words.push(pick);
    }
    // Fill any gaps with whatever is left.
    for (const w of candidates) {
      if (words.length >= HIDDEN_WORD_COUNT) break;
      if (!words.includes(w)) words.push(w);
    }

    let letters = shuffled(root.split(''), rng);
    // Don't hand the six-letter word over already spelled out.
    for (let tries = 0; tries < 5 && letters.join('') === root; tries++) letters = shuffled(letters, rng);

    return { letters, words: words.sort(byLength), theme: null };
  }
  throw new Error(`No puzzle could be made for ${dayKey}`);
}

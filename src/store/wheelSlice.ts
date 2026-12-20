import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { rngFor, shuffled } from '../daily/random';
import { GRID_WIDTH } from '../game/layout';
import type { Verdict } from '../game/rules';
import { TODAY } from '../game/today';
import { gameOpened, wordSubmitted } from './actions';
import { initialGame } from './gameSlice';

export const THEME_IDS = ['lightning', 'hearts', 'plant', 'animal', 'mineral', 'fire', 'water', 'frost'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

const THEME_STORAGE_KEY = 'wordy-word:theme';

/** Blank keys beside the wheel; spaces before a word shift it right in the grid. */
export const SPACE_COUNT = 3;
/** Wheel indices from the letter count up are the space keys. */
export const spaceIndices = (letters: readonly string[]) => Array.from({ length: SPACE_COUNT }, (_, k) => letters.length + k);
export const isSpace = (letters: readonly string[], index: number) => index >= letters.length;

/**
 * A swipe that never gets nearer a letter's middle than this (a fraction of its radius) only grazes it, as a
 * curve between two letters does to the one between them. A grazed letter is left out if the word is refused
 * with it, and grazing the letter before the last doesn't count as going back to it.
 */
export const GRAZE = 0.5;

/** Spaces only lead the word, and the word must fit the grid (its spaces needn't: see spelled). */
function canAdd(state: WheelState, index: number): boolean {
  if (state.selected.includes(index)) return false;
  if (isSpace(state.letters, index)) return state.selected.every((i) => isSpace(state.letters, i));
  return state.selected.filter((i) => !isSpace(state.letters, i)).length < GRID_WIDTH;
}

/**
 * The guess as typed: a space for each leading space key, then the letters. A word too long to fit the grid
 * after its spaces keeps only the spaces that leave it room.
 */
export function spelled(letters: readonly string[], selected: readonly number[]): string {
  const word = selected.filter((i) => !isSpace(letters, i)).map((i) => letters[i]);
  const spaces = Math.min(selected.length - word.length, GRID_WIDTH - word.length);
  return ' '.repeat(spaces) + word.join('');
}

export interface Submission {
  id: number;
  word: string;
  /** Wheel indices (letters and spaces) in the order they were connected. */
  indices: number[];
  verdict: Verdict;
}

export interface WheelState {
  dayKey: string;
  /** The day's letters; a letter's index never changes. */
  letters: string[];
  /** order[position] = letter index. Position 0 is at the top, going clockwise. */
  order: number[];
  shuffleCount: number;
  /** Wheel indices connected so far, in order: any spaces first, then letters. */
  selected: number[];
  /** Selected letters the swipe has only grazed so far (see GRAZE). */
  grazed: number[];
  /** How the current word is being entered. */
  input: 'none' | 'swipe' | 'keyboard';
  /** Look of the cords, sparkles and colours. */
  theme: ThemeId;
  lastSubmission: Submission | null;
  /** Bumped whenever an input is refused (e.g. typing a letter not on the wheel). */
  rejectCount: number;
}

/** The day's theme, picked at random from the date: everyone gets the same one on the same day. */
export function themeOfDay(dayKey: string): ThemeId {
  return THEME_IDS[Math.floor(rngFor('theme', dayKey)() * THEME_IDS.length)];
}

/** A theme picked in the settings lasts for the rest of that day; the next day starts with its own. */
function loadTheme(): ThemeId {
  try {
    const saved = JSON.parse(localStorage.getItem(THEME_STORAGE_KEY) ?? 'null');
    if (saved?.day === TODAY && (THEME_IDS as readonly string[]).includes(saved.theme)) return saved.theme;
  } catch {
    // Storage unavailable (private mode etc.) or an older format: the day's own theme.
  }
  return themeOfDay(TODAY);
}

export function saveTheme(theme: ThemeId) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ day: TODAY, theme }));
  } catch {
    // Not fatal.
  }
}

function initialState(): WheelState {
  const letters = initialGame.letters;
  return {
    dayKey: initialGame.dayKey,
    letters,
    order: letters.map((_, i) => i),
    shuffleCount: 0,
    selected: [],
    grazed: [],
    input: 'none',
    theme: loadTheme(),
    lastSubmission: null,
    rejectCount: 0,
  };
}

const wheelSlice = createSlice({
  name: 'wheel',
  initialState,
  reducers: {
    swipeStarted(state, action: PayloadAction<number>) {
      state.selected = [action.payload];
      state.grazed = [];
      state.input = 'swipe';
    },
    /**
     * The swipe is over a letter, `depth` from its middle (a fraction of its radius): connect it, or undo the
     * last one when backtracking. Short of GRAZE the letter is only grazed: it is connected, but marked, and
     * grazing the one before the last isn't backtracking. Going to a letter it had only grazed earlier
     * connects it there instead.
     */
    swipeEntered(state, action: PayloadAction<{ index: number; depth: number }>) {
      if (state.input !== 'swipe') return;
      const { index, depth } = action.payload;
      const sel = state.selected;
      const deep = depth <= GRAZE;
      const at = sel.indexOf(index);
      if (at === -1) {
        if (!canAdd(state, index)) return;
        sel.push(index);
        if (!deep) state.grazed.push(index);
      } else if (!deep) {
        return;
      } else if (at === sel.length - 2) {
        const undone = sel.pop();
        state.grazed = state.grazed.filter((i) => i !== undone);
      } else if (state.grazed.includes(index)) {
        state.grazed = state.grazed.filter((i) => i !== index);
        if (at !== sel.length - 1) sel.push(...sel.splice(at, 1));
      }
    },
    /** A swipe let go on a single letter: nothing to submit. */
    swipeCancelled(state) {
      if (state.input !== 'swipe') return;
      state.selected = [];
      state.grazed = [];
      state.input = 'none';
    },
    letterTyped(state, action: PayloadAction<string>) {
      if (state.input === 'swipe') return;
      const ch = action.payload.toUpperCase();
      // With repeated letters, take the first free one going clockwise from the top.
      const idx = state.order.find((i) => state.letters[i] === ch && canAdd(state, i));
      if (idx === undefined) {
        state.rejectCount++;
        return;
      }
      state.selected.push(idx);
      state.input = 'keyboard';
    },
    spaceTyped(state) {
      if (state.input === 'swipe') return;
      const idx = spaceIndices(state.letters).find((i) => canAdd(state, i));
      if (idx === undefined) {
        state.rejectCount++;
        return;
      }
      state.selected.push(idx);
      state.input = 'keyboard';
    },
    backspaced(state) {
      if (state.input !== 'keyboard') return;
      state.selected.pop();
      if (state.selected.length === 0) state.input = 'none';
    },
    cleared(state) {
      if (state.input === 'swipe') return;
      state.selected = [];
      state.input = 'none';
    },
    shuffled(state) {
      if (state.input === 'swipe') return;
      const before = state.order.join();
      let next = state.order;
      // Seeded so the shuffle sequence is reproducible; retry until it actually moves.
      for (let attempt = 0; attempt < 6 && next.join() === before; attempt++) {
        state.shuffleCount++;
        next = shuffled(state.order, rngFor('shuffle', state.dayKey, state.shuffleCount));
      }
      state.order = next;
    },
    themeChosen(state, action: PayloadAction<ThemeId>) {
      state.theme = action.payload;
    },
  },
  extraReducers: (builder) => {
    // Another game's letters, in their starting order, with nothing selected.
    builder.addCase(gameOpened, (state, action) => {
      state.dayKey = action.payload.dayKey;
      state.letters = action.payload.letters;
      state.order = action.payload.letters.map((_, i) => i);
      state.shuffleCount = 0;
      state.selected = [];
      state.grazed = [];
      state.input = 'none';
      state.lastSubmission = null;
    });
    builder.addCase(wordSubmitted, (state, action) => {
      const { word, indices, verdict } = action.payload;
      state.lastSubmission = { id: (state.lastSubmission?.id ?? 0) + 1, word, indices, verdict };
      if (verdict !== 'ok') state.rejectCount++;
      state.selected = [];
      state.grazed = [];
      state.input = 'none';
    });
  },
});

export const {
  swipeStarted,
  swipeEntered,
  swipeCancelled,
  letterTyped,
  spaceTyped,
  backspaced,
  cleared,
  shuffled: lettersShuffled,
  themeChosen,
} = wheelSlice.actions;

export default wheelSlice.reducer;

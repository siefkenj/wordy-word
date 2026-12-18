/** Levels shared by the layout and vocab difficulty sliders. */
export const DIFFICULTIES = ['easy', 'regular', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  easy: 'Easy',
  regular: 'Regular',
  hard: 'Hard',
};

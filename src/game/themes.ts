/** Word themes a day's puzzle can have (matching scripts/review/themes/*.txt). */
export const PUZZLE_THEME_NAMES = {
  animals: 'Animals',
  plants: 'Plants',
  food: 'Food & drink',
  body: 'The body',
  clothing: 'Clothing',
  music: 'Music',
  sport: 'Sport & games',
  sky: 'Weather & sky',
  water: 'Water',
  minerals: 'Gems & metals',
  colours: 'Colours',
  feelings: 'Feelings',
  home: 'Home',
  travel: 'Travel',
  family: 'Family',
  tools: 'Tools',
} as const;

export type PuzzleTheme = keyof typeof PUZZLE_THEME_NAMES;

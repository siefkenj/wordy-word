import type { ThemeId } from '../store/wheelSlice';

/** A theme's background picture: its two pieces and the colour between them (scripts/build-backgrounds.py). */
export const backgroundFiles = (theme: ThemeId) =>
  ['left.webp', 'right.webp', 'fill.png'].map((part) => `${import.meta.env.BASE_URL}backgrounds/${theme}-${part}`);

import type { ThemeId } from '../store/wheelSlice';

/**
 * Each theme's mascot (the character in its background picture) as a small silhouette, drawn in a 100 × 100
 * box facing right: its shapes in one colour, and its eyes.
 */
export interface Mascot {
  /** Who it is, for the launch's label. */
  name: string;
  color: string;
  /** SVG path data, each filled on its own (so overlapping shapes never cut holes in each other). */
  shapes: string[];
  /** Eyes: [x, y, radius]. */
  eyes: [number, number, number][];
}

/** A circle as SVG path data. */
const circle = (cx: number, cy: number, r: number) => `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 Z`;

export const MASCOTS: Record<ThemeId, Mascot> = {
  // The little dragon on the storm cloud: a big head with horns, a bat wing raised, spikes down its back, its
  // tail ending in a spade.
  lightning: {
    name: 'Dragon',
    color: '#b59cff',
    shapes: [
      'M50,50 L30,5 C27,13 21,16 14,13 C15,20 11,26 4,28 C10,33 12,40 8,46 C19,43 31,46 43,57 Z',
      'M40,74 C30,81 18,85 10,79 C6,75 6,69 10,66 L3,61 L14,59 L15,66 C15,72 23,73 34,67 Z',
      'M44,46 C48,40 60,40 66,46 C72,54 72,70 64,78 C56,84 44,82 38,74 C32,64 36,52 44,46 Z',
      'M46,78 L44,92 C44,96 52,96 52,92 L54,80 Z',
      'M58,78 L60,92 C60,96 68,96 68,92 L66,76 Z',
      'M64,57 L76,60 L74,65 L62,63 Z',
      'M54,31 C54,17 66,10 76,12 C84,13 88,18 90,24 C95,25 98,29 97,33 C96,37 91,38 86,38 C82,43 74,46 66,45 C58,44 54,39 54,31 Z',
      'M61,16 C57,9 54,5 51,3 C58,4 65,8 68,13 Z',
      'M72,12 C71,7 73,3 75,0 C78,4 78,9 77,13 Z',
      'M54,36 L47,33 L53,42 Z',
      'M46,45 L39,45 L44,51 Z',
    ],
    eyes: [[79, 24, 3.2]],
  },
  // The bunny: long ears, a round tail, sitting up.
  hearts: {
    name: 'Bunny',
    color: '#ffe3ee',
    shapes: [
      circle(46, 66, 19),
      circle(26, 70, 7),
      circle(62, 42, 14),
      'M53,32 C47,16 47,4 53,2 C59,4 60,18 60,30 Z',
      'M64,30 C66,14 72,4 77,6 C81,10 75,22 69,32 Z',
      'M34,82 C28,92 44,94 52,86 Z',
      'M58,58 C64,60 68,66 66,72 C62,72 58,68 56,64 Z',
    ],
    eyes: [[67, 40, 2.4]],
  },
  // The fairy: flowing hair, a leaf skirt, two pairs of leaf wings, one arm reaching ahead.
  plant: {
    name: 'Fairy',
    color: '#a8f08a',
    shapes: [
      'M56,34 C40,8 20,6 16,13 C20,26 40,34 56,37 Z',
      'M56,39 C38,40 24,52 27,59 C38,60 50,50 57,41 Z',
      circle(61, 22, 9),
      'M51,21 C48,8 64,5 70,13 C72,19 69,20 66,18 C63,28 51,34 46,30 Z',
      'M56,30 L65,30 L63,46 L54,46 Z',
      'M50,44 L69,44 L77,63 L63,56 L59,67 L53,56 L41,62 Z',
      'M55,60 L50,84 L54,85 L60,62 Z',
      'M61,60 L67,81 L71,80 L64,59 Z',
      'M62,33 L81,26 L82,30 L63,38 Z',
      'M56,34 L42,43 L44,46 L58,38 Z',
    ],
    eyes: [[64, 21, 2]],
  },
  // The fox in the forest, little and round: a big head with big ears, on all fours, its fluffy tail curling up
  // behind (unlike the snow fox, who sits).
  animal: {
    name: 'Fox',
    color: '#ffa25e',
    shapes: [
      'M36,58 C20,64 4,56 3,40 C2,28 12,22 18,28 C16,40 24,48 38,48 Z',
      'M30,58 C30,48 40,44 54,45 C65,46 70,53 68,62 C66,70 57,73 47,73 C37,73 30,67 30,58 Z',
      'M34,66 L33,81 C33,85 40,85 40,81 L41,68 Z',
      'M44,69 L44,83 C44,87 51,87 51,83 L51,69 Z',
      'M56,68 L57,83 C57,87 64,87 64,83 L63,67 Z',
      circle(70, 38, 17),
      'M58,30 C55,20 55,11 58,5 C64,9 69,16 71,23 Z',
      'M73,22 C76,13 81,7 87,5 C88,12 87,20 84,27 Z',
      'M82,38 C88,38 94,41 97,45 C94,50 87,51 81,50 Z',
      'M56,44 L51,52 L60,49 Z',
    ],
    eyes: [[76, 34, 3.6]],
  },
  // The crystal creature: a round rock with crystals growing from its top, big fists in front.
  mineral: {
    name: 'Crystal',
    color: '#c39bff',
    shapes: [
      'M20,80 C14,56 26,34 50,32 C74,34 86,56 80,80 C70,92 30,92 20,80 Z',
      'M28,44 L22,18 L38,36 Z',
      'M39,36 L42,6 L51,34 Z',
      'M52,34 L64,10 L63,39 Z',
      'M66,42 L84,22 L76,48 Z',
      circle(27, 84, 11),
      circle(73, 84, 11),
    ],
    eyes: [
      [41, 56, 4.2],
      [60, 56, 4.2],
    ],
  },
  // The phoenix: wings of flame spread up, a crest, flame feathers for a tail.
  fire: {
    name: 'Phoenix',
    color: '#ffb44d',
    shapes: [
      'M50,40 C62,40 66,56 58,66 C54,72 46,72 42,66 C36,56 40,42 50,40 Z',
      circle(58, 32, 9),
      'M66,29 L76,33 L66,37 Z',
      'M53,26 C49,20 50,15 53,19 C53,13 57,12 57,18 C59,14 63,15 61,26 Z',
      'M47,50 C34,44 18,30 4,12 L18,20 L16,6 L28,21 L30,8 L38,29 C42,36 46,40 50,44 Z',
      'M56,48 C68,40 82,28 96,10 L84,20 L88,5 L74,21 L74,7 L64,30 C60,36 58,40 54,44 Z',
      'M45,66 C40,80 30,88 22,97 C34,92 40,88 44,84 C44,90 46,96 50,100 C52,92 54,86 56,80 C60,88 68,92 78,96 C66,86 60,78 56,66 Z',
    ],
    eyes: [[60, 30, 2.2]],
  },
  // The sea turtle: a domed shell, its head up ahead, flippers out.
  water: {
    name: 'Turtle',
    color: '#7fe3a8',
    shapes: [
      'M14,60 C14,30 76,28 76,60 C64,66 26,66 14,60 Z',
      'M68,52 C72,46 76,42 80,40 L84,50 C80,52 76,56 72,60 Z',
      circle(85, 43, 10),
      'M58,60 C70,62 86,72 86,82 C78,82 64,74 54,64 Z',
      'M26,60 C20,68 10,74 4,72 C6,66 14,60 22,57 Z',
      'M16,57 L5,60 L16,63 Z',
    ],
    eyes: [[89, 40, 2.4]],
  },
  // The snow fox: sitting, small round ears, its tail curled round in front of its feet.
  frost: {
    name: 'Snow fox',
    color: '#e8f4ff',
    shapes: [
      'M38,92 C28,70 32,48 50,42 C64,40 70,60 68,92 Z',
      'M50,46 C46,32 54,24 64,24 C72,22 78,24 80,30 C86,33 92,36 95,40 C90,44 82,45 76,46 C70,50 58,52 50,46 Z',
      'M58,28 C56,18 60,12 66,16 C68,20 68,24 66,27 Z',
      'M70,25 C72,16 78,13 81,18 C82,22 80,26 77,29 Z',
      'M30,90 C24,78 30,68 40,72 C42,80 56,88 76,86 C90,84 96,90 88,95 C70,100 40,100 30,90 Z',
    ],
    eyes: [[76, 32, 2.4]],
  },
};

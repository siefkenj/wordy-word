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
  // A small dragon on the storm clouds: bat wing raised, horns, a spade on its tail.
  lightning: {
    name: 'Dragon',
    color: '#b59cff',
    shapes: [
      'M28,70 C28,52 52,48 62,58 C68,66 64,80 50,82 C40,84 28,80 28,70 Z',
      'M56,60 C60,46 62,38 66,32 C70,26 80,24 86,28 L97,33 C96,37 90,39 84,40 C78,42 74,46 70,56 Z',
      'M69,29 L62,13 L74,25 Z',
      'M76,27 L77,11 L82,25 Z',
      'M42,58 L22,14 L34,24 L38,10 L46,24 L54,16 L58,52 Z',
      'M30,74 C18,82 8,76 8,66 L2,62 L10,58 L12,64 C14,70 22,72 30,68 Z',
      'M40,78 L37,94 L46,94 L49,80 Z',
      'M54,78 L57,94 L65,94 L61,76 Z',
    ],
    eyes: [[82, 32, 2.6]],
  },
  // The bunny cupid: long ears, a feathered wing, a bow and a heart-tipped arrow.
  hearts: {
    name: 'Bunny',
    color: '#ffe3ee',
    shapes: [
      circle(46, 64, 18),
      circle(60, 42, 14),
      'M51,32 C45,16 45,4 51,2 C57,4 58,18 58,30 Z',
      'M62,30 C64,14 70,4 75,6 C79,10 73,22 67,32 Z',
      'M34,54 C20,38 6,38 2,46 C9,48 5,54 13,57 C9,62 14,66 22,63 C20,70 29,71 35,64 Z',
      'M30,78 C24,88 38,92 46,84 Z',
      'M80,36 C97,50 97,74 80,88 L77,85 C91,72 91,52 77,39 Z',
      'M56,61 L90,61 L90,64 L56,64 Z',
      'M88,56 C88,52 93,52 94,56 C95,52 100,52 100,56 C100,60 94,64 94,66 C94,64 88,60 88,56 Z',
    ],
    eyes: [[64, 40, 2.4]],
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
  // The fox in the tree: sitting, pointed ears, its bushy tail swept round behind.
  animal: {
    name: 'Fox',
    color: '#ffa25e',
    shapes: [
      'M40,88 C14,94 2,74 8,56 C12,44 24,42 28,52 C26,64 32,78 46,82 Z',
      'M38,92 C30,70 34,48 50,42 C62,40 68,60 66,92 Z',
      'M50,46 C46,32 54,24 60,24 L59,9 L69,21 C72,20 75,21 77,23 L87,12 L85,29 C89,33 94,36 97,39 C92,43 84,45 76,45 C70,49 58,51 50,46 Z',
    ],
    eyes: [[76, 31, 2.4]],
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

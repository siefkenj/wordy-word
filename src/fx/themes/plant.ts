import { ribbonTheme } from './ribbonTheme';
import { pick, radial, rand } from './types';

const LEAF = '#6fd35a';
const SPRING = '#a6ef6e';
const VINE = '#3f8f35';
const PETALS = ['#ff9ad5', '#ffd1ec', '#c9a6ff'];
const POLLEN = '#ffe27a';

export const plant = ribbonTheme({
  id: 'plant',
  label: 'Plant',
  palette: { accent: SPRING, accent2: POLLEN, deep: '#2f6b2a', bg: ['#07160d', '#10261a', '#1f4a2a'] },
  ribbon: {
    wave: { amp: 7, wavelength: 70, speed: 1.4 },
    glow: [
      { width: 18, alpha: 0.07, color: SPRING, heavy: true },
      { width: 9, alpha: 0.12, color: SPRING },
    ],
    core: [
      { width: 5, alpha: 1, color: VINE },
      { width: 1.6, alpha: 0.7, color: SPRING },
    ],
  },
  // A vine: leaves sprouting to alternate sides, with the odd flower.
  stamps: {
    cycle: [
      { sprite: 'leaf', color: LEAF, size: 24 },
      { sprite: 'leaf', color: SPRING, size: 21 },
      { sprite: 'leaf', color: LEAF, size: 23 },
      { sprite: 'flower', color: PETALS[0], size: 26 },
      { sprite: 'leaf', color: SPRING, size: 20 },
      { sprite: 'leaf', color: LEAF, size: 24 },
      { sprite: 'leaf', color: SPRING, size: 22 },
      { sprite: 'flower', color: PETALS[2], size: 24 },
    ],
    spacing: 17,
    orient: 'across',
    side: 8,
    sway: 0.22,
  },
  tip: { sprite: 'flower', color: PETALS[1], size: 34 },
  emitters: [
    {
      rate: 0.025,
      make: (at) => ({
        sprite: 'leaf', color: pick([LEAF, SPRING]), blend: 'source-over', ...at,
        vx: rand(-25, 25), vy: rand(10, 40), ay: 25, drag: 1.2,
        size: rand(9, 15), life: rand(1.4, 2.4), rot: rand(0, 6), spin: rand(-2.5, 2.5),
      }),
    },
    { rate: 0.05, make: (at) => ({ sprite: 'star', color: POLLEN, ...at, vx: rand(-10, 10), vy: rand(-25, -5), size: rand(6, 13), life: rand(0.7, 1.4), twinkle: 0.6 }) },
  ],
  burst: {
    flash: SPRING,
    ring: '#d6ffb0',
    pieces: [
      {
        count: 10,
        make: (_, s) => ({
          sprite: 'flower', color: pick(PETALS), blend: 'source-over', ...radial(70 * s, 200 * s),
          ay: 60, drag: 2.4, size: rand(12, 22), life: rand(0.9, 1.5), spin: rand(-3, 3),
        }),
      },
      {
        count: 10,
        make: (_, s) => ({
          sprite: 'leaf', color: pick([LEAF, SPRING]), blend: 'source-over', ...radial(90 * s, 260 * s),
          ay: 90, drag: 2.6, size: rand(10, 18), life: rand(0.9, 1.6), rot: rand(0, 6), spin: rand(-4, 4),
        }),
      },
      { count: 10, make: (_, s) => ({ sprite: 'star', color: POLLEN, ...radial(40 * s, 200 * s), drag: 3, size: rand(8, 18), life: rand(0.5, 1), twinkle: 0.6 }) },
    ],
  },
});

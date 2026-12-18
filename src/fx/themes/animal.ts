import { ELK_GALLOP } from '../sprites';
import { ribbonTheme } from './ribbonTheme';
import { pick, radial, rand } from './types';

const AMBER = '#ffb45e';
const CREAM = '#ffe6bf';
const DUST = '#d9a46a';

export const animal = ribbonTheme({
  id: 'animal',
  label: 'Animal',
  palette: { accent: AMBER, accent2: CREAM, deep: '#8a4b1c', bg: ['#140c06', '#26170c', '#4a2d14'] },
  // A glowing trail with a herd of little elk galloping along it.
  ribbon: {
    glow: [
      { width: 26, alpha: 0.07, color: AMBER, heavy: true },
      { width: 10, alpha: 0.15, color: AMBER },
      { width: 2.5, alpha: 0.4, color: CREAM },
    ],
  },
  stamps: {
    cycle: [
      { sprite: 'elk0', color: CREAM, size: 60 },
      { sprite: 'elk0', color: '#ffd59a', size: 52 },
      { sprite: 'elk0', color: CREAM, size: 56 },
    ],
    frames: { sprites: ELK_GALLOP, fps: 20 },
    spacing: 85,
    speed: 115,
    orient: 'run',
    lift: 19,
    fadeEnds: 22,
  },
  tip: { sprite: 'star', color: CREAM, size: 34 },
  emitters: [
    // Dust kicked up along the trail.
    { rate: 0.05, make: (at) => ({ sprite: 'glow', color: DUST, ...at, vx: rand(-25, 25), vy: rand(-35, -10), ay: 30, drag: 1.5, size: rand(5, 10), grow: 1.8, life: rand(0.5, 0.9) }) },
    { rate: 0.02, make: (at) => ({ sprite: 'star', color: AMBER, ...at, size: rand(8, 15), life: rand(0.4, 0.9), twinkle: 0.6 }) },
  ],
  burst: {
    flash: AMBER,
    ring: CREAM,
    pieces: [
      // Elk leaping out in an arc.
      {
        count: 2.5,
        make: () => {
          const vx = rand(70, 150) * (Math.random() < 0.5 ? -1 : 1);
          return {
            sprite: pick(['elk1', 'elk2', 'elk6'] as const), color: CREAM, blend: 'source-over',
            vx, vy: rand(-280, -190), ay: 620, flip: vx < 0, rot: (vx < 0 ? 0.3 : -0.3),
            spin: vx < 0 ? -0.6 : 0.6, size: rand(44, 54), life: rand(0.8, 1),
          };
        },
      },
      { count: 12, make: (_, s) => ({ sprite: 'glow', color: DUST, ...radial(50 * s, 170 * s), ay: 60, drag: 2.5, size: rand(8, 14), grow: 2, life: rand(0.5, 0.9) }) },
      { count: 12, make: (_, s) => ({ sprite: 'star', color: pick([CREAM, AMBER]), ...radial(60 * s, 260 * s), drag: 3, size: rand(10, 22), life: rand(0.5, 1), twinkle: 0.6 }) },
    ],
  },
});

import type { StampSpec } from './ribbonTheme';
import { ribbonTheme } from './ribbonTheme';
import { pick, radial, rand } from './types';

const AMETHYST = '#a45cff';
const BERYL = '#62dcff';

// Each stone in the cut it's best known for, in its own colour.
const STONES: StampSpec[] = [
  { sprite: 'diamond', color: '#eef8ff', size: 42 },
  { sprite: 'oval', color: '#ff2a4f', size: 39 }, // ruby
  { sprite: 'emerald-cut', color: '#19c46e', size: 42 }, // emerald
  { sprite: 'pear', color: AMETHYST, size: 41 }, // amethyst
  { sprite: 'opal', color: '#5a6fb0', size: 42 }, // black opal
  { sprite: 'trillion', color: '#ffb21f', size: 41 }, // citrine
  { sprite: 'crystal', color: '#f3eaff', size: 48 }, // quartz points
  { sprite: 'cushion', color: '#2a62ff', size: 39 }, // sapphire
  { sprite: 'turquoise', color: '#2fd0bd', size: 41 },
  { sprite: 'marquise', color: BERYL, size: 42 }, // aquamarine
  { sprite: 'princess', color: '#ff9ccf', size: 36 }, // morganite
  { sprite: 'brilliant', color: '#9be22d', size: 38 }, // peridot
  { sprite: 'crystal', color: '#b07cff', size: 46 }, // amethyst cluster
];
const GLINTS = ['#ffffff', '#ff9ccf', BERYL, '#ffe27a', '#c9a6ff'];

export const mineral = ribbonTheme({
  id: 'mineral',
  label: 'Mineral',
  palette: { accent: '#c59bff', accent2: BERYL, deep: '#4b2a8f', bg: ['#0a0a18', '#161630', '#2b2b55'] },
  // A fine glinting chain strung with gemstones.
  ribbon: {
    glow: [
      { width: 22, alpha: 0.06, color: '#c59bff', heavy: true },
      { width: 8, alpha: 0.16, color: BERYL },
      { width: 2.5, alpha: 0.55, color: '#e8fffa' },
      { width: 1, alpha: 1, color: '#ffffff' },
    ],
  },
  stamps: {
    cycle: STONES,
    spacing: 44,
    speed: 30,
    sway: 0.3,
    pulse: 0.06,
  },
  tip: { sprite: 'diamond', color: '#eef8ff', size: 36 },
  emitters: [
    // Glints of light catching the stones.
    { rate: 0.07, make: (at) => ({ sprite: 'star', color: pick(GLINTS), ...at, size: rand(8, 20), life: rand(0.3, 0.7), twinkle: 0.8, spin: rand(-2, 2) }) },
    {
      rate: 0.012,
      make: (at) => {
        const stone = pick(STONES);
        return { sprite: stone.sprite, color: stone.color, blend: 'source-over', ...at, vx: rand(-30, 30), vy: rand(-40, 0), ay: 260, size: rand(14, 20), life: rand(0.6, 1), spin: rand(-5, 5) };
      },
    },
  ],
  burst: {
    flash: '#c59bff',
    ring: BERYL,
    pieces: [
      // A spray of mixed stones flung out and tumbling down.
      {
        count: 12,
        make: (_, s) => {
          const stone = pick(STONES);
          return {
            sprite: stone.sprite, color: stone.color, blend: 'source-over', ...radial(120 * s, 320 * s),
            ay: 420, drag: 1.4, size: rand(18, 30), life: rand(0.8, 1.3), spin: rand(-7, 7),
          };
        },
      },
      { count: 12, make: (_, s) => ({ sprite: 'star', color: pick(GLINTS), ...radial(40 * s, 220 * s), drag: 3, size: rand(12, 26), life: rand(0.4, 0.9), twinkle: 0.8, spin: rand(-3, 3) }) },
    ],
  },
});

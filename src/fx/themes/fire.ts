import { ribbonTheme } from './ribbonTheme';
import { pick, radial, rand } from './types';

const FLAME = '#ff8a2a';
const BLAZE = '#ffb347';
const GOLD = '#ffe066';
const EMBERS = [FLAME, BLAZE, GOLD, '#ff5a1f'];

export const fire = ribbonTheme({
  id: 'fire',
  label: 'Fire',
  palette: { accent: BLAZE, accent2: GOLD, deep: '#9c2a0a', bg: ['#160810', '#2f1327', '#5c1e3a'] },
  ribbon: {
    wave: { amp: 4, wavelength: 40, speed: 14 },
    glow: [
      { width: 30, alpha: 0.07, color: FLAME, heavy: true },
      { width: 14, alpha: 0.18, color: FLAME },
      { width: 6, alpha: 0.5, color: BLAZE },
      { width: 2, alpha: 0.9, color: '#fff3c4' },
    ],
  },
  stamps: {
    cycle: [
      { sprite: 'flame', color: FLAME, size: 28 },
      { sprite: 'flame', color: BLAZE, size: 22 },
      { sprite: 'flame', color: '#ff5a1f', size: 25 },
    ],
    spacing: 16,
    speed: 60,
    blend: 'lighter',
    sway: 0.18,
    pulse: 0.35,
  },
  tip: { sprite: 'flame', color: FLAME, size: 40 },
  emitters: [
    // Embers rising on the heat.
    {
      rate: 0.12,
      make: (at) => ({
        sprite: 'glow', color: pick(EMBERS), ...at, vx: rand(-25, 25), vy: rand(-110, -50), ay: -60, drag: 1.2,
        size: rand(5, 11), grow: 0.4, life: rand(0.6, 1.2), twinkle: 0.4,
      }),
    },
  ],
  burst: {
    flash: BLAZE,
    ring: GOLD,
    pieces: [
      { count: 30, make: (_, s) => ({ sprite: 'glow', color: pick(EMBERS), ...radial(100 * s, 380 * s), ay: -160, drag: 2.6, size: rand(6, 14), grow: 0.3, life: rand(0.6, 1.2), twinkle: 0.4 }) },
      { count: 6, make: (_, s) => ({ sprite: 'flame', color: pick([FLAME, BLAZE]), ...radial(40 * s, 120 * s), ay: -200, drag: 2, size: rand(22, 34), grow: 0.3, life: rand(0.5, 0.8) }) },
    ],
  },
});

import { ribbonTheme } from './ribbonTheme';
import { pick, radial, rand } from './types';

const ICE = '#cfefff';
const SKY = '#8fd3ff';
const WHITE = '#ffffff';

export const frost = ribbonTheme({
  id: 'frost',
  label: 'Frost',
  palette: { accent: ICE, accent2: SKY, deep: '#3a6f99', bg: ['#08121c', '#10243a', '#1f3f5f'] },
  ribbon: {
    wave: { amp: 1.5, wavelength: 26, speed: 0 },
    glow: [
      { width: 22, alpha: 0.06, color: SKY, heavy: true },
      { width: 9, alpha: 0.16, color: ICE },
      { width: 3, alpha: 0.7, color: WHITE },
    ],
  },
  stamps: {
    cycle: [
      { sprite: 'snowflake', color: ICE, size: 24 },
      { sprite: 'snowflake', color: SKY, size: 16 },
    ],
    spacing: 28,
    speed: 22,
    spin: 1.2,
    pulse: 0.1,
  },
  tip: { sprite: 'snowflake', color: WHITE, size: 34 },
  emitters: [
    // Drifting snow.
    {
      rate: 0.04,
      make: (at) => ({
        sprite: 'snowflake', color: pick([ICE, WHITE]), ...at,
        vx: rand(-15, 15), vy: rand(15, 45), drag: 0.5, size: rand(6, 12), life: rand(1.2, 2.2), rot: rand(0, 6), spin: rand(-1.5, 1.5),
      }),
    },
    { rate: 0.05, make: (at) => ({ sprite: 'star', color: pick([ICE, SKY, WHITE]), ...at, size: rand(8, 16), life: rand(0.3, 0.7), twinkle: 0.8 }) },
  ],
  burst: {
    flash: ICE,
    ring: WHITE,
    pieces: [
      { count: 12, make: (_, s) => ({ sprite: 'snowflake', color: pick([ICE, SKY, WHITE]), ...radial(70 * s, 240 * s), ay: 40, drag: 2.4, size: rand(12, 24), life: rand(0.9, 1.5), spin: rand(-3, 3) }) },
      { count: 14, make: (_, s) => ({ sprite: 'star', color: pick([ICE, WHITE]), ...radial(40 * s, 240 * s), drag: 3, size: rand(10, 24), life: rand(0.4, 0.9), twinkle: 0.8 }) },
    ],
  },
});

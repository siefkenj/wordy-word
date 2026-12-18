import { ribbonTheme } from './ribbonTheme';
import { pick, radial, rand } from './types';

const PINK = '#ff6fb5';
const ROSE = '#ff3d8b';
const BLUSH = '#ffc2e0';
const GOLD = '#ffd36e';
const HEART_COLORS = [PINK, PINK, ROSE, BLUSH];
const STAR_COLORS = [GOLD, BLUSH, '#ffffff'];

export const hearts = ribbonTheme({
  id: 'hearts',
  label: 'Hearts',
  palette: { accent: PINK, accent2: GOLD, deep: '#8f1b56', bg: ['#1a0820', '#2e0d2e', '#5a1d4e'] },
  ribbon: {
    wave: { amp: 6, wavelength: 110, speed: 5 },
    glow: [
      { width: 22, alpha: 0.06, color: PINK, heavy: true },
      { width: 11, alpha: 0.15, color: PINK },
      { width: 4, alpha: 0.5, color: BLUSH },
      { width: 1.5, alpha: 0.85, color: '#fff0f7' },
    ],
  },
  stamps: { cycle: [{ sprite: 'heart', color: PINK, size: 30 }], spacing: 34, speed: 48, sway: 0.25, pulse: 0.2 },
  tip: { sprite: 'heart', color: ROSE, size: 36 },
  emitters: [
    {
      rate: 0.035,
      make: (at) => ({
        sprite: 'heart', color: pick(HEART_COLORS), blend: 'source-over', ...at,
        vx: rand(-18, 18), vy: rand(-55, -20), ay: -12, drag: 0.6,
        size: rand(8, 15), grow: 0.6, life: rand(0.9, 1.6), spin: rand(-1.2, 1.2),
      }),
    },
    { rate: 0.06, make: (at) => ({ sprite: 'star', color: pick(STAR_COLORS), ...at, vy: rand(-20, 0), size: rand(8, 18), life: rand(0.5, 1), twinkle: 0.7 }) },
  ],
  burst: {
    flash: PINK,
    ring: BLUSH,
    pieces: [
      {
        count: 12,
        make: (_, s) => ({
          sprite: 'heart', color: pick(HEART_COLORS), blend: 'source-over', ...radial(80 * s, 240 * s),
          ay: -50, drag: 2.2, size: rand(14, 28), grow: 0.7, life: rand(0.8, 1.4), spin: rand(-2, 2),
        }),
      },
      { count: 16, make: (_, s) => ({ sprite: 'star', color: pick(STAR_COLORS), ...radial(60 * s, 260 * s), drag: 3, size: rand(10, 24), life: rand(0.5, 1.1), twinkle: 0.7, spin: rand(-3, 3) }) },
    ],
  },
});

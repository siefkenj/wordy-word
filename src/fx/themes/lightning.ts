import { mulberry32 } from '../../daily/random';
import { sprite } from '../sprites';
import { forEachSegment, pick, radial, rand, spawnCount, strokeGlow, type Pt, type Theme } from './types';

const CORE = '#f4fdff';
const CYAN = '#6ef3ff';
const VIOLET = '#a98bff';
const SPARK_COLORS = [CORE, CYAN, CYAN, VIOLET];

/** How many new bolt shapes a second; the drawing morphs smoothly between them. */
const STRIKES_PER_SECOND = 9;

const seedFor = (a: number, b: number) => (Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b)) >>> 0;

/**
 * Jagged path from a to b by midpoint displacement. Each "strike" is a random
 * shape; at time t the bolt is a smooth blend of the current strike and the
 * next, so it crackles continuously at any frame rate instead of snapping.
 */
function bolt(a: Pt, b: Pt, seed: number, t: number, roughness: number): Pt[] {
  const phase = t * STRIKES_PER_SECOND;
  const n = Math.floor(phase);
  const f = phase - n;
  const mix = f * f * (3 - 2 * f);
  // Blending two random values shrinks them; this keeps the jaggedness constant.
  const norm = 1 / Math.hypot(mix, 1 - mix);
  const from = mulberry32(seedFor(seed, n));
  const to = mulberry32(seedFor(seed, n + 1));

  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const depth = Math.max(2, Math.min(6, Math.ceil(Math.log2(len / 6))));
  let pts = [a, b];
  let offset = len * roughness;
  for (let d = 0; d < depth; d++) {
    const next: Pt[] = [pts[0]];
    for (let i = 0; i + 1 < pts.length; i++) {
      const p = pts[i];
      const q = pts[i + 1];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const l = Math.hypot(dx, dy) || 1;
      const shift = ((from() * 2 - 1) * (1 - mix) + (to() * 2 - 1) * mix) * norm * offset;
      next.push({ x: (p.x + q.x) / 2 - (dy / l) * shift, y: (p.y + q.y) / 2 + (dx / l) * shift }, q);
    }
    pts = next;
    offset *= 0.55;
  }
  return pts;
}

export const lightning: Theme = {
  id: 'lightning',
  label: 'Lightning',
  palette: { accent: CYAN, accent2: VIOLET, deep: '#1b5d8f', bg: ['#0d0822', '#1a0d38', '#3b1d6e'] },

  drawCords(ctx, pts, t, looseEnd, q) {
    ctx.globalCompositeOperation = 'lighter';
    forEachSegment(pts, (a, b, len, i) => {
      const flicker = 0.8 + 0.2 * Math.sin(t * 31 + i) * Math.sin(t * 17 + i * 2);

      // A fainter violet strand wrapping the main bolt.
      strokeGlow(ctx, bolt(a, b, i * 3 + 1, t, 0.2), [
        { width: 10, alpha: 0.09 * flicker, color: VIOLET, heavy: true },
        { width: 2.5, alpha: 0.4 * flicker, color: VIOLET },
      ], q.lite);

      const main = bolt(a, b, i * 3, t, 0.13);
      strokeGlow(ctx, main, [
        { width: 36, alpha: 0.06 * flicker, color: CYAN, heavy: true },
        { width: 18, alpha: 0.14 * flicker, color: CYAN },
        { width: 7, alpha: 0.38 * flicker, color: CYAN },
        { width: 2.4, alpha: 0.95, color: CORE },
      ], q.lite);

      // Forks: each one belongs to a strike and fades in and out over it.
      if (len > 50) {
        const phase = t * STRIKES_PER_SECOND;
        const strike = Math.floor(phase);
        const rng = mulberry32(seedFor(i * 3 + 2, strike));
        const fade = Math.sin(Math.PI * (phase - strike));
        for (let f = Math.floor(rng() * 3); f > 0; f--) {
          const from = main[Math.floor((0.2 + rng() * 0.6) * (main.length - 1))];
          const angle = Math.atan2(b.y - a.y, b.x - a.x) + (rng() < 0.5 ? -1 : 1) * (0.35 + rng() * 0.6);
          const reach = len * (0.12 + rng() * 0.22);
          const to = { x: from.x + Math.cos(angle) * reach, y: from.y + Math.sin(angle) * reach };
          strokeGlow(ctx, bolt(from, to, strike * 5 + f, t, 0.25), [
            { width: 8, alpha: 0.08 * fade, color: CYAN, heavy: true },
            { width: 1.4, alpha: 0.7 * fade, color: CORE },
          ], q.lite);
        }
      }
    });

    if (looseEnd && pts.length >= 2) {
      const tip = pts[pts.length - 1];
      ctx.globalAlpha = 0.75 + 0.2 * Math.sin(t * 30);
      const s = 46;
      ctx.drawImage(sprite('glow', CYAN), tip.x - s / 2, tip.y - s / 2, s, s);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = 'source-over';
  },

  emitAlong(ps, pts, dt) {
    forEachSegment(pts, (a, b, len) => {
      for (let n = spawnCount(len * dt * 0.1 * ps.density); n > 0; n--) {
        const u = Math.random();
        const x = a.x + (b.x - a.x) * u + rand(-6, 6);
        const y = a.y + (b.y - a.y) * u + rand(-6, 6);
        if (Math.random() < 0.22) {
          ps.spawn({ sprite: 'star', color: pick(SPARK_COLORS), x, y, size: rand(10, 20), life: rand(0.35, 0.7), twinkle: 0.5, spin: rand(-2, 2) });
        } else {
          ps.spawn({
            kind: 'streak', color: pick(SPARK_COLORS), x, y, ...radial(40, 170),
            ay: 140, drag: 2.5, size: rand(1.2, 2), life: rand(0.25, 0.6),
          });
        }
      }
    });
  },

  burst(ps, at, strength) {
    ps.spawn({ sprite: 'glow', color: CYAN, x: at.x, y: at.y, size: 110 * strength, grow: 1.3, life: 0.28 });
    ps.spawn({ kind: 'ring', color: CYAN, x: at.x, y: at.y, size: 20, grow: 1 + 4 * strength, life: 0.45 });
    for (let i = Math.round(28 * strength * ps.density); i > 0; i--) {
      ps.spawn({
        kind: 'streak', color: pick(SPARK_COLORS), x: at.x, y: at.y, ...radial(160 * strength, 480 * strength),
        ay: 220, drag: 3.2, size: rand(1.4, 2.6), life: rand(0.35, 0.8),
      });
    }
    for (let i = Math.round(6 * strength * ps.density); i > 0; i--) {
      const dir = rand(0, Math.PI * 2);
      const dist = rand(20, 60) * strength;
      ps.spawn({
        sprite: 'star', color: pick(SPARK_COLORS), x: at.x + Math.cos(dir) * dist, y: at.y + Math.sin(dir) * dist,
        size: rand(14, 30), life: rand(0.4, 0.8), twinkle: 0.6, spin: rand(-3, 3),
      });
    }
  },
};

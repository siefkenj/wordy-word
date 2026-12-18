// The common recipe behind most themes: a glowing ribbon between letters,
// sprites ("stamps") placed along it, particles shed from it, and a burst
// recipe. Each theme file is then mostly settings.

import type { ThemeId } from '../../store/wheelSlice';
import type { Particle } from '../particles';
import { sprite, type SpriteKind } from '../sprites';
import { forEachSegment, rand, spawnCount, strokeGlow, type GlowPass, type Palette, type Pt, type Theme } from './types';

export interface StampSpec {
  sprite: SpriteKind;
  color: string;
  size: number;
}

export interface StampConfig {
  /** Sprites repeated in turn along the cord. */
  cycle: StampSpec[];
  spacing: number;
  /** px/s the stamps travel along the cord; 0 leaves them in place. */
  speed?: number;
  /**
   * upright: as drawn. along: pointing the way the cord runs. across: pointing
   * out to alternate sides. run: upright-ish, mirrored to face the way it travels.
   */
  orient?: 'upright' | 'along' | 'across' | 'run';
  /** Animate each stamp through these sprites (replacing the cycle's sprite). */
  frames?: { sprites: SpriteKind[]; fps: number };
  /** Raise stamps this far above the cord (negative hangs them below), px. */
  lift?: number;
  /** Fade stamps in and out over this many px at the ends of the cord. */
  fadeEnds?: number;
  /** Push stamps this far off the cord, alternating sides. */
  side?: number;
  /** Radians of gentle rocking. */
  sway?: number;
  /** Constant rotation, rad/s. */
  spin?: number;
  /** Fractional size throb. */
  pulse?: number;
  /** Footprint mode: stamps appear one after another from the start and fade behind. */
  walk?: { speed: number; fade: number };
  blend?: GlobalCompositeOperation;
}

export interface RibbonConfig {
  /** Sideways wave; amplitude tapers to zero at both letters. */
  wave?: { amp: number; wavelength: number; speed: number };
  /** Additive glow strokes. */
  glow: GlowPass[];
  /** Solid strokes painted over the glow. */
  core?: GlowPass[];
}

export interface Emitter {
  /** Particles per px of cord per second at full quality. */
  rate: number;
  make(at: Pt): Partial<Particle>;
}

export interface BurstConfig {
  flash?: string;
  ring?: string;
  pieces: { count: number; make(at: Pt, strength: number): Partial<Particle> }[];
}

export interface RibbonThemeConfig {
  id: ThemeId;
  label: string;
  palette: Palette;
  ribbon: RibbonConfig;
  stamps?: StampConfig;
  /** Sprite following the finger while swiping. */
  tip?: StampSpec;
  emitters: Emitter[];
  burst: BurstConfig;
}

interface Segment {
  path: Pt[];
  len: number;
}

function wavePath(a: Pt, b: Pt, len: number, t: number, wave: RibbonConfig['wave']): Pt[] {
  if (!wave || wave.amp === 0) return [a, b];
  const n = Math.max(2, Math.ceil(len / 8));
  const nx = -(b.y - a.y) / len;
  const ny = (b.x - a.x) / len;
  const waves = Math.max(1, len / wave.wavelength);
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const off = Math.sin(u * Math.PI * 2 * waves - t * wave.speed) * wave.amp * Math.sin(Math.PI * u);
    pts.push({ x: a.x + (b.x - a.x) * u + nx * off, y: a.y + (b.y - a.y) * u + ny * off });
  }
  return pts;
}

/** Point and direction a fraction u of the way along a polyline (evenly spaced points). */
function sample(path: Pt[], u: number): { x: number; y: number; angle: number } {
  const f = u * (path.length - 1);
  const i = Math.min(path.length - 2, Math.floor(f));
  const k = f - i;
  const p = path[i];
  const q = path[i + 1];
  return { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, angle: Math.atan2(q.y - p.y, q.x - p.x) };
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

function drawStamps(ctx: CanvasRenderingContext2D, segs: Segment[], total: number, t: number, s: StampConfig) {
  ctx.globalCompositeOperation = s.blend ?? 'source-over';
  const travel = t * (s.speed ?? 0);
  const walkHead = s.walk ? mod(t * s.walk.speed, total + s.walk.fade) : 0;
  let start = 0;
  for (const seg of segs) {
    // Stamps sit at whole multiples of `spacing` (shifted by travel) along the whole cord,
    // so they flow continuously across letters.
    for (let d = mod(travel - start, s.spacing); d < seg.len; d += s.spacing) {
      const along = start + d;
      const k = Math.round((along - travel) / s.spacing);
      let alpha = 1;
      if (s.fadeEnds) alpha = Math.min(1, along / s.fadeEnds, (total - along) / s.fadeEnds);
      if (alpha <= 0.02) continue;
      if (s.walk) {
        const behind = walkHead - along;
        if (behind < 0) continue;
        alpha = 1 - behind / s.walk.fade;
        if (alpha <= 0.02) continue;
      }
      const spec = s.cycle[mod(k, s.cycle.length)];
      const side = mod(k, 2) ? 1 : -1;
      const p = sample(seg.path, d / seg.len);
      let x = p.x;
      let y = p.y;
      if (s.side) {
        x -= Math.sin(p.angle) * s.side * side;
        y += Math.cos(p.angle) * s.side * side;
      }
      let rot = 0;
      let facing = 1;
      if (s.orient === 'run') {
        facing = Math.cos(p.angle) < 0 ? -1 : 1;
        rot = Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(p.angle), Math.abs(Math.cos(p.angle)))));
      } else if (s.orient === 'along') rot = p.angle + Math.PI / 2;
      else if (s.orient === 'across') rot = p.angle + (side > 0 ? Math.PI : 0);
      if (s.sway) rot += s.sway * Math.sin(t * 2.5 + k * 1.7);
      if (s.spin) rot += s.spin * t + k;
      const size = spec.size * (1 + (s.pulse ?? 0) * Math.sin(t * 7 - along * 0.12));

      const kind = s.frames ? s.frames.sprites[mod(Math.floor(t * s.frames.fps) + k * 3, s.frames.sprites.length)] : spec.sprite;

      ctx.globalAlpha = alpha;
      ctx.save();
      ctx.translate(x, y);
      if (facing < 0) ctx.scale(-1, 1);
      ctx.rotate(rot);
      ctx.drawImage(sprite(kind, spec.color), -size / 2, -size / 2 - (s.lift ?? 0), size, size);
      ctx.restore();
    }
    start += seg.len;
  }
  ctx.globalAlpha = 1;
}

export function ribbonTheme(c: RibbonThemeConfig): Theme {
  return {
    id: c.id,
    label: c.label,
    palette: c.palette,

    drawCords(ctx, pts, t, looseEnd, q) {
      const segs: Segment[] = [];
      forEachSegment(pts, (a, b, len) => segs.push({ path: wavePath(a, b, len, t, c.ribbon.wave), len }));
      const total = segs.reduce((sum, seg) => sum + seg.len, 0);

      ctx.globalCompositeOperation = 'lighter';
      for (const seg of segs) strokeGlow(ctx, seg.path, c.ribbon.glow, q.lite);
      if (c.ribbon.core) {
        ctx.globalCompositeOperation = 'source-over';
        for (const seg of segs) strokeGlow(ctx, seg.path, c.ribbon.core, q.lite);
      }
      if (c.stamps && total > 0) drawStamps(ctx, segs, total, t, c.stamps);

      if (looseEnd && c.tip && pts.length >= 2) {
        const tip = pts[pts.length - 1];
        const size = c.tip.size * (1 + 0.15 * Math.sin(t * 9));
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(sprite(c.tip.sprite, c.tip.color), tip.x - size / 2, tip.y - size / 2, size, size);
      }
      ctx.globalCompositeOperation = 'source-over';
    },

    emitAlong(ps, pts, dt) {
      forEachSegment(pts, (a, b, len) => {
        for (const e of c.emitters) {
          for (let n = spawnCount(len * dt * e.rate * ps.density); n > 0; n--) {
            const u = Math.random();
            ps.spawn(e.make({ x: a.x + (b.x - a.x) * u + rand(-5, 5), y: a.y + (b.y - a.y) * u + rand(-5, 5) }));
          }
        }
      });
    },

    burst(ps, at, strength) {
      const { flash, ring, pieces } = c.burst;
      if (flash) ps.spawn({ sprite: 'glow', color: flash, x: at.x, y: at.y, size: 105 * strength, grow: 1.3, life: 0.3 });
      if (ring) ps.spawn({ kind: 'ring', color: ring, x: at.x, y: at.y, size: 20, grow: 1 + 3.8 * strength, life: 0.5 });
      for (const piece of pieces) {
        for (let n = Math.round(piece.count * strength * ps.density); n > 0; n--) {
          ps.spawn({ x: at.x, y: at.y, ...piece.make(at, strength) });
        }
      }
    },
  };
}

import type { ThemeId } from '../../store/wheelSlice';
import type { ParticleSystem } from '../particles';
import type { FxQuality } from '../quality';
import { rgba } from '../sprites';

export interface Pt {
  x: number;
  y: number;
}

export interface Palette {
  /** Main glow colour: selected letters, halos, word tiles. Keep it light; letters sit on it in dark ink. */
  accent: string;
  accent2: string;
  /** Darker partner of accent for the edge of selected letters. */
  deep: string;
  /** Background gradient, top / middle / glow. */
  bg: [string, string, string];
}

/**
 * A look for the game: colours, the cords joining connected letters, and the
 * sparkles. Most themes are built with ribbonTheme(); add one by writing a
 * file in this folder and listing it in ./index.ts.
 */
export interface Theme {
  id: ThemeId;
  label: string;
  palette: Palette;
  /**
   * Draw the cord through `pts`. When `looseEnd` is true the last point is
   * the finger/mouse rather than a letter. `track` says which cord it is (see CordTrack).
   */
  drawCords(ctx: CanvasRenderingContext2D, pts: Pt[], t: number, looseEnd: boolean, q: FxQuality, track: CordTrack): void;
  /** Ambient particles shed along the cord, called every frame. Scale counts by ps.density. */
  emitAlong(ps: ParticleSystem, pts: Pt[], dt: number, track: CordTrack): void;
  /** One-off burst, e.g. when a letter is connected (strength ~0.6) or a word submitted (~1.2). */
  burst(ps: ParticleSystem, at: Pt, strength: number): void;
}

/**
 * Which cord is drawn: 'word' joins the letters being swiped; 'loop 0', 'loop 1' are the win screen's closed
 * loops, and 'launch <n>' a launched mascot's trail, with no letters along them. A theme that keeps a cord's
 * state between frames keeps it per track.
 */
export type CordTrack = 'word' | `loop ${number}` | `launch ${number}`;

export interface GlowPass {
  width: number;
  alpha: number;
  color: string;
  /** Wide, pixel-hungry pass that lower quality levels skip. */
  heavy?: boolean;
}

/** Stroke a polyline several times, wide and faint to thin and bright, for a bloom look. */
export function strokeGlow(ctx: CanvasRenderingContext2D, pts: Pt[], passes: GlowPass[], lite = false) {
  if (pts.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  for (const pass of passes) {
    if (lite && pass.heavy) continue;
    ctx.strokeStyle = rgba(pass.color, pass.alpha);
    ctx.lineWidth = pass.width;
    ctx.stroke();
  }
}

/** Calls fn(a, b, length, index) for each cord segment. */
export function forEachSegment(pts: Pt[], fn: (a: Pt, b: Pt, len: number, index: number) => void) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > 1) fn(a, b, len, i);
  }
}

export const rand = (min: number, max: number) => min + Math.random() * (max - min);
export const pick = <T>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

/** Random velocity in a random direction. */
export function radial(minSpeed: number, maxSpeed: number) {
  const dir = rand(0, Math.PI * 2);
  const speed = rand(minSpeed, maxSpeed);
  return { vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed };
}

/** Turns an expected (fractional) count into a whole number of spawns this frame. */
export function spawnCount(expected: number) {
  const whole = Math.floor(expected);
  return whole + (Math.random() < expected - whole ? 1 : 0);
}

import type { ThemeId } from '../store/wheelSlice';
import { MASCOTS } from './mascots';
import type { ParticleSystem } from './particles';
import type { FxQuality } from './quality';
import { sprite } from './sprites';
import { THEMES } from './themes';
import type { Pt } from './themes/types';

// Once the game is won, the theme's mascot can be launched up the screen on the fuel left: the more fuel, the
// bigger the launch. It rides its theme's cord as a trail, with the theme's bursts. Several can fly at once
// (each a Racer), so a race between mascots can be added later.

/** How big a launch the fuel left gives. */
export type LaunchTier = 'gentle' | 'steady' | 'boost' | 'epic';

/** Under 5 fuel a gentle float, over 8 an extra burst on the way up, over 10 everything. */
export const tierOf = (fuel: number): LaunchTier => (fuel < 5 ? 'gentle' : fuel > 10 ? 'epic' : fuel > 8 ? 'boost' : 'steady');

interface Profile {
  /** ms on the ground before lift-off (it pops in, and for a big launch gathers itself). */
  charge: number;
  /** ms from lift-off to leaving the top of the screen. */
  flight: number;
  /** ms of its path behind it drawn as its trail. */
  trail: number;
  /** The burst's strength at lift-off. */
  liftoff: number;
  /** Bursts on the way up: [share of the flight's time, strength]. */
  bursts: [number, number][];
  /** Sideways sway, px, and how many times it sways on the way up. */
  sway: number;
  sways: number;
  /** Whether lift-off and the bursts shake the screen. */
  shake: boolean;
  /** Share of the climb done by a share of the flight's time. */
  climb: (u: number) => number;
}

const PROFILES: Record<LaunchTier, Profile> = {
  // Floats up, swaying, with a short trail.
  gentle: { charge: 350, flight: 4200, trail: 450, liftoff: 0.35, bursts: [], sway: 12, sways: 2, shake: false, climb: (u) => u ** 1.25 },
  // A clean launch, speeding up all the way.
  steady: { charge: 400, flight: 2500, trail: 700, liftoff: 0.8, bursts: [], sway: 4, sways: 1, shake: false, climb: (u) => u * u },
  // As steady, and halfway up a second burst kicks it on faster.
  boost: {
    charge: 450,
    flight: 2300,
    trail: 800,
    liftoff: 1,
    bursts: [[0.5, 1.7]],
    sway: 3,
    sways: 1,
    shake: false,
    climb: (u) => (u < 0.5 ? 0.25 * (u / 0.5) ** 2 : 0.25 + 0.75 * ((u - 0.5) / 0.5) ** 1.1),
  },
  // Gathers itself shaking, blasts off shaking the screen, bursts three times and once more as it leaves.
  epic: {
    charge: 1000,
    flight: 1700,
    trail: 1100,
    liftoff: 2.2,
    bursts: [
      [0.3, 1.6],
      [0.6, 1.8],
      [0.97, 2.4],
    ],
    sway: 2,
    sways: 1,
    shake: true,
    climb: (u) => u ** 1.7,
  },
};

/** The mascot's height on screen, px. */
const SIZE = 64;
/** How far below its middle the trail starts, px. */
const TAIL = SIZE * 0.4;
/** How far past the top of the screen it climbs, px. */
const OVER_TOP = SIZE * 2;

interface Racer {
  /** Names its trail's track, so themes keep each trail's state apart. */
  id: number;
  theme: ThemeId;
  tier: LaunchTier;
  from: Pt;
  start: number;
  /** Bursts already set off (lift-off counts as one), and the last ms a gathering spark was. */
  fired: number;
  lastSpark: number;
  /** Whether it and its trail have left the screen. */
  gone: boolean;
  done: () => void;
}

const racers: Racer[] = [];
let nextId = 0;
/** Set by FxCanvas: makes room for the launch on the whole screen and starts drawing. */
export const launchHooks = { wake: () => {} };

/** Whether anything is in flight. */
export const racing = () => racers.length > 0;

/** Launches the theme's mascot from `from` (screen px) on `fuel`; done once it and its trail have left. */
export function launch(theme: ThemeId, fuel: number, from: Pt): Promise<void> {
  return new Promise((done) => {
    racers.push({ id: nextId++, theme, tier: tierOf(fuel), from, start: performance.now(), fired: 0, lastSpark: 0, gone: false, done });
    launchHooks.wake();
  });
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shakes the page (not with reduced motion). */
function shake() {
  if (reducedMotion()) return;
  document.body.classList.remove('launch-shake');
  // Restart the animation.
  void document.body.offsetWidth;
  document.body.classList.add('launch-shake');
}

/** Where a racer is `ms` after it was launched, with its scale (popping in) and tilt. */
function placeAt(r: Racer, ms: number) {
  const p = PROFILES[r.tier];
  if (ms < p.charge) {
    const k = Math.min(1, ms / 250);
    // Pops in with a little overshoot; a big launch trembles harder as it gathers itself.
    const scale = k < 1 ? 1 + 0.25 * Math.sin(k * Math.PI) - (1 - k) : 1;
    const tremble = r.tier === 'epic' ? (ms / p.charge) * 2.5 : 0;
    return { x: r.from.x + (Math.random() - 0.5) * tremble * 2, y: r.from.y, scale, tilt: 0 };
  }
  const u = Math.min(1, (ms - p.charge) / p.flight);
  const swayAt = (v: number) => p.sway * Math.sin(v * Math.PI * 2 * p.sways);
  return {
    x: r.from.x + swayAt(u),
    y: r.from.y - p.climb(u) * (r.from.y + OVER_TOP),
    scale: 1,
    tilt: (swayAt(Math.min(1, u + 0.02)) - swayAt(u)) * 0.06,
  };
}

/**
 * Moves and draws everything in flight at `now`: trails on `back`, mascots on `front` (after the sparkles).
 * Returns whether anything is left.
 */
export function drawRacers(
  back: CanvasRenderingContext2D,
  front: CanvasRenderingContext2D,
  ps: ParticleSystem,
  q: FxQuality,
  now: number,
  dt: number,
) {
  const t = now / 1000;
  for (const r of racers) {
    const theme = THEMES[r.theme];
    const p = PROFILES[r.tier];
    const ms = now - r.start;
    const at = placeAt(r, ms);

    // Gathering itself: sparks round it.
    if (r.tier === 'epic' && ms < p.charge && ms - r.lastSpark > 160) {
      r.lastSpark = ms;
      theme.burst(ps, { x: at.x, y: at.y + TAIL }, 0.35);
    }
    // Lift-off, then the bursts on the way up.
    if (r.fired === 0 && ms >= p.charge) {
      r.fired = 1;
      theme.burst(ps, { x: r.from.x, y: r.from.y + TAIL }, p.liftoff);
      if (p.shake) shake();
    }
    const u = (ms - p.charge) / p.flight;
    const next = p.bursts[r.fired - 1];
    if (next && u >= next[0]) {
      r.fired++;
      // One as it leaves bursts at the top edge, where it can be seen.
      theme.burst(ps, { x: at.x, y: Math.max(SIZE, at.y + TAIL) }, next[1]);
      if (p.shake) shake();
    }

    // The trail: the stretch of its path it covered in the last `trail` ms, as the theme's cord.
    const from = Math.max(p.charge, ms - p.trail);
    const to = Math.min(ms, p.charge + p.flight);
    if (to > from) {
      const pts: Pt[] = [];
      for (let k = 0; k <= 12; k++) {
        const pt = placeAt(r, from + ((to - from) * k) / 12);
        const last = pts[pts.length - 1];
        if (!last || Math.hypot(pt.x - last.x, pt.y + TAIL - last.y) > 6) pts.push({ x: pt.x, y: pt.y + TAIL });
      }
      if (pts.length >= 2) {
        // Oldest first, so the cord runs up to the mascot.
        theme.drawCords(back, pts, t, true, q, `launch ${r.id}`);
        theme.emitAlong(ps, pts, dt, `launch ${r.id}`);
      }
    }

    // The mascot, over its glow.
    if (u < 1) {
      const m = MASCOTS[r.theme];
      const size = SIZE * at.scale;
      const glow = size * 2.2;
      front.globalCompositeOperation = 'lighter';
      front.globalAlpha = 0.7;
      front.drawImage(sprite('glow', theme.palette.accent), at.x - glow / 2, at.y - glow / 2, glow, glow);
      front.globalAlpha = 1;
      front.globalCompositeOperation = 'source-over';
      front.save();
      front.translate(at.x, at.y);
      front.rotate(at.tilt);
      front.scale(size / 100, size / 100);
      front.translate(-50, -50);
      // Outlined in dark first, so it stands out against its own theme's colours.
      front.strokeStyle = 'rgba(20, 10, 35, 0.85)';
      front.lineWidth = 6;
      front.lineJoin = 'round';
      for (const d of pathsOf(m.shapes)) front.stroke(d);
      front.fillStyle = m.color;
      for (const d of pathsOf(m.shapes)) front.fill(d);
      front.fillStyle = '#1a1030';
      for (const [x, y, rad] of m.eyes) {
        front.beginPath();
        front.arc(x, y, rad, 0, Math.PI * 2);
        front.fill();
      }
      front.restore();
    }

    if (ms > p.charge + p.flight + p.trail) r.gone = true;
  }
  for (let i = racers.length - 1; i >= 0; i--) {
    if (!racers[i].gone) continue;
    racers[i].done();
    racers.splice(i, 1);
  }
  return racing();
}

const paths = new Map<string[], Path2D[]>();
function pathsOf(shapes: string[]) {
  let made = paths.get(shapes);
  if (!made) paths.set(shapes, (made = shapes.map((d) => new Path2D(d))));
  return made;
}

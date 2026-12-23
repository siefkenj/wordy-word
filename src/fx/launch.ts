import { fuelText } from '../game/score';
import type { ThemeId } from '../store/wheelSlice';
import { MASCOTS, haloOf } from './mascots';
import type { ParticleSystem } from './particles';
import type { FxQuality } from './quality';
import { sprite } from './sprites';
import { THEMES } from './themes';
import type { Pt } from './themes/types';

// Once the game is won, the theme's mascot can be launched on the fuel left, racing two other mascots (the
// computer players, see competitors.ts) in lanes either side. Each climbs to the height of its fuel on a scale
// beside them and hovers there, its fuel shown over its head and its icon on the scale: how high it gets says
// how well the game went. The more fuel, the bigger the launch too. Each rides its own theme's cord as a trail,
// with its theme's bursts.

/** How big a launch the fuel left gives. */
export type LaunchTier = 'tumble' | 'bump' | 'gentle' | 'steady' | 'boost' | 'epic';

/**
 * Below 0 fuel a hop that ends tipped over, at 0 just a hop, under 5 a gentle float, over 8 an extra burst on
 * the way up, over 10 everything.
 */
export const tierOf = (fuel: number): LaunchTier =>
  fuel < 0 ? 'tumble' : fuel === 0 ? 'bump' : fuel < 5 ? 'gentle' : fuel > 10 ? 'epic' : fuel > 8 ? 'boost' : 'steady';

/** The fuel at the top of the scale (more stretches it). */
const SCALE_TOP = 12;

interface Profile {
  /** ms on the ground before lift-off (it pops in, and for a big launch gathers itself). */
  charge: number;
  /** ms from lift-off to reaching its height. */
  climb: number;
  /** Share of the way up done by a share of the climb's time. */
  ease: (u: number) => number;
  /** ms of its path behind it drawn as its trail. */
  trail: number;
  /** The bursts' strengths: at lift-off, on the way up ([share of the climb's time, strength]), and on arriving. */
  liftoff: number;
  bursts: [number, number][];
  arrive: number;
  /** Sideways sway on the way up, px, and how many times it sways. */
  sway: number;
  sways: number;
  /** Whether lift-off, the bursts and arriving shake the screen. */
  shake: boolean;
  /** A hop up and back down over the climb, as a share of its size; then it stays on the ground (no hovering). */
  hop?: number;
  /** Whether it falls over onto its side once it has landed. */
  tip?: boolean;
}

/** How far a mascot bobs up and down as it hovers, px. */
const BOB = 3;

/** The halo round each mascot (a soft shadow in a deep shade of its hue, see haloOf): its blur, as a share of its size. */
const HALO_SIZE = 0.12;

/** How long tipping over takes, ms. */
const TIP = 500;

const easeOut = (u: number, power: number) => 1 - (1 - u) ** power;

/** A hop on the spot, with a puff as it leaves the ground and as it lands. */
const HOP: Profile = {
  charge: 350,
  climb: 800,
  ease: (u) => u,
  trail: 0,
  liftoff: 0.25,
  bursts: [],
  arrive: 0.2,
  sway: 0,
  sways: 0,
  shake: false,
  hop: 0.9,
};

const PROFILES: Record<LaunchTier, Profile> = {
  // A hop, and it falls back over.
  tumble: { ...HOP, tip: true },
  // Just a hop.
  bump: HOP,
  // Floats up, swaying, with a short trail.
  gentle: {
    charge: 350,
    climb: 2600,
    ease: (u) => u * u * (3 - 2 * u),
    trail: 500,
    liftoff: 0.35,
    bursts: [],
    arrive: 0.4,
    sway: 10,
    sways: 1.5,
    shake: false,
  },
  // A clean launch, slowing into its height.
  steady: {
    charge: 400,
    climb: 1700,
    ease: (u) => easeOut(u, 2.5),
    trail: 700,
    liftoff: 0.8,
    bursts: [],
    arrive: 0.8,
    sway: 3,
    sways: 1,
    shake: false,
  },
  // As steady, but it nearly stops partway, and a second burst kicks it on up.
  boost: {
    charge: 450,
    climb: 2100,
    ease: (u) => (u < 0.45 ? 0.45 * easeOut(u / 0.45, 2) : 0.45 + 0.55 * easeOut((u - 0.45) / 0.55, 2.5)),
    trail: 800,
    liftoff: 1,
    bursts: [[0.45, 1.5]],
    arrive: 1.2,
    sway: 3,
    sways: 1,
    shake: false,
  },
  // Gathers itself shaking, blasts off shaking the screen, bursts twice on the way, shoots past its height and
  // settles back, with one more burst.
  epic: {
    charge: 1000,
    climb: 1600,
    ease: (u) => 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2,
    trail: 1100,
    liftoff: 2.2,
    bursts: [
      [0.25, 1.6],
      [0.5, 1.8],
    ],
    arrive: 2.4,
    sway: 2,
    sways: 1,
    shake: true,
  },
};

/** The player's mascot's height on screen, px; the others' are this share of it. */
const SIZE = 64;
const OTHER_SIZE = 0.8;
/** How far below its middle the trail starts, as a share of its size. */
const TAIL = 0.4;
/** The mascots' icons on the scale, px. */
const ICON = 22;
/** The trail's stretches are at least this long, px, so a lightning bolt has room to zigzag and fork. */
const TRAIL_STEP = 40;

/** Where launches happen, in screen px, worked out each frame from the page. */
export interface Stage {
  /** Where a mascot lifts off from: the ground, at the scale's 0 (its lane moves it sideways). */
  from: Pt;
  /** Heights of the scale's 0 and its top. */
  zero: number;
  top: number;
  /** Where the scale stands. */
  scaleX: number;
  /** How far apart the lanes are. */
  laneGap: number;
}

/** A mascot to launch: its theme, its fuel, and its lane (0 the middle, -1 left, 1 right). */
export interface Entry {
  theme: ThemeId;
  fuel: number;
  lane: number;
}

interface Racer {
  /** Names its trail's track, so themes keep each trail's state apart. */
  id: number;
  theme: ThemeId;
  fuel: number;
  lane: number;
  /** Its size on screen, px: the player's (in the middle lane) is the biggest. */
  size: number;
  tier: LaunchTier;
  start: number;
  /** Bursts already set off (lift-off counts as one), and the last ms a gathering spark was. */
  fired: number;
  lastSpark: number;
  arrived: boolean;
  onArrive: () => void;
}

const racers: Racer[] = [];
let nextId = 0;
/** Set by FxCanvas: makes room for the launch on the whole screen and starts drawing. */
export const launchHooks = { wake: () => {} };

/** Launches the mascots together (in place of any up); done once they have all reached their heights. */
export function launch(entries: Entry[]): Promise<void> {
  clearRacers();
  const start = performance.now();
  const arrivals = entries.map(
    ({ theme, fuel, lane }) =>
      new Promise<void>((onArrive) => {
        racers.push({
          id: nextId++,
          theme,
          fuel,
          lane,
          size: lane === 0 ? SIZE : SIZE * OTHER_SIZE,
          tier: tierOf(fuel),
          start,
          fired: 0,
          lastSpark: 0,
          arrived: false,
          onArrive,
        });
      }),
  );
  launchHooks.wake();
  return Promise.all(arrivals).then(() => {});
}

/** Takes down any mascot up (the game started again, another opened, or the theme changed); one still flying counts as arrived. */
export function clearRacers() {
  for (const r of racers) if (!r.arrived) r.onArrive();
  racers.length = 0;
  setSpots([]);
}

/**
 * Where a mascot that has arrived is (screen px, its middle; where it hovers about, not bobbing), or its icon on
 * the scale, by lane, so the page can put a button there.
 */
export interface IconSpot {
  kind: 'mascot' | 'icon';
  lane: number;
  x: number;
  y: number;
  size: number;
}

let spots: IconSpot[] = [];
const spotListeners = new Set<() => void>();
function setSpots(next: IconSpot[]) {
  if (JSON.stringify(next) === JSON.stringify(spots)) return;
  spots = next;
  for (const listener of spotListeners) listener();
}

/** The icons on the scale, for useSyncExternalStore. */
export const iconSpots = {
  subscribe(listener: () => void) {
    spotListeners.add(listener);
    return () => spotListeners.delete(listener);
  },
  get: () => spots,
};

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shakes the page (not with reduced motion). */
function shake() {
  if (reducedMotion()) return;
  document.body.classList.remove('launch-shake');
  // Restart the animation.
  void document.body.offsetWidth;
  document.body.classList.add('launch-shake');
}

/** The scale's top: SCALE_TOP, or more for a mascot with more fuel. */
const scaleTop = () => Math.max(SCALE_TOP, ...racers.map((r) => r.fuel));
/** The height on screen of `fuel` on the scale. */
const heightOf = (s: Stage, fuel: number) => s.zero - (Math.max(0, fuel) / scaleTop()) * (s.zero - s.top);

/** Where a racer is `ms` after it was launched, with its scale (popping in) and tilt. */
function placeAt(r: Racer, s: Stage, ms: number, t: number) {
  const p = PROFILES[r.tier];
  const x0 = s.from.x + r.lane * s.laneGap;
  if (ms < p.charge) {
    const k = Math.min(1, ms / 250);
    // Pops in with a little overshoot; a big launch trembles harder as it gathers itself.
    const scale = k < 1 ? 1 + 0.25 * Math.sin(k * Math.PI) - (1 - k) : 1;
    const tremble = r.tier === 'epic' ? (ms / p.charge) * 2.5 : 0;
    return { x: x0 + (Math.random() - 0.5) * tremble * 2, y: s.from.y, scale, tilt: 0 };
  }
  const target = heightOf(s, r.fuel);
  const u = Math.min(1, (ms - p.charge) / p.climb);
  if (p.hop) {
    // Up and back down to the ground; then, if it tips, over backwards onto its side with a little rock, settling lower.
    const k = p.tip ? Math.min(1, Math.max(0, ms - p.charge - p.climb) / TIP) : 0;
    const over = k < 0.7 ? (k / 0.7) ** 2 : 1 - 0.12 * Math.sin(((k - 0.7) / 0.3) * Math.PI);
    return { x: x0, y: s.from.y - p.hop * r.size * 4 * u * (1 - u) + r.size * 0.12 * over, scale: 1, tilt: (-Math.PI / 2) * over };
  }
  // Sways on the way up, settling as it arrives; then hovers, bobbing.
  const swayAt = (v: number) => p.sway * (1 - v) * Math.sin(v * Math.PI * 2 * p.sways);
  const bob = u < 1 ? 0 : BOB * Math.sin((ms - p.charge - p.climb) / 450);
  return {
    x: x0 + swayAt(u),
    y: s.from.y + (target - s.from.y) * p.ease(u) + bob,
    scale: 1,
    tilt: u < 1 ? (swayAt(Math.min(1, u + 0.02)) - swayAt(u)) * 0.06 : 0.04 * Math.sin(t * 1.3),
  };
}

/**
 * Moves and draws the mascots up at `now`, on `stage`: trails on `back`; the scale, the mascots and their fuel
 * on `front` (after the sparkles). Returns whether any is up.
 */
export function drawRacers(
  back: CanvasRenderingContext2D,
  front: CanvasRenderingContext2D,
  ps: ParticleSystem,
  q: FxQuality,
  stage: Stage,
  now: number,
  dt: number,
) {
  if (!racers.length) return false;
  const t = now / 1000;
  // Where the mascots that have arrived are, for their buttons.
  const mascotSpots: IconSpot[] = [];
  const places = racers.map((r) => placeAt(r, stage, now - r.start, t));
  const player = racers.find((r) => r.lane === 0) ?? racers[0];
  // How far up the scale each is: on the way up, where it is; once there, its fuel (so its bobbing doesn't make
  // the tick at its height flicker).
  const levels = racers.map((r, i) =>
    r.arrived ? Math.max(0, r.fuel) : ((stage.zero - places[i].y) / (stage.zero - stage.top)) * scaleTop(),
  );
  drawScale(front, stage, Math.max(...levels), THEMES[player.theme].palette.accent);

  racers.forEach((r, i) => {
    const theme = THEMES[r.theme];
    const p = PROFILES[r.tier];
    const ms = now - r.start;
    const at = places[i];
    const tail = r.size * TAIL;

    // Gathering itself: sparks round it.
    if (r.tier === 'epic' && ms < p.charge && ms - r.lastSpark > 160) {
      r.lastSpark = ms;
      theme.burst(ps, { x: at.x, y: at.y + tail }, 0.35);
    }
    // Lift-off, the bursts on the way up, and arriving.
    if (r.fired === 0 && ms >= p.charge) {
      r.fired = 1;
      theme.burst(ps, { x: at.x, y: stage.from.y + tail }, p.liftoff);
      if (p.shake) shake();
    }
    const u = (ms - p.charge) / p.climb;
    const next = p.bursts[r.fired - 1];
    if (next && u >= next[0]) {
      r.fired++;
      theme.burst(ps, { x: at.x, y: at.y + tail }, next[1]);
      if (p.shake) shake();
    }
    if (!r.arrived && u >= 1) {
      r.arrived = true;
      theme.burst(ps, { x: at.x, y: at.y }, p.arrive);
      if (p.shake) shake();
      r.onArrive();
    }

    // The trail: the stretch of its path it covered in the last `trail` ms, as the theme's cord, in stretches
    // of at least TRAIL_STEP.
    const from = Math.max(p.charge, ms - p.trail);
    const to = Math.min(ms, p.charge + p.climb);
    if (to > from) {
      const path: Pt[] = [];
      for (let k = 0; k <= 24; k++) {
        const pt = placeAt(r, stage, from + ((to - from) * k) / 24, t);
        path.push({ x: pt.x, y: pt.y + tail });
      }
      const pts = [path[0]];
      for (const pt of path.slice(1, -1)) {
        const last = pts[pts.length - 1];
        if (Math.hypot(pt.x - last.x, pt.y - last.y) >= TRAIL_STEP) pts.push(pt);
      }
      const end = path[path.length - 1];
      if (Math.hypot(end.x - pts[0].x, end.y - pts[0].y) > 8) {
        pts.push(end);
        theme.drawCords(back, pts, t, true, q, `launch ${r.id}`);
        theme.emitAlong(ps, pts, dt, `launch ${r.id}`);
      }
    }

    drawMascot(front, r.theme, at.x, at.y, r.size * at.scale, at.tilt, theme.palette.accent);
    // "You" stays still under the player's, at the height it hovers about (one that only hopped stays put anyway).
    const rest = p.hop ? at.y : heightOf(stage, r.fuel);
    if (r.arrived) {
      drawFuel(front, r, at, rest, Math.min(1, (u - 1) * (p.climb / 300)));
      mascotSpots.push({ kind: 'mascot', lane: r.lane, x: Math.round(at.x), y: Math.round(rest), size: Math.round(r.size) });
    }
  });
  setSpots([...mascotSpots, ...drawIcons(front, stage)]);
  return true;
}

/**
 * Each mascot that has arrived, as an icon left of the scale at its height, the player's with "You" under it;
 * icons at nearly the same height go side by side, the player's nearest the scale. Returns where they are.
 */
function drawIcons(ctx: CanvasRenderingContext2D, s: Stage): IconSpot[] {
  const placed: IconSpot[] = [];
  const arrived = racers.filter((r) => r.arrived).sort((a, b) => Math.abs(a.lane) - Math.abs(b.lane));
  for (const r of arrived) {
    const y = heightOf(s, r.fuel);
    const beside = placed.filter((p) => Math.abs(p.y - y) < ICON * 0.9);
    const x = s.scaleX - 10 - ICON / 2 - beside.length * (ICON + 2);
    placed.push({ kind: 'icon', lane: r.lane, x: Math.round(x), y: Math.round(y), size: ICON });
    drawMascot(ctx, r.theme, x, y, ICON, 0);
    if (r.lane === 0) {
      ctx.save();
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 3;
      ctx.fillStyle = '#fff';
      ctx.fillText('You', x, y + ICON / 2 + 1);
      ctx.restore();
    }
  }
  return placed;
}

/** The scale: a line from 0 up to its top with a tick for each fuel (numbered on its outer side), lit up to `reached`. */
function drawScale(ctx: CanvasRenderingContext2D, s: Stage, reached: number, accent: string) {
  const top = scaleTop();
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.scaleX, s.zero);
  ctx.lineTo(s.scaleX, s.top);
  ctx.stroke();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let f = 0; f <= top; f++) {
    const y = heightOf(s, f);
    const lit = f <= reached + 0.01;
    const labelled = f % 2 === 0;
    ctx.strokeStyle = lit ? accent : 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = lit ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(s.scaleX - (labelled ? 8 : 5), y);
    ctx.lineTo(s.scaleX + (labelled ? 8 : 5), y);
    ctx.stroke();
    if (labelled) {
      ctx.fillStyle = lit ? '#fff' : 'rgba(255, 255, 255, 0.5)';
      ctx.fillText(`${f}`, s.scaleX + 11, y);
    }
  }
  ctx.restore();
}

/** A mascot `size` px high at x, y, in its halo; over a glow of `glow`'s colour, if given. */
function drawMascot(ctx: CanvasRenderingContext2D, theme: ThemeId, x: number, y: number, size: number, tilt: number, glow?: string) {
  const m = MASCOTS[theme];
  if (glow) {
    const g = size * 2.2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.7;
    ctx.drawImage(sprite('glow', glow), x - g / 2, y - g / 2, g, g);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.save();
  // A soft dark halo hugging its outline, so it stands out against its own theme's colours. Shadows ignore the
  // canvas's scaling, so the blur is in the canvas's own pixels.
  ctx.shadowColor = haloOf(m);
  ctx.shadowBlur = size * HALO_SIZE * ctx.getTransform().a;
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -50);
  ctx.fillStyle = m.color;
  // Twice, for a stronger halo.
  for (const d of pathsOf(m.shapes)) ctx.fill(d);
  for (const d of pathsOf(m.shapes)) ctx.fill(d);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = 'rgba(20, 10, 35, 0.85)';
  ctx.lineJoin = 'round';
  if (m.cuts) {
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const d of pathsOf(m.cuts)) ctx.stroke(d);
  }
  ctx.fillStyle = '#1a1030';
  for (const [ex, ey, rad] of m.eyes) {
    ctx.beginPath();
    ctx.arc(ex, ey, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Once it has arrived, its fuel over its head, fading in; the player's bigger, with "You" under it (at `rest`, not bobbing). */
function drawFuel(ctx: CanvasRenderingContext2D, r: Racer, at: { x: number; y: number }, rest: number, shown: number) {
  ctx.save();
  ctx.globalAlpha = shown;
  ctx.font = `900 ${r.lane === 0 ? 24 : 18}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#fff';
  ctx.fillText(fuelText(r.fuel), at.x, at.y - r.size * 0.45);
  if (r.lane === 0) {
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    ctx.fillText('You', at.x, rest + r.size * 0.45 + BOB);
  }
  ctx.restore();
}

const paths = new Map<string[], Path2D[]>();
function pathsOf(shapes: string[]) {
  let made = paths.get(shapes);
  if (!made) paths.set(shapes, (made = shapes.map((d) => new Path2D(d))));
  return made;
}

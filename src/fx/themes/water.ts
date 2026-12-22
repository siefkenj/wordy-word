import type { ParticleSystem } from '../particles';
import { rgba, sprite } from '../sprites';
import { ribbonTheme } from './ribbonTheme';
import { forEachSegment, pick, radial, rand, spawnCount, strokeGlow, type CordTrack, type GlowPass, type Pt, type Theme } from './types';

const SEA = '#4fd2ff';
const FOAM = '#a6f0ff';
const DEEP = '#2a8cff';
/** Beads are a stronger blue than the river's foam so they stand out. */
const BEAD = '#7fdcff';

/** River width, px. */
const W = 13;
/** How far the river meanders either side of the straight line, px. */
const MEANDER = 7;
const MEANDER_LENGTH = 95;
/** Stretches shorter than this meander less (the win screen's rounded corners), px. */
const FULL_MEANDER_FROM = 40;
/** Current along the river in the swipe direction, px/s, plus extra going downhill. */
const FLOW = 45;
const DOWNHILL = 60;
/** Beads creep much slower than the water feeding them. */
const BEAD_CREEP = 14;
const BEAD_DOWNHILL = 40;
/** New beads per px of visible river per second at full quality. */
const BEAD_RATE = 0.012;
const BEAD_START = 4.5;
/** Stretch of river at each end hidden under a letter, px. */
const UNDER_LETTER = 40;
/** The win screen's loops are long (and a launch's trail quick): beads form on them at this share of the rate. */
const LOOP_BEAD_SHARE = 0.35;

interface Seg {
  len: number;
  /** Sine of the slope; positive when the river runs downhill. */
  slope: number;
  /** Centre line, evenly spaced, and the unit normal at each point. */
  pts: Pt[];
  normals: Pt[];
}

interface Bead {
  seg: number;
  /** Distance along its segment. */
  d: number;
  size: number;
  /** Size at which it lets go. */
  max: number;
  grow: number;
  phase: number;
  /** Last placed position, so beads can still fall after the river is gone. */
  x: number;
  y: number;
  h: number;
}

/** A slowly meandering centre line from a to b, pinned at both letters. */
function geometry(pts: Pt[], t: number): Seg[] {
  const segs: Seg[] = [];
  forEachSegment(pts, (a, b, len) => {
    const dx = (b.x - a.x) / len;
    const dy = (b.y - a.y) / len;
    const n = Math.max(2, Math.ceil(len / 7));
    const bends = Math.max(0.5, len / MEANDER_LENGTH);
    const amp = MEANDER * Math.min(1, len / FULL_MEANDER_FROM);
    const line: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      // Straight at both ends (the meander fades in and out), so one stretch runs smoothly into the next.
      const off = Math.sin(u * Math.PI * bends - t * 0.7) * amp * Math.sin(Math.PI * u) ** 2;
      line.push({ x: a.x + (b.x - a.x) * u - dy * off, y: a.y + (b.y - a.y) * u + dx * off });
    }
    const normals = line.map((_, i) => {
      const p = line[Math.max(0, i - 1)];
      const q = line[Math.min(n, i + 1)];
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      return { x: -(q.y - p.y) / l, y: (q.x - p.x) / l };
    });
    segs.push({ len, slope: dy, pts: line, normals });
  });
  return segs;
}

/** The centre line pushed sideways by k px (positive = the normal's side). */
function offset(s: Seg, k: number): Pt[] {
  return s.pts.map((p, i) => ({ x: p.x + s.normals[i].x * k, y: p.y + s.normals[i].y * k }));
}

/** Stroke several separate lines as one path, in one pass. */
function strokeLines(ctx: CanvasRenderingContext2D, lines: Pt[][], pass: GlowPass) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const line of lines) {
    ctx.moveTo(line[0].x, line[0].y);
    for (let i = 1; i < line.length; i++) ctx.lineTo(line[i].x, line[i].y);
  }
  ctx.strokeStyle = rgba(pass.color, pass.alpha);
  ctx.lineWidth = pass.width;
  ctx.stroke();
}

/** Hang a bead from the lower bank, stretching as it nears dripping. */
function place(b: Bead, s: Seg, t: number) {
  const f = Math.min(1, Math.max(0, b.d / s.len)) * (s.pts.length - 1);
  const i = Math.min(s.pts.length - 2, Math.floor(f));
  const k = f - i;
  const x = s.pts[i].x + (s.pts[i + 1].x - s.pts[i].x) * k;
  const y = s.pts[i].y + (s.pts[i + 1].y - s.pts[i].y) * k;
  let nx = s.normals[i].x;
  let ny = s.normals[i].y;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const ripe = b.size / b.max;
  b.h = b.size * (1 + 0.6 * ripe * ripe);
  // The drop sprite's tip sits 0.285 of its height above centre; pin the tip to the bank.
  b.x = x + nx * W * 0.45 + Math.sin(t * 5 + b.phase) * 0.5;
  b.y = y + ny * W * 0.45 + b.h * 0.285 - 1.5;
}

/** Each cord's beads (the swiped word's and each win-screen loop's), and when they were last moved. */
const tracks = new Map<CordTrack, { beads: Bead[]; lastSim: number }>();
function trackOf(track: CordTrack) {
  let state = tracks.get(track);
  if (!state) tracks.set(track, (state = { beads: [], lastSim: 0 }));
  return state;
}

function newBead(seg: number, d: number, size = BEAD_START): Bead {
  return { seg, d, size, max: rand(18, 26), grow: rand(5, 9), phase: rand(0, 6), x: 0, y: 0, h: size };
}

function drip(ps: ParticleSystem, b: Bead, vy = 20) {
  ps.spawn({ sprite: 'drop', color: BEAD, blend: 'source-over', x: b.x, y: b.y, vy, ay: 950, size: (b.size + b.h) / 2, life: 0.9 });
}

// Palette, glints and bursts come from the shared recipe; the river and its drops are drawn here.
const base = ribbonTheme({
  id: 'water',
  label: 'Water',
  palette: { accent: SEA, accent2: FOAM, deep: '#0f4f8a', bg: ['#031018', '#062238', '#0b3d63'] },
  ribbon: { glow: [] },
  emitters: [{ rate: 0.015, make: (at) => ({ sprite: 'star', color: FOAM, ...at, size: rand(8, 14), life: rand(0.3, 0.7), twinkle: 0.7 }) }],
  burst: {
    flash: SEA,
    ring: FOAM,
    pieces: [
      // Splash: droplets thrown up and falling back.
      { count: 20, make: (_, s) => ({ kind: 'streak', color: pick([FOAM, SEA, '#ffffff']), ...radial(150 * s, 400 * s), ay: 650, drag: 1.5, size: rand(1.6, 2.8), life: rand(0.5, 0.9) }) },
      {
        count: 10,
        make: (_, s) => ({
          sprite: 'drop', color: pick([FOAM, SEA]), blend: 'source-over',
          vx: rand(-140, 140) * s, vy: rand(-320, -120) * s, ay: 900, size: rand(10, 16), life: rand(0.7, 1),
        }),
      },
    ],
  },
});

export const water: Theme = {
  ...base,

  drawCords(ctx, pts, t, looseEnd, q, track) {
    const segs = geometry(pts, t);
    // The whole river in one go, each pass a single stroke: drawn stretch by stretch, the win screen's long
    // loops (some fifty stretches) took hundreds of strokes a frame, more than a phone can keep up with.
    const river = segs.flatMap((s, i) => (i === 0 ? s.pts : s.pts.slice(1)));

    ctx.globalCompositeOperation = 'lighter';
    strokeGlow(ctx, river, [
      { width: 36, alpha: 0.05, color: DEEP, heavy: true },
      { width: 22, alpha: 0.07, color: SEA },
      { width: W + 4, alpha: 0.22, color: FOAM },
    ], q.lite);

    // Deep water in the middle, lighter towards the banks.
    ctx.globalCompositeOperation = 'source-over';
    strokeGlow(ctx, river, [
      { width: W, alpha: 0.95, color: '#1d78c2' },
      { width: W * 0.62, alpha: 0.85, color: '#2f9be0' },
    ]);
    ctx.globalCompositeOperation = 'lighter';
    strokeGlow(ctx, river, [{ width: W * 0.25, alpha: 0.3, color: FOAM }]);

    // Current lines (fastest mid-stream, slower near the banks) and foam lapping at the banks, in moving
    // dashes. Stretches flowing at the same speed (to 5 px/s) share each stroke; every stretch's dashes
    // still start at its own beginning. At low quality only the mid-stream line: the lines along the win
    // screen's loops cost more than the rest of the river.
    const full = q.name !== 'low';
    ctx.globalCompositeOperation = 'source-over';
    const bySpeed = new Map<number, Seg[]>();
    for (const s of segs) {
      const flow = Math.round(Math.max(8, FLOW + DOWNHILL * s.slope) / 5) * 5;
      bySpeed.set(flow, [...(bySpeed.get(flow) ?? []), s]);
    }
    for (const [flow, group] of bySpeed) {
      const current: [number, number[], number, number, number][] = [
        // [offset across, dash, speed factor, width, alpha]
        [-W * 0.26, [10, 24], 0.75, 1.2, 0.6],
        [W * 0.04, [16, 20], 1.1, 1.6, 0.8],
        [W * 0.3, [7, 28], 0.7, 1.1, 0.55],
      ];
      for (const [k, dash, speed, width, alpha] of full ? current : [current[1]]) {
        ctx.setLineDash(dash);
        ctx.lineDashOffset = -t * flow * speed + k * 3;
        strokeLines(ctx, group.map((s) => offset(s, k)), { width, alpha, color: '#ffffff' });
      }
      if (!full) continue;
      ctx.setLineDash([2, 6]);
      ctx.lineDashOffset = -t * flow * 0.35;
      strokeLines(ctx, group.flatMap((s) => [offset(s, -W * 0.48), offset(s, W * 0.48)]), { width: 1.3, alpha: 0.55, color: FOAM });
    }
    ctx.setLineDash([]);

    // Beads hanging under the river: soft glow, then the drop.
    const live = trackOf(track).beads.filter((b) => b.seg < segs.length);
    for (const b of live) place(b, segs[b.seg], t);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.6;
    for (const b of live) {
      const g = b.size * 2;
      ctx.drawImage(sprite('glow', SEA), b.x - g / 2, b.y - g / 2, g, g);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    for (const b of live) ctx.drawImage(sprite('drop', BEAD), b.x - b.size / 2, b.y - b.h / 2, b.size, b.h);

    if (looseEnd && pts.length >= 2) {
      const tip = pts[pts.length - 1];
      const s = 34;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(sprite('glow', SEA), tip.x - s / 2, tip.y - s / 2, s, s);
    }
    ctx.globalCompositeOperation = 'source-over';
  },

  emitAlong(ps, pts, dt, track) {
    base.emitAlong(ps, pts, dt, track);
    const state = trackOf(track);
    const { beads } = state;
    const now = performance.now();
    // A long gap means this theme wasn't running (or nothing was drawn); start fresh.
    if (now - state.lastSim > 250) beads.length = 0;
    state.lastSim = now;
    // A win-screen loop or a launch's trail has no letters along it: beads form all along it. Round a loop
    // they creep on and on.
    const loop = track.startsWith('loop');
    const under = track === 'word' ? UNDER_LETTER : 0;

    const t = now / 1000;
    const segs = geometry(pts, t);
    // The word ended or was shortened: water on the missing stretch lets go.
    for (let i = beads.length - 1; i >= 0; i--) {
      if (beads[i].seg >= segs.length) {
        drip(ps, beads[i], rand(0, 40));
        beads.splice(i, 1);
      }
    }
    if (!segs.length) return;

    // New beads form on the visible stretch of each river.
    segs.forEach((s, i) => {
      const visible = s.len - under * 2;
      if (visible <= 0) return;
      for (let n = spawnCount(visible * dt * BEAD_RATE * (track === 'word' ? 1 : LOOP_BEAD_SHARE) * ps.density); n > 0; n--) {
        beads.push(newBead(i, under + rand(0, visible * 0.8)));
      }
    });

    for (const b of beads) {
      const s = segs[b.seg];
      // Fed by the flow they swell, and the heavier they get the less they creep.
      b.d += Math.max(3, BEAD_CREEP + BEAD_DOWNHILL * s.slope) * (1 - 0.7 * (b.size / b.max)) * dt;
      b.size += b.grow * dt;
      // Round a loop, on into the next stretch.
      if (loop && b.d > s.len) {
        b.d -= s.len;
        b.seg = (b.seg + 1) % segs.length;
      }
    }

    // Beads that touch merge, keeping the total amount of water (area).
    beads.sort((p, q) => p.seg - q.seg || p.d - q.d);
    for (let i = beads.length - 2; i >= 0; i--) {
      const a = beads[i];
      const b = beads[i + 1];
      if (a.seg === b.seg && b.d - a.d < (a.size + b.size) * 0.32) {
        a.d = (a.d * a.size + b.d * b.size) / (a.size + b.size);
        a.size = Math.hypot(a.size, b.size);
        a.max = Math.min(a.max, b.max);
        beads.splice(i + 1, 1);
      }
    }

    for (let i = beads.length - 1; i >= 0; i--) {
      const b = beads[i];
      const s = segs[b.seg];
      if (b.d > s.len - under) {
        // Crept under the next letter.
        beads.splice(i, 1);
      } else if (b.size >= b.max) {
        place(b, s, t);
        drip(ps, b);
        // A little water stays behind and starts again.
        if (Math.random() < 0.6) beads[i] = newBead(b.seg, b.d, 4);
        else beads.splice(i, 1);
      }
    }
  },
};

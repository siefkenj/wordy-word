import { letterRegistry } from '../wheel/letterRegistry';
import type { Pt } from './themes/types';

/** Gap between the loops and what they surround. */
const RING_GAP = 6;
const FRAME_GAP = 14;
const FRAME_CORNER = 22;
/** Roughly how far apart the loop's points are; each stretch between points is one cord segment. */
const STEP = 48;

/**
 * Closed paths (first point repeated at the end) that the theme's cord follows once the
 * game is won: a ring around the wheel and a rounded frame around the word grid.
 */
export function victoryLoops(): Pt[][] {
  const loops: Pt[][] = [];
  const wheel = letterRegistry.wheel()?.getBoundingClientRect();
  if (wheel) {
    const cx = wheel.left + wheel.width / 2;
    const cy = wheel.top + wheel.height / 2;
    const r = wheel.width / 2 + RING_GAP;
    const n = Math.max(10, Math.round((2 * Math.PI * r) / STEP));
    const ring: Pt[] = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      ring.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    loops.push(ring);
  }
  const grid = letterRegistry.grid()?.getBoundingClientRect();
  if (grid) {
    loops.push(
      roundedRect(grid.left - FRAME_GAP, grid.top - FRAME_GAP, grid.right + FRAME_GAP, grid.bottom + FRAME_GAP, FRAME_CORNER),
    );
  }
  return loops;
}

/** Points around a rounded rectangle, clockwise from the top-left corner's end. */
function roundedRect(x0: number, y0: number, x1: number, y1: number, rad: number): Pt[] {
  const pts: Pt[] = [];
  const line = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / STEP));
    for (let i = 0; i < n; i++) pts.push({ x: ax + ((bx - ax) * i) / n, y: ay + ((by - ay) * i) / n });
  };
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i < 3; i++) {
      const a = from + (i / 3) * (Math.PI / 2);
      pts.push({ x: cx + Math.cos(a) * rad, y: cy + Math.sin(a) * rad });
    }
  };
  line(x0 + rad, y0, x1 - rad, y0);
  corner(x1 - rad, y0 + rad, -Math.PI / 2);
  line(x1, y0 + rad, x1, y1 - rad);
  corner(x1 - rad, y1 - rad, 0);
  line(x1 - rad, y1, x0 + rad, y1);
  corner(x0 + rad, y1 - rad, Math.PI / 2);
  line(x0, y1 - rad, x0, y0 + rad);
  corner(x0 + rad, y0 + rad, Math.PI);
  pts.push({ ...pts[0] });
  return pts;
}

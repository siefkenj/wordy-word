// Effect quality levels, and a governor that picks one by watching for
// dropped frames: it steps down quickly when the machine can't keep up and
// creeps back up when things have been smooth for a while.

export interface FxQuality {
  name: 'low' | 'medium' | 'high';
  /** Cap on canvas pixels per CSS pixel. */
  maxDpr: number;
  /** Share of ambient and burst particles actually spawned. */
  density: number;
  maxParticles: number;
  /** Skip the widest (most pixel-hungry) glow strokes. */
  lite: boolean;
  /** Frame-rate cap; Infinity draws on every display refresh. */
  maxFps: number;
}

export const QUALITY_LEVELS: FxQuality[] = [
  { name: 'low', maxDpr: 1, density: 0.35, maxParticles: 400, lite: true, maxFps: 30 },
  { name: 'medium', maxDpr: 1.5, density: 0.65, maxParticles: 900, lite: true, maxFps: 60 },
  { name: 'high', maxDpr: 2, density: 1, maxParticles: 1600, lite: false, maxFps: Infinity },
];

const TOP = QUALITY_LEVELS.length - 1;
// Renamed when the page got cheaper to draw, so levels learned on the slower page start over.
const STORAGE_KEY = 'wordy-word:fx-quality-2';
/** Frame intervals are judged in windows of this length. */
const WINDOW_MS = 500;
/** Consecutive slow windows before stepping down. */
const SLOW_WINDOWS_TO_DROP = 2;
/** Calm, busy windows needed before first trying the next level up. Doubles each time that level fails. */
const CALM_WINDOWS_TO_RISE = 8;
/** Ignore the first stretch after a change while the browser settles. */
const SETTLE_MS = 1000;

function loadLevel(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const saved = raw === null ? NaN : Number(raw); // Number(null) would be 0, the lowest level
    if (Number.isInteger(saved) && saved >= 0 && saved <= TOP) return saved;
  } catch {
    // Storage unavailable.
  }
  return TOP;
}

export class FrameGovernor {
  level = loadLevel();
  onChange: ((q: FxQuality) => void) | null = null;

  private intervals: number[] = [];
  private busyFrames = 0;
  private windowStart = 0;
  /** Page start-up (module loading, sprite painting) stutters; don't judge it. */
  private settleUntil = performance.now() + 2000;
  /** Best-case frame interval seen, i.e. roughly the display's refresh period. */
  private refreshMs = 1000 / 60;
  private slowWindows = 0;
  private calmWindows = 0;
  private calmNeeded = QUALITY_LEVELS.map(() => CALM_WINDOWS_TO_RISE);

  get quality(): FxQuality {
    return QUALITY_LEVELS[this.level];
  }

  /**
   * Call on every display frame with the time since the previous one.
   * `busy` says whether anything was animating, so idle time doesn't count as proof of headroom.
   */
  tick(now: number, intervalMs: number, busy: boolean) {
    // Very long gaps are tab switches or one-off hitches, not steady slowness.
    if (intervalMs > 0 && intervalMs < 200) {
      this.intervals.push(intervalMs);
      if (busy) this.busyFrames++;
    }
    if (now - this.windowStart < WINDOW_MS) return;
    this.windowStart = now;

    const xs = this.intervals.sort((a, b) => a - b);
    const busyShare = this.busyFrames / Math.max(1, xs.length);
    this.intervals = [];
    this.busyFrames = 0;
    if (xs.length < 8 || now < this.settleUntil) return;

    const p10 = xs[Math.floor(xs.length * 0.1)];
    const median = xs[Math.floor(xs.length / 2)];
    const p90 = xs[Math.floor(xs.length * 0.9)];
    if (p90 < p10 * 1.25) {
      // A steady beat is the display's own rate, which can change at any time (a phone's 30 fps power
      // saving, a 120 Hz screen dropping to 60): frames on that beat are on time, not late.
      this.refreshMs = Math.max(4, p10);
    } else {
      // Drifts up slowly in case the window moved to a slower display.
      this.refreshMs = Math.min(this.refreshMs * 1.02, Math.max(4, Math.min(p10, 1000 / 30)));
    }
    // Only a window spent animating says anything about whether the effects keep up.
    if (busyShare <= 0.5) {
      this.slowWindows = 0;
      return;
    }
    const lateShare = xs.filter((x) => x > this.refreshMs * 1.5).length / xs.length;
    // Under 50 fps while animating is slow even on a steady beat: a page that can't keep up settles into
    // every other refresh, which looks just like a 30 Hz display.
    const slow = lateShare > 0.2 || median > 1000 / 50;

    if (slow) {
      this.calmWindows = 0;
      if (++this.slowWindows >= SLOW_WINDOWS_TO_DROP && this.level > 0) this.step(-1, now);
    } else {
      this.slowWindows = 0;
      if (lateShare < 0.05 && this.level < TOP) {
        if (++this.calmWindows >= this.calmNeeded[this.level]) this.step(1, now);
      }
    }
  }

  private step(direction: 1 | -1, now: number) {
    if (direction < 0) {
      // This level just failed, so make it harder to climb back into it.
      const below = this.level - 1;
      this.calmNeeded[below] = Math.min(this.calmNeeded[below] * 2, 240);
    }
    this.level += direction;
    this.slowWindows = 0;
    this.calmWindows = 0;
    this.settleUntil = now + SETTLE_MS;
    try {
      localStorage.setItem(STORAGE_KEY, String(this.level));
    } catch {
      // Not fatal.
    }
    this.onChange?.(this.quality);
  }
}

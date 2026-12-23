import { useEffect, useRef } from 'react';
import { useAppStore } from '../store';
import { letterRegistry, pointer } from '../wheel/letterRegistry';
import { ParticleSystem } from './particles';
import { clearRacers, drawRacers, launchHooks, type Stage } from './launch';
import { FrameGovernor } from './quality';
import { sprite } from './sprites';
import { THEMES } from './themes';
import type { Pt } from './themes/types';
import { victoryLoops } from './victoryLoops';

/** How far beyond the wheel the effects can reach before fading out, as a share of the wheel's size (min px). */
const REACH = 0.65;
const MIN_REACH_PX = 200;
/** Margin around the word grid once it is framed, for the frame's decorations. */
const GRID_REACH_PX = 110;
/** Soft fade at the canvas edges that aren't the screen edge. */
const EDGE_FADE_PX = 70;

const SHOW_FPS = new URLSearchParams(window.location.search).has('fps');

/** A launch's fuel scale: its 0 this far above the wheel, its top this far below the header, px. */
const SCALE_ZERO_GAP = 34;
const SCALE_TOP_GAP = 36;
/** The lanes are this share of the wheel's width apart (at most LANE_GAP px). */
const LANE_SHARE = 0.3;
const LANE_GAP = 110;
/** The scale stands this far right of the grid and the wheel, but with room for its numbers on the screen, px. */
const SCALE_GAP = 30;
const SCALE_ROOM = 30;

/** Where a launch happens: from the ground just above the wheel (the scale's 0), up a scale beside the grid and the wheel. */
function launchStage(): Stage | null {
  const wheel = letterRegistry.wheel()?.getBoundingClientRect();
  if (!wheel) return null;
  const grid = letterRegistry.grid()?.getBoundingClientRect();
  return {
    from: { x: wheel.left + wheel.width / 2, y: wheel.top - SCALE_ZERO_GAP },
    zero: wheel.top - SCALE_ZERO_GAP,
    top: (document.querySelector('.top-bar')?.getBoundingClientRect().bottom ?? 0) + SCALE_TOP_GAP,
    scaleX: Math.min(window.innerWidth - SCALE_ROOM, Math.max(wheel.right, grid?.right ?? 0) + SCALE_GAP),
    laneGap: Math.min(LANE_GAP, wheel.width * LANE_SHARE),
  };
}

/**
 * Two canvases covering the wheel and a margin around it (not the whole
 * window; fewer pixels means more frames), and the whole window while a mascot is launched. The back one sits under the
 * letters and holds halos and cords; the front one sits over everything
 * and holds the flying sparkles. While `paused` (a dialog is open over the page), they hold still.
 */
export function FxCanvas({ paused }: { paused: boolean }) {
  const store = useAppStore();
  const pausedRef = useRef(paused);
  // Set by the effect below: starts the frame loop again.
  const wakeRef = useRef(() => {});
  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) wakeRef.current();
  }, [paused]);
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  const meterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const backCanvas = backRef.current!;
    const frontCanvas = frontRef.current!;
    const back = backCanvas.getContext('2d')!;
    const front = frontCanvas.getContext('2d')!;
    const particles = new ParticleSystem();
    const governor = new FrameGovernor();
    let quality = governor.quality;
    particles.configure(quality);

    // ---- Canvas placement: the wheel plus a margin, clamped to the window. ----
    const region = { left: 0, top: 0, width: 0, height: 0, dpr: 0 };

    let solved = store.getState().game.solved;

    // Frame-loop state (the loop is below); layout() needs it to redraw after a resize.
    let raf = 0;
    let lastFrame = performance.now();
    let lastRender = lastFrame;
    let busy = false;
    let meterFrames = 0;
    let meterStart = lastFrame;
    let dirty = true;
    let launching = false;

    function layout() {
      const wheel = letterRegistry.wheel()?.getBoundingClientRect();
      if (!wheel) return;
      const reach = Math.max(MIN_REACH_PX, wheel.width * REACH);
      let left = wheel.left - reach;
      let top = wheel.top - reach;
      let right = wheel.right + reach;
      let bottom = wheel.bottom + reach;
      // Once won, the grid is framed too, so the canvases grow to cover it.
      const grid = solved ? letterRegistry.grid()?.getBoundingClientRect() : undefined;
      if (grid) {
        left = Math.min(left, grid.left - GRID_REACH_PX);
        top = Math.min(top, grid.top - GRID_REACH_PX);
        right = Math.max(right, grid.right + GRID_REACH_PX);
        bottom = Math.max(bottom, grid.bottom + GRID_REACH_PX);
      }
      // A launch crosses the whole screen.
      if (launching) [left, top, right, bottom] = [0, 0, window.innerWidth, window.innerHeight];
      left = Math.max(0, Math.floor(left));
      top = Math.max(0, Math.floor(top));
      right = Math.min(window.innerWidth, Math.ceil(right));
      bottom = Math.min(window.innerHeight, Math.ceil(bottom));
      const dpr = Math.min(window.devicePixelRatio || 1, quality.maxDpr);
      const next = { left, top, width: right - left, height: bottom - top, dpr };
      if (Object.entries(next).every(([k, v]) => region[k as keyof typeof region] === v)) return;
      Object.assign(region, next);
      // The resized canvases are blank: draw them again.
      dirty = true;
      wake();
      // Sparkles fade out before the sides that stop short of the screen edge (cords and halos stay well
      // inside). Fading each sparkle is far cheaper on phones than a CSS mask over the canvas.
      particles.fade = {
        left: left > 0 ? left : -Infinity,
        top: top > 0 ? top : -Infinity,
        right: right < window.innerWidth ? right : Infinity,
        bottom: bottom < window.innerHeight ? bottom : Infinity,
        width: EDGE_FADE_PX,
      };

      for (const [canvas, ctx] of [[backCanvas, back], [frontCanvas, front]] as const) {
        Object.assign(canvas.style, {
          left: `${left}px`,
          top: `${top}px`,
          width: `${next.width}px`,
          height: `${next.height}px`,
        });
        canvas.width = Math.round(next.width * dpr);
        canvas.height = Math.round(next.height * dpr);
        // Draw in window (client) coordinates.
        ctx.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
      }
    }
    layout();
    window.addEventListener('resize', layout);
    launchHooks.wake = () => {
      launching = true;
      layout();
      wake();
    };
    const wheelEl = letterRegistry.wheel();
    const observer = new ResizeObserver(layout);
    if (wheelEl) observer.observe(wheelEl);

    governor.onChange = (q) => {
      quality = q;
      particles.configure(q);
      layout();
    };

    // ---- Bursts when a letter joins the word, bigger ones when a word is submitted. ----
    let prev = store.getState().wheel;
    // The board and the theme the mascots up were launched for.
    const launchKey = ({ game, wheel }: ReturnType<typeof store.getState>) =>
      `${game.dayKey} ${game.words.join(',')} ${game.offsets.join(',')} ${wheel.theme}`;
    let launchedFor = launchKey(store.getState());
    const unsubscribe = store.subscribe(() => {
      // Anything that changes may need drawing (a letter joins, a word is found, the game is won).
      wake();
      // Another board opened, or the theme changed: the mascots up (and their replays) were for the old one.
      const key = launchKey(store.getState());
      if (key !== launchedFor) {
        launchedFor = key;
        if (launching) {
          clearRacers();
          launching = false;
          layout();
        }
      }
      // Won: frame the grid and wheel, opening with a burst all the way round.
      const nowSolved = store.getState().game.solved;
      if (nowSolved !== solved) {
        solved = nowSolved;
        // Started again: the launched mascot comes down.
        if (!solved) {
          clearRacers();
          launching = false;
        }
        layout();
        // Only when a word just finished it, not when a game already won is opened (lastReveal is then empty).
        if (solved && store.getState().game.lastReveal) {
          const theme = THEMES[store.getState().wheel.theme];
          for (const loop of victoryLoops()) for (let i = 0; i < loop.length - 1; i += 2) theme.burst(particles, loop[i], 1);
        }
      }
      const cur = store.getState().wheel;
      if (cur === prev) return;
      const theme = THEMES[cur.theme];
      if (cur.selected !== prev.selected) {
        for (const idx of cur.selected) {
          if (prev.selected.includes(idx)) continue;
          const at = letterRegistry.circle(idx);
          if (at) theme.burst(particles, at, 0.6);
        }
      }
      // Celebrate accepted words only; refused ones get the shake instead.
      if (cur.lastSubmission && cur.lastSubmission !== prev.lastSubmission && cur.lastSubmission.verdict === 'ok') {
        for (const idx of cur.lastSubmission.indices) {
          const at = letterRegistry.circle(idx);
          if (at) theme.burst(particles, at, 1.2);
        }
      }
      prev = cur;
    });

    // ---- The frame loop: it runs only while there is something to draw, and stops when the canvases are
    // clear, since a frame callback on every refresh keeps the browser updating the whole page. ----
    function wake() {
      if (raf) return;
      lastFrame = lastRender = performance.now();
      raf = requestAnimationFrame(frame);
    }

    function frame(now: number) {
      // Hold the last frame until the dialog closes (wake() then starts again without a jump).
      if (pausedRef.current) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
      governor.tick(now, now - lastFrame, busy);
      lastFrame = now;

      // Frame cap for slow machines (2ms slack absorbs vsync jitter).
      if (now - lastRender < 1000 / quality.maxFps - 2) return;
      const dt = Math.min(0.05, (now - lastRender) / 1000);
      lastRender = now;
      const t = now / 1000;

      const state = store.getState().wheel;
      const theme = THEMES[state.theme];
      const circles = state.selected.map((i) => letterRegistry.circle(i)).filter((c) => c !== null);
      busy = circles.length > 0 || particles.count > 0 || solved || launching;
      if (!busy && !dirty) {
        // Nothing on screen and nothing to draw: stop until woken.
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }

      const { left, top, width, height } = region;
      back.clearRect(left, top, width, height);
      front.clearRect(left, top, width, height);

      // Halos behind connected letters.
      back.globalCompositeOperation = 'lighter';
      const halo = sprite('glow', theme.palette.accent);
      back.globalAlpha = 0.5;
      for (const c of circles) {
        const size = c.r * 3.6 * (1 + 0.05 * Math.sin(t * 6 + c.x));
        back.drawImage(halo, c.x - size / 2, c.y - size / 2, size, size);
      }
      back.globalAlpha = 1;

      // Won: the theme's cord runs round the wheel and the grid.
      if (solved) {
        victoryLoops().forEach((loop, i) => {
          theme.drawCords(back, loop, t, false, quality, `loop ${i}`);
          theme.emitAlong(particles, loop, dt, `loop ${i}`);
        });
      }

      // Cords, with a loose end following the finger while swiping.
      const pts: Pt[] = circles.map((c) => ({ x: c.x, y: c.y }));
      let looseEnd = false;
      const lastCircle = circles[circles.length - 1];
      if (state.input === 'swipe' && pointer.active && lastCircle) {
        if (Math.hypot(pointer.x - lastCircle.x, pointer.y - lastCircle.y) > lastCircle.r * 0.6) {
          pts.push({ x: pointer.x, y: pointer.y });
          looseEnd = true;
        }
      }
      theme.drawCords(back, pts, t, looseEnd, quality, 'word');
      theme.emitAlong(particles, pts, dt, 'word');

      particles.update(dt);
      particles.draw(front, t);
      // A launched mascot: its trail behind, itself and its scale in front of the sparkles.
      const stage = launching ? launchStage() : null;
      if (stage) drawRacers(back, front, particles, quality, stage, now, dt);
      dirty = busy;

      if (SHOW_FPS && meterRef.current) {
        meterFrames++;
        if (now - meterStart > 500) {
          const fps = Math.round((meterFrames * 1000) / (now - meterStart));
          meterRef.current.textContent = `${fps} fps · ${quality.name} · ${particles.count} particles`;
          meterFrames = 0;
          meterStart = now;
        }
      }
    }
    wakeRef.current = wake;
    wake();

    return () => {
      cancelAnimationFrame(raf);
      launchHooks.wake = () => {};
      unsubscribe();
      observer.disconnect();
      window.removeEventListener('resize', layout);
    };
  }, [store]);

  return (
    <>
      <canvas ref={backRef} className="fx fx-back" aria-hidden />
      <canvas ref={frontRef} className="fx fx-front" aria-hidden />
      {SHOW_FPS && <div ref={meterRef} className="fps-meter" />}
    </>
  );
}

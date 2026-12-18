import { useEffect, useRef } from 'react';
import { sprite } from './sprites';

const LAYERS = 5;
const STARS_PER_LAYER = 18;
const COLORS = ['#ffffff', '#d9c9ff', '#bfe9ff'];

interface Star {
  fx: number;
  fy: number;
  size: number;
  alpha: number;
  color: string;
}

function makeStars(): Star[][] {
  return Array.from({ length: LAYERS }, () =>
    Array.from({ length: STARS_PER_LAYER }, () => ({
      fx: Math.random(),
      fy: Math.random(),
      size: 4 + Math.random() ** 3 * 18,
      alpha: 0.3 + Math.random() * 0.6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    })),
  );
}

/**
 * Background stars. Each layer is painted once; the twinkling is a CSS
 * opacity animation per layer, which the browser runs on the GPU, so the
 * starfield costs nothing per frame.
 */
export function StarField() {
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);

  useEffect(() => {
    const stars = makeStars();
    function paint() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvases.current.forEach((canvas, i) => {
        if (!canvas) return;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        const ctx = canvas.getContext('2d')!;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = 'lighter';
        for (const s of stars[i]) {
          ctx.globalAlpha = s.alpha;
          ctx.drawImage(sprite('star', s.color), s.fx * w - s.size / 2, s.fy * h - s.size / 2, s.size, s.size);
        }
      });
    }
    paint();
    window.addEventListener('resize', paint);
    return () => window.removeEventListener('resize', paint);
  }, []);

  return (
    <div className="starfield" aria-hidden>
      {Array.from({ length: LAYERS }, (_, i) => (
        <canvas key={i} ref={(el) => void (canvases.current[i] = el)} className={`stars stars-${i}`} />
      ))}
    </div>
  );
}

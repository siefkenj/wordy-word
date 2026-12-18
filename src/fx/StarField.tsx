import { useMemo } from 'react';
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
 * Bac/** The star sprite as an image, once per colour. */
const starImages = new Map<string, string>();
function starImage(color: string): string {
  if (!starImages.has(color)) starImages.set(color, sprite('star', color).toDataURL());
  return starImages.get(color)!;
}

/**
 * Background stars, each its own small element twinkling by a CSS opacity animation shared with the rest of
 * its layer (App.css, .stars-N). Small elements keep the cost down: full-screen layers, mostly empty, made
 * phones blend several screens' worth of pixels on every frame.
 */
export function StarField() {
  const stars = useMemo(makeStars, []);
  return (
    <div className="starfield" aria-hidden>
      {stars.flatMap((layer, i) =>
        layer.map((s, j) => (
          <span
            key={`${i}-${j}`}
            className={`star stars-${i}`}
            style={{ left: `${s.fx * 100}%`, top: `${s.fy * 100}%`, width: s.size, height: s.size }}
          >
            <img src={starImage(s.color)} alt="" style={{ opacity: s.alpha }} />
          </span>
        )),
      )}
    </div>
  );
}

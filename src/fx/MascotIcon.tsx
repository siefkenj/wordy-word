import type { ThemeId } from '../store/wheelSlice';
import { MASCOTS, haloOf } from './mascots';

/** A theme's mascot as a small picture, in its halo, as drawn in the launch. */
export function MascotIcon({ theme, className }: { theme: ThemeId; className?: string }) {
  const m = MASCOTS[theme];
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" style={{ filter: `drop-shadow(0 0 2px ${haloOf(m)})` }}>
      {m.shapes.map((d, i) => (
        <path key={i} d={d} fill={m.color} />
      ))}
      {m.cuts?.map((d, i) => (
        <path
          key={`cut-${i}`}
          d={d}
          fill="none"
          stroke="rgba(20, 10, 35, 0.85)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {m.eyes.map(([x, y, r], i) => (
        <circle key={`eye-${i}`} cx={x} cy={y} r={r} fill="#1a1030" />
      ))}
    </svg>
  );
}

import type { CSSProperties } from 'react';
import { START_FUEL, fuelText } from '../game/score';
import { useScore } from '../game/useScore';

/** Fuel at or below this shows as low. */
const LOW = 2;

/**
 * The fuel left, as a bar that empties from full (the fuel a game starts with), above the space keys. Pressing
 * it opens the fuel summary: the game so far, replayed (`onSummary`).
 */
export function FuelGauge({ onSummary }: { onSummary: () => void }) {
  const { fuel } = useScore();
  const level = Math.max(0, Math.min(1, fuel / START_FUEL));
  return (
    <button
      type="button"
      className={fuel <= LOW ? 'fuel-gauge low' : 'fuel-gauge'}
      aria-label={`Fuel ${fuelText(fuel)}`}
      title="Fuel Summary"
      style={{ '--level': `${level * 100}%` } as CSSProperties}
      // Not the start of a swipe.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        onSummary();
        e.currentTarget.blur();
      }}
    >
      {/* Keyed by its value, so each change bumps it. */}
      <span key={fuel} className="fuel-number">
        {fuelText(fuel)}
      </span>
      <span className="fuel-track">
        <span className="fuel-fill" />
        <span className="fuel-word" aria-hidden="true">
          FUEL
        </span>
      </span>
    </button>
  );
}

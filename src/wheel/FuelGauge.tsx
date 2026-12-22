import type { CSSProperties } from 'react';
import { START_FUEL, fuelText } from '../game/score';
import { useScore } from '../game/useScore';

/** Fuel at or below this shows as low. */
const LOW = 2;

/** The fuel left, as a bar that empties from full (the fuel a game starts with), above the space keys. */
export function FuelGauge() {
  const { fuel } = useScore();
  const level = Math.max(0, Math.min(1, fuel / START_FUEL));
  return (
    <div
      className={fuel <= LOW ? 'fuel-gauge low' : 'fuel-gauge'}
      role="meter"
      aria-label="Fuel"
      aria-valuemin={0}
      aria-valuemax={START_FUEL}
      aria-valuenow={fuel}
      aria-valuetext={fuelText(fuel)}
      style={{ '--level': `${level * 100}%` } as CSSProperties}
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
    </div>
  );
}

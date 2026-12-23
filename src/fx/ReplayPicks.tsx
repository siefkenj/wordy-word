import { useSyncExternalStore, type CSSProperties } from 'react';
import type { Competitor } from '../game/competitors';
import { iconSpots } from './launch';
import { MASCOTS } from './mascots';

/**
 * A button over each mascot that has arrived in the launch, and over its icon on the scale (both drawn on the
 * canvas), opening its replay: lane 0 the player's, -1 and 1 the competitors'. A mascot's is no bigger than the
 * mascot, so it covers little of what's under it; an icon's is a little bigger, the icon being small.
 */
export function ReplayPicks({ competitors, onPick }: { competitors: Competitor[]; onPick: (lane: number) => void }) {
  const spots = useSyncExternalStore(iconSpots.subscribe, iconSpots.get);
  return (
    <>
      {spots.map(({ kind, lane, x, y, size }) => {
        const competitor = lane === 0 ? undefined : competitors[lane < 0 ? 0 : 1];
        const label = competitor ? `${MASCOTS[competitor.theme].name}'s Replay` : 'Your Replay';
        return (
          <button
            key={`${kind}-${lane}`}
            type="button"
            className="replay-pick"
            style={{ left: x, top: y, '--size': `${kind === 'mascot' ? size : size + 8}px` } as CSSProperties}
            aria-label={label}
            title={label}
            onClick={(e) => {
              onPick(lane);
              e.currentTarget.blur();
            }}
          />
        );
      })}
    </>
  );
}

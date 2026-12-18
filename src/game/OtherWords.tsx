import { useAppSelector } from '../store';
import { GRID_WIDTH } from './layout';

/** Guesses that don't exactly fill a hidden word's row, stacked above the grid in their columns; the newest is lowest. */
export function OtherWords() {
  const others = useAppSelector((s) => s.game.others);
  const newest = others[others.length - 1];
  return (
    <div className="other-words" aria-label="Other words spelled">
      {/* Re-mounted for each new word, so the stack slides up to make room. */}
      <div key={newest?.id ?? 0} className={newest ? 'other-list pushed' : 'other-list'}>
        {others.map(({ id, word }) => (
          <div key={id} className="other-row" aria-label={word.trimStart()}>
            {Array.from({ length: GRID_WIDTH }, (_, col) => (
              <span key={col}>{word[col] ?? ''}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

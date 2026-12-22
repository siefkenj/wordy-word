import { GRID_WIDTH } from './layout';

/**
 * A guess in the grid's columns, moved right by its leading spaces. Letters past the last column hang off the
 * grid's edge (they match nothing there), without moving the columns.
 */
export function GuessColumns({ word, className, letterClass }: { word: string; className: string; letterClass: string }) {
  const letter = (col: number) => (
    <span key={col} className={letterClass} data-col={col}>
      {word[col]?.trim() ?? ''}
    </span>
  );
  return (
    <span className={`guess-columns ${className}`}>
      {Array.from({ length: GRID_WIDTH }, (_, col) => letter(col))}
      {word.length > GRID_WIDTH && (
        <span className="overhang">{Array.from({ length: word.length - GRID_WIDTH }, (_, k) => letter(GRID_WIDTH + k))}</span>
      )}
    </span>
  );
}

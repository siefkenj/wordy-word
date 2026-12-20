import { useEffect, useRef, useState } from 'react';
import { GRID_WIDTH } from '../game/layout';
import { useAppSelector } from '../store';
import { spelled } from '../store/wheelSlice';

const REFUSAL: Record<string, string> = {
  short: 'Too short',
  unknown: 'Not in the word list',
  repeat: 'Already tried',
};

/** A word in the grid's columns, shifted by its leading spaces. */
function Columns({ word }: { word: string }) {
  return (
    <span className="placed-word">
      {Array.from({ length: GRID_WIDTH }, (_, col) => (
        <span key={col}>{word[col] === ' ' ? '' : (word[col] ?? '')}</span>
      ))}
    </span>
  );
}

/**
 * Under the grid: the word being spelled, in the columns it will be matched against; once sent, it floats away
 * (a hidden word then goes into its row from above the grid: see arrival.ts). Refusals also shake.
 */
export function WordDisplay() {
  const letters = useAppSelector((s) => s.wheel.letters);
  const selected = useAppSelector((s) => s.wheel.selected);
  const rejectCount = useAppSelector((s) => s.wheel.rejectCount);
  const lastSubmission = useAppSelector((s) => s.wheel.lastSubmission);
  const lastReveal = useAppSelector((s) => s.game.lastReveal);
  const displayRef = useRef<HTMLDivElement>(null);
  // The sent word has had its turn once another is being spelled: if that one is called off, the line stays
  // empty rather than showing the sent word (and its rise) again.
  const [spent, setSpent] = useState<number | null>(null);
  if (selected.length > 0 && lastSubmission && lastSubmission.id !== spent) setSpent(lastSubmission.id);

  useEffect(() => {
    if (rejectCount === 0) return;
    displayRef.current?.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-9px)' },
        { transform: 'translateX(8px)' },
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(3px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 320, easing: 'ease-out' },
    );
  }, [rejectCount]);

  const accepted = lastSubmission?.verdict === 'ok';
  const found = accepted ? (lastReveal?.cells.length ?? 0) : 0;

  return (
    <div className="word-display" ref={displayRef}>
      {selected.length > 0 ? (
        <div className="word-spelling">
          <Columns word={spelled(letters, selected)} />
        </div>
      ) : (
        lastSubmission &&
        lastSubmission.id !== spent && (
          <div key={lastSubmission.id} className={accepted ? 'word-submitted' : 'word-submitted refused'}>
            {/* As typed: a hidden word is placed in its own columns only once it reaches the grid. */}
            <Columns word={spelled(letters, lastSubmission.indices)} />
            <small>{accepted ? (found ? `+${found}` : 'No matches') : REFUSAL[lastSubmission.verdict]}</small>
          </div>
        )
      )}
    </div>
  );
}

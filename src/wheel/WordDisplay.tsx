import { useEffect, useRef } from 'react';
import { GRID_WIDTH } from '../game/layout';
import { useAppSelector } from '../store';

const REFUSAL: Record<string, string> = {
  short: 'Too short',
  unknown: 'Not in the word list',
  repeat: 'Already tried',
};

/** A brief float-away of the last submitted word; refusals also shake. */
export function WordDisplay() {
  const rejectCount = useAppSelector((s) => s.wheel.rejectCount);
  const lastSubmission = useAppSelector((s) => s.wheel.lastSubmission);
  const lastReveal = useAppSelector((s) => s.game.lastReveal);
  const displayRef = useRef<HTMLDivElement>(null);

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
      {lastSubmission && (
        <div key={lastSubmission.id} className={accepted ? 'word-submitted' : 'word-submitted refused'}>
          {accepted ? (
            // Shown in the grid's columns, shifted by its leading spaces, as it is matched.
            <span className="placed-word">
              {Array.from({ length: GRID_WIDTH }, (_, col) => (
                <span key={col}>{lastSubmission.word[col] ?? ''}</span>
              ))}
            </span>
          ) : (
            <span>{lastSubmission.word.trimStart()}</span>
          )}
          <small>{accepted ? (found ? `+${found}` : 'No matches') : REFUSAL[lastSubmission.verdict]}</small>
        </div>
      )}
    </div>
  );
}

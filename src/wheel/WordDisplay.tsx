import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { GRID_WIDTH } from '../game/layout';
import { useAppSelector } from '../store';
import { isSpace, spelled } from '../store/wheelSlice';

const REFUSAL: Record<string, string> = {
  short: 'Too short',
  unknown: 'Not in the word list',
  repeat: 'Already tried',
};

/** How long a hidden word takes to slide from where it was spelled to its row's columns. */
export const SLIDE_MS = 300;

/**
 * How many columns the last word moved when it was sent: a hidden word goes to its own row's columns,
 * whatever spaces were typed before it (positive: it moved left). The grid holds its reveal until the slide is over.
 */
export function useSlide(): number {
  return useAppSelector((s) => {
    const sub = s.wheel.lastSubmission;
    if (!sub) return 0;
    const typed = sub.indices.filter((i) => isSpace(s.wheel.letters, i)).length;
    const placed = sub.word.length - sub.word.trimStart().length;
    return typed - placed;
  });
}

/** A word in the grid's columns, shifted by its leading spaces. */
function Columns({ word, slide = 0 }: { word: string; slide?: number }) {
  return (
    <span
      className={slide ? 'placed-word slides' : 'placed-word'}
      style={slide ? ({ '--slide': slide, '--slide-time': `${SLIDE_MS}ms` } as CSSProperties) : undefined}
    >
      {Array.from({ length: GRID_WIDTH }, (_, col) => (
        <span key={col}>{word[col] === ' ' ? '' : (word[col] ?? '')}</span>
      ))}
    </span>
  );
}

/**
 * Under the grid: the word being spelled, in the columns it will be matched against; once sent, it slides
 * into its row's columns if it is a hidden word typed elsewhere, then floats away. Refusals also shake.
 */
export function WordDisplay() {
  const letters = useAppSelector((s) => s.wheel.letters);
  const selected = useAppSelector((s) => s.wheel.selected);
  const rejectCount = useAppSelector((s) => s.wheel.rejectCount);
  const lastSubmission = useAppSelector((s) => s.wheel.lastSubmission);
  const lastReveal = useAppSelector((s) => s.game.lastReveal);
  const slide = useSlide();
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
          <div
            key={lastSubmission.id}
            className={['word-submitted', !accepted && 'refused', slide && 'slid'].filter(Boolean).join(' ')}
            style={slide ? ({ '--slide-time': `${SLIDE_MS}ms` } as CSSProperties) : undefined}
          >
            <Columns word={lastSubmission.word} slide={slide} />
            <small>{accepted ? (found ? `+${found}` : 'No matches') : REFUSAL[lastSubmission.verdict]}</small>
          </div>
        )
      )}
    </div>
  );
}

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useAppSelector } from '../store';
import { BookIcon } from './BookIcon';
import { GRID_WIDTH } from './layout';

/**
 * Guesses that don't exactly fill a hidden word's row, stacked above the grid in their columns; the newest is lowest.
 * Each has a book for its meanings; pressing the stack opens it upwards to show the older ones.
 */
export function OtherWords({ onOpenWord }: { onOpenWord: (word: string) => void }) {
  const others = useAppSelector((s) => s.game.others);
  const newest = others[others.length - 1];
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // How far the open stack may reach up the page.
  const [room, setRoom] = useState(0);

  // The newest word stays in view: when a word is added, another game opens, or the stack opens or closes.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [others, open, room]);

  useLayoutEffect(() => {
    if (open) setRoom(boxRef.current!.getBoundingClientRect().bottom - 8);
  }, [open]);

  // Pressing elsewhere or Escape closes it.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Element;
      // A word's meanings, opened from the stack, keep it open underneath.
      if (!boxRef.current?.contains(target) && !target.closest('.word-card-backdrop')) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Nothing older to show: nothing to open.
  const canOpen = others.length > 3;
  useEffect(() => {
    if (!canOpen) setOpen(false);
  }, [canOpen]);

  return (
    <div
      ref={boxRef}
      className={['other-words', open && 'open', canOpen && 'more'].filter(Boolean).join(' ')}
      aria-label="Other words spelled"
      aria-expanded={canOpen ? open : undefined}
      onClick={() => canOpen && setOpen((o) => !o)}
    >
      {canOpen && !open && <span className="other-more">+{others.length - 3}</span>}
      <div ref={scrollRef} className="other-scroll" style={{ '--room': `${room}px` } as CSSProperties}>
        {/* Re-mounted for each new word, so the stack slides up to make room. */}
        <div key={newest?.id ?? 0} className={newest ? 'other-list pushed' : 'other-list'}>
          {others.map(({ id, word }) => (
            <div key={id} className="other-row" aria-label={word.trimStart()}>
              <span className="book-slot" />
              {Array.from({ length: GRID_WIDTH }, (_, col) => (
                <span key={col} className="other-letter">
                  {word[col] ?? ''}
                </span>
              ))}
              <span className="book-slot">
                <button
                  type="button"
                  className="book"
                  aria-label={`Meanings of ${word.trimStart()}`}
                  title={`Meanings of ${word.trimStart()}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenWord(word.trimStart());
                    e.currentTarget.blur();
                  }}
                >
                  <BookIcon />
                </button>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

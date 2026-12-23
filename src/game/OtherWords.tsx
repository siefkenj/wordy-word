import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useAppSelector } from '../store';
import { letterRegistry } from '../wheel/letterRegistry';
import { ARRIVE_MOVE_MS, useArrival } from './arrival';
import { BookIcon } from './BookIcon';
import { GuessColumns } from './GuessColumns';
import { GRID_WIDTH } from './layout';

/**
 * Guesses that don't exactly fill a hidden word's row, stacked above the grid in their columns; the newest is lowest.
 * Each has a book for its meanings; pressing the stack opens it upwards to show the older ones.
 * A hidden word just sent joins them for a moment, then its letters move down into its row and it leaves.
 */
export function OtherWords({ onOpenWord }: { onOpenWord: (word: string) => void }) {
  const others = useAppSelector((s) => s.game.others);
  const offsets = useAppSelector((s) => s.game.offsets);
  const newest = others[others.length - 1];
  const { arrival, phase } = useArrival();
  const arrivingRef = useRef<HTMLDivElement>(null);
  // A hidden word that has gone into its row, while nothing has joined the stack since: the stack settles back down.
  const [left, setLeft] = useState<{ id: number; count: number } | null>(null);
  const [prevArrival, setPrevArrival] = useState(arrival);
  if (arrival !== prevArrival) {
    setPrevArrival(arrival);
    setLeft(prevArrival && !arrival ? { id: prevArrival.id, count: others.length } : null);
  }
  const settling = left !== null && left.count === others.length;
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // How far the open stack may reach up the page.
  const [room, setRoom] = useState(0);

  // The newest word stays in view: when a word is added, another game opens, or the stack opens or closes.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [others, open, room, arrival]);

  // The arriving word's letters move from the stack to their row's tiles (and are gone when they land).
  useLayoutEffect(() => {
    if (phase !== 'move' || !arrival) return;
    const from = arrivingRef.current;
    const to = letterRegistry.grid()?.children[arrival.row];
    if (!from || !to) return;
    const lead = arrival.typed.length - arrival.typed.trimStart().length;
    const flying: HTMLElement[] = [];
    for (let col = lead; col < arrival.typed.length; col++) {
      const source = from.querySelector<HTMLElement>(`[data-col="${col}"]`);
      // A grid row's children are its book slot, then a tile per column.
      const target = to.children[1 + offsets[arrival.row] + col - lead] as HTMLElement | undefined;
      if (!source || !target) continue;
      const a = source.getBoundingClientRect();
      const b = target.getBoundingClientRect();
      const look = getComputedStyle(source);
      const letter = document.createElement('span');
      letter.className = 'arriving-letter';
      letter.textContent = arrival.typed[col];
      Object.assign(letter.style, {
        left: `${a.left}px`,
        top: `${a.top}px`,
        width: `${a.width}px`,
        height: `${a.height}px`,
        fontFamily: look.fontFamily,
        fontSize: look.fontSize,
      });
      // Inside the page, for its colours.
      (from.closest('.app') ?? document.body).append(letter);
      const dx = b.left + b.width / 2 - (a.left + a.width / 2);
      const dy = b.top + b.height / 2 - (a.top + a.height / 2);
      // The grid's letters are 0.62 of a tile, the stack's 0.5.
      letter.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(1.24)` }], {
        duration: ARRIVE_MOVE_MS,
        easing: 'cubic-bezier(0.5, 0, 0.6, 1)',
        fill: 'forwards',
      });
      flying.push(letter);
    }
    return () => flying.forEach((letter) => letter.remove());
  }, [phase, arrival, offsets]);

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
      {/* More words above the three shown. */}
      {canOpen && !open && (
        <span className="other-more">
          <span aria-hidden="true">⋮</span>
          <span className="visually-hidden">{others.length - 3} more</span>
        </span>
      )}
      <div ref={scrollRef} className="other-scroll" style={{ '--room': `${room}px` } as CSSProperties}>
        {/* Re-mounted for each new word, so the stack slides up to make room (and back down once a hidden word has left). */}
        <div
          key={arrival ? `arriving-${arrival.id}` : settling ? `left-${left.id}` : (newest?.id ?? 0)}
          className={arrival || newest ? `other-list ${settling && !arrival ? 'settled' : 'pushed'}` : 'other-list'}
        >
          {others.map(({ id, word }) => {
            const book = (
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
            );
            // A word running past the grid's edge has its book on the left, clear of the letters.
            const overhangs = word.length > GRID_WIDTH;
            return (
              <div key={id} className="other-row" aria-label={word.trimStart()}>
                <span className="book-slot">{overhangs && book}</span>
                <GuessColumns word={word} className="other-columns" letterClass="other-letter" />
                <span className="book-slot">{!overhangs && book}</span>
              </div>
            );
          })}
          {arrival && (
            <div ref={arrivingRef} className={phase === 'move' ? 'other-row arriving moving' : 'other-row arriving'} aria-hidden="true">
              <span className="book-slot" />
              <GuessColumns word={arrival.typed} className="other-columns" letterClass="other-letter" />
              <span className="book-slot" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

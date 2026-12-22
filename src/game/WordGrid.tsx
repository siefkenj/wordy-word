import { useAppSelector } from '../store';
import { isSpace } from '../store/wheelSlice';
import { letterRegistry } from '../wheel/letterRegistry';
import { useArrival } from './arrival';
import { GRID_WIDTH } from './layout';
import { OtherWords } from './OtherWords';
import { rowFilled } from './rules';
import { BookIcon } from './BookIcon';
import { guessFill } from './guessFill';
import { useScore } from './useScore';

/**
 * The hidden words, one per row, each starting in its own column; letters show once
 * revealed, coloured by the guess that revealed them.
 */
export function WordGrid({ onOpenWord }: { onOpenWord: (word: string) => void }) {
  const words = useAppSelector((s) => s.game.words);
  const offsets = useAppSelector((s) => s.game.offsets);
  const revealed = useAppSelector((s) => s.game.revealed);
  const lastReveal = useAppSelector((s) => s.game.lastReveal);
  // Leading spaces in the word being spelled: the columns before it are out of its reach.
  const shift = useAppSelector((s) => s.wheel.selected.filter((i) => isSpace(s.wheel.letters, i)).length);

  const guesses = useAppSelector((s) => s.game.guesses);
  const { unlocks } = useScore();
  // A hidden word just sent fills its row once its letters have come down into it.
  const { arrival } = useArrival();
  // The row the word sent last went into, if it was a hidden word going into its row.
  const sentRow = useAppSelector((s) => {
    const sub = s.wheel.lastSubmission;
    return sub?.verdict === 'ok' ? rowFilled(sub.word, s.game.words, s.game.offsets) : -1;
  });
  // Order within the latest reveal, so newly found letters pop in one after another; those of the hidden
  // word's own row all at once, as its letters land there together.
  const freshOrder = new Map(lastReveal?.cells.map(([r, c], i) => [`${r}:${c}`, r === sentRow ? 0 : i]) ?? []);
  // Rows the last word unlocked: each shows the fuel it gave back, once its letters are in.
  const gained = lastReveal ? (unlocks[guesses.length - 1] ?? []) : [];
  const gainDelay = (r: number) =>
    Math.max(0, ...lastReveal!.cells.filter(([row]) => row === r).map(([, c]) => freshOrder.get(`${r}:${c}`)!)) * 70 + 450;

  return (
    <div className="word-grid" aria-label="Hidden words">
      <OtherWords onOpenWord={onOpenWord} />
      {/* One lasting ref, so the grid stays registered through re-renders (OtherWords reads it as they happen). */}
      <div className="grid-rows" ref={letterRegistry.setGrid}>
        {words.map((word, r) => {
          const solved = revealed[r].every((g) => g !== null);
          return (
            <div key={r} className={solved ? 'grid-row solved' : 'grid-row'} aria-label={solved ? word : `${word.length} letters`}>
              {/* Balances the book button on the right, keeping the columns centred; a row just unlocked shows its fuel here. */}
              <span className="book-slot">
                {gained.includes(r) && (
                  <span key={lastReveal!.id} className="fuel-gain" aria-hidden="true" style={{ animationDelay: `${gainDelay(r)}ms` }}>
                    +1 fuel
                  </span>
                )}
              </span>
              {Array.from({ length: GRID_WIDTH }, (_, col) => {
                const c = col - offsets[r];
                const ch = word[c];
                if (!ch) return <span key={`gap-${col}`} className="grid-tile gap" />;
                const waiting = arrival?.row === r && freshOrder.has(`${r}:${c}`);
                const by = waiting ? null : revealed[r][c];
                const shown = by !== null;
                const fresh = waiting ? undefined : freshOrder.get(`${r}:${c}`);
                return (
                  <span
                    // Re-mount newly revealed tiles so their animation plays.
                    key={fresh !== undefined ? `${c}-${lastReveal!.id}` : c}
                    className={['grid-tile', shown && `shown ${guessFill(by)}`, fresh !== undefined && 'fresh', col < shift && 'out-of-reach']
                      .filter(Boolean)
                      .join(' ')}
                    style={fresh !== undefined ? { animationDelay: `${fresh * 70}ms` } : undefined}
                  >
                    {shown ? ch : ''}
                  </span>
                );
              })}
              <span className="book-slot">
                {solved && (
                  <button
                    type="button"
                    className="book"
                    aria-label={`Meanings of ${word}`}
                    title={`Meanings of ${word}`}
                    onClick={(e) => {
                      onOpenWord(word);
                      e.currentTarget.blur();
                    }}
                  >
                    <BookIcon />
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

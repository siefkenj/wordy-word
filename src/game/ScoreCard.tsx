import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { MascotIcon } from '../fx/MascotIcon';
import { MASCOTS } from '../fx/mascots';
import { useAppSelector } from '../store';
import { useDialog } from '../useDialog';
import type { Competitor } from './competitors';
import { guessFill } from './guessFill';
import { GRID_WIDTH } from './layout';
import { GuessStack } from './GuessStack';
import { revealedBy } from './rules';
import { START_FUEL, fuelText, scoreOf } from './score';

/** Pauses (ms) before the first word, between words (at most; a long game goes faster), and around the unlocked rows. */
const START = 400;
const WORD_BEAT = 450;
const ALL_WORDS = 4000;
const UNLOCK_BEAT = 600;

/**
 * How the fuel adds up, played out on a small copy of the grid: the words go in again one by one, each
 * shown under the grid in its columns as its letters light up, each taking 1 fuel; then each unlocked row gets
 * "+1 fuel" and gives 1 back; then the fuel left. The player's game (as a fuel summary, with how fuel works,
 * when `summary`), or a competitor's (titled with its mascot). Pressing the card skips to the end.
 */
export function ScoreCard({
  onClose,
  onOpenWord,
  covered,
  competitor,
  summary,
}: {
  onClose: () => void;
  /** Opens a word's meanings, from the word list (over this card, which is then `covered`). */
  onOpenWord: (word: string) => void;
  covered: boolean;
  competitor?: Competitor;
  summary?: boolean;
}) {
  const ownGuesses = useAppSelector((s) => s.game.guesses);
  const words = useAppSelector((s) => s.game.words);
  const offsets = useAppSelector((s) => s.game.offsets);
  const ownRevealed = useAppSelector((s) => s.game.revealed);
  const guesses = competitor?.guesses ?? ownGuesses;
  const revealed = useMemo(
    () => (competitor ? revealedBy(words, offsets, competitor.guesses) : ownRevealed),
    [competitor, words, offsets, ownRevealed],
  );
  const { fuel, unlocks } = useMemo(() => scoreOf(words, revealed, guesses), [words, revealed, guesses]);
  const title = competitor ? `${MASCOTS[competitor.theme].name}'s Replay` : summary ? 'Fuel Summary' : 'Your Replay';
  // The unlocked rows, in the order they were unlocked.
  const unlockOrder = unlocks.flat();

  const total = guesses.length;
  const end = total + unlockOrder.length + 1;
  // The words sent, in order, in place of the grid (from the History button, once the recap is done).
  const [historyOpen, setHistoryOpen] = useState(false);
  // The grid's height, so the word list takes just its room (and scrolls in it) and nothing else moves.
  const recapRef = useRef<HTMLDivElement>(null);
  const [recapHeight, setRecapHeight] = useState<number | null>(null);
  const [step, setStep] = useState(() => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? end : 0));
  useEffect(() => {
    if (step >= end) return;
    const wait = step === 0 ? START : step < total ? Math.min(WORD_BEAT, ALL_WORDS / total) : UNLOCK_BEAT;
    const timer = setTimeout(() => setStep((s) => s + 1), wait);
    return () => clearTimeout(timer);
  }, [step, end, total]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const backdrop = useDialog(onClose);
  const wordsShown = Math.min(step, total);
  const unlockedShown = Math.max(0, Math.min(step - total, unlockOrder.length));
  const done = step >= end;
  const running = START_FUEL - wordsShown + unlockedShown;
  // The word going in now (none once they all have).
  const latest = step >= 1 && step <= total ? step - 1 : null;

  return (
    <div className="score-backdrop" {...backdrop} inert={covered}>
      <section className="score-card" role="dialog" aria-modal="true" aria-label={title} onClick={() => setStep(end)}>
        <header>
          <h2>
            {competitor && <MascotIcon theme={competitor.theme} className="score-mascot" />}
            {title}
          </h2>
          <button type="button" className="close" aria-label="Close" title="Close" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="dialog-body">
          {summary && (
            <ul className="score-notes">
              <li>Guessing words costs fuel</li>
              <li>Indirectly revealing words gives bonus fuel</li>
            </ul>
          )}

          {/* The word list, once opened, in place of the grid. */}
          <div
            ref={recapRef}
            className={historyOpen ? 'score-recap listing' : 'score-recap'}
            style={historyOpen && recapHeight ? ({ '--recap-height': `${recapHeight}px` } as CSSProperties) : undefined}
          >
            {historyOpen ? (
              <GuessStack guesses={guesses} words={words} unlocks={unlocks} onOpenWord={onOpenWord} />
            ) : (
              <div className="score-grid" aria-hidden="true">
                {words.map((word, r) => {
                  const finished = Math.max(...revealed[r].map((g) => g ?? Infinity)) < wordsShown;
                  const unlockedAt = unlockOrder.indexOf(r);
                  const gained = unlockedAt !== -1 && unlockedAt < unlockedShown;
                  const unlocking = unlockedAt !== -1 && unlockedAt === unlockedShown - 1 && !done;
                  return (
                    <div key={r} className={['grid-row', finished && 'solved', unlocking && 'unlocking'].filter(Boolean).join(' ')}>
                      <span className="book-slot">{gained && <span className="fuel-gain">+1 fuel</span>}</span>
                      {Array.from({ length: GRID_WIDTH }, (_, col) => {
                        const c = col - offsets[r];
                        if (!word[c]) return <span key={col} className="grid-tile gap" />;
                        const by = revealed[r][c];
                        const shown = by !== null && by < wordsShown;
                        return (
                          <span
                            // Re-mounted as the word that reveals it goes in, so its reveal plays.
                            key={by === latest ? `${col}-in` : col}
                            className={['grid-tile', shown && `shown ${guessFill(by)}`, by === latest && 'fresh'].filter(Boolean).join(' ')}
                          >
                            {shown ? word[c] : ''}
                          </span>
                        );
                      })}
                      <span className="book-slot" />
                    </div>
                  );
                })}
                {/* The word going in, in its columns. */}
                <div className="grid-row score-word">
                  <span className="book-slot" />
                  {Array.from({ length: GRID_WIDTH }, (_, col) => (
                    <span
                      key={latest === null ? col : `${latest}-${col}`}
                      className={`score-letter ${latest === null ? '' : guessFill(latest)}`}
                    >
                      {latest === null ? '' : (guesses[latest][col] ?? '').trim()}
                    </span>
                  ))}
                  <span className="book-slot" />
                </div>
              </div>
            )}

            {/* Once the recap is done, where each word showed as it went in: shows the word list in place of the grid, and back. */}
            {done && guesses.length > 0 && (
              <button
                type="button"
                className="score-history-toggle"
                aria-expanded={historyOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!historyOpen) setRecapHeight(recapRef.current?.offsetHeight ?? null);
                  setHistoryOpen((o) => !o);
                  e.currentTarget.blur();
                }}
              >
                History <span aria-hidden="true">◷</span>
              </button>
            )}
          </div>

          <div className="score-line">
            <span>Starting Fuel</span>
            <span className="score-count">{START_FUEL}</span>
          </div>
          <div className="score-line">
            <span>Guessed Words</span>
            <span className="score-count">{wordsShown ? `−${wordsShown}` : '0'}</span>
          </div>
          <div className={step > total ? 'score-line' : 'score-line waiting'}>
            <span>Bonus</span>
            <span className="score-count">{unlockedShown ? `+${unlockedShown}` : '0'}</span>
          </div>

          <div className={done ? 'score-total done' : 'score-total'}>
            <span>Remaining Fuel</span>
            {/* Keyed by its value, so each change bumps it. */}
            <span key={done ? 'done' : running} className="score-number">
              {fuelText(done ? fuel : running)}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

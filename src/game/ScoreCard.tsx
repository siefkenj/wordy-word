import { useEffect, useState } from 'react';
import { useAppSelector } from '../store';
import { useDialog } from '../useDialog';
import { guessFill } from './guessFill';
import { GRID_WIDTH } from './layout';
import { START_FUEL, fuelText } from './score';
import { useScore } from './useScore';

/** Pauses (ms) before the first word, between words (at most; a long game goes faster), and around the unlocked rows. */
const START = 400;
const WORD_BEAT = 450;
const ALL_WORDS = 4000;
const UNLOCK_BEAT = 600;

/**
 * How the fuel adds up, played out on a small copy of the grid: the words go in again one by one, each
 * shown under the grid in its columns as its letters light up, each taking 1 fuel; then each unlocked row gets
 * its ◆ and gives 1 back; then the fuel left. Pressing the card skips to the end.
 */
export function ScoreCard({ onClose }: { onClose: () => void }) {
  const guesses = useAppSelector((s) => s.game.guesses);
  const words = useAppSelector((s) => s.game.words);
  const offsets = useAppSelector((s) => s.game.offsets);
  const revealed = useAppSelector((s) => s.game.revealed);
  const { fuel, rows, unlocks } = useScore();
  // The unlocked rows, in the order they were unlocked.
  const unlockOrder = unlocks.flat();

  const total = guesses.length;
  const end = total + unlockOrder.length + 1;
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
    <div className="score-backdrop" {...backdrop}>
      <section className="score-card" role="dialog" aria-modal="true" aria-label={`Fuel ${fuelText(fuel)}`} onClick={() => setStep(end)}>
        <header>
          <h2>Solved</h2>
          <button type="button" className="close" aria-label="Close" title="Close" onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="score-grid" aria-hidden="true">
          {words.map((word, r) => {
            const finished = Math.max(...revealed[r].map((g) => g ?? Infinity)) < wordsShown;
            const unlockedAt = unlockOrder.indexOf(r);
            const marked = rows[r] === 'spelled' ? finished : unlockedAt !== -1 && unlockedAt < unlockedShown;
            const unlocking = unlockedAt !== -1 && unlockedAt === unlockedShown - 1 && !done;
            return (
              <div key={r} className={['grid-row', finished && 'solved', unlocking && 'unlocking'].filter(Boolean).join(' ')}>
                <span className="book-slot">
                  {marked && <span className={rows[r] === 'unlocked' ? 'row-mark unlocked' : 'row-mark'}>{rows[r] === 'unlocked' ? '◆' : '○'}</span>}
                </span>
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
              <span key={latest === null ? col : `${latest}-${col}`} className={`score-letter ${latest === null ? '' : guessFill(latest)}`}>
                {latest === null ? '' : (guesses[latest][col] ?? '').trim()}
              </span>
            ))}
            <span className="book-slot" />
          </div>
        </div>

        <div className="score-line">
          <span>Start</span>
          <span className="score-count">{START_FUEL}</span>
        </div>
        <div className="score-line">
          <span>Words</span>
          <span className="score-count">{wordsShown ? `−${wordsShown}` : '0'}</span>
        </div>
        <div className={step > total ? 'score-line' : 'score-line waiting'}>
          <span>Bonus</span>
          <span className="score-count">{unlockedShown ? `+${unlockedShown}` : '0'}</span>
        </div>

        <div className={done ? 'score-total done' : 'score-total'}>
          <span>Fuel</span>
          {/* Keyed by its value, so each change bumps it. */}
          <span key={done ? 'done' : running} className="score-number">
            {fuelText(done ? fuel : running)}
          </span>
        </div>
      </section>
    </div>
  );
}

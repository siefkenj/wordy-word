import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { savedDays } from '../store/savedGames';
import { dayOpened } from '../store/thunks';
import { guessFill } from './guessFill';
import { FIRST_DAY } from './puzzle';
import { TODAY } from './today';
import { useDialog } from '../useDialog';

/** The day `n` days from `day` (both YYYY-MM-DD). */
function addDays(day: string, n: number): string {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

/** "Dec 17" for 2026-12-17. */
const shortDate = (day: string) =>
  new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/**
 * The words spelled on the open day, in order, each numbered in the colour it gave the grid; pressing one
 * opens its meanings. Other days, back to the first and up to today, open from here.
 */
export function History({ onClose, onOpenWord, covered }: { onClose: () => void; onOpenWord: (word: string) => void; covered: boolean }) {
  const dispatch = useAppDispatch();
  const day = useAppSelector((s) => s.game.dayKey);
  const guesses = useAppSelector((s) => s.game.guesses);
  // Read again whenever the open day or its words change (playing a day saves it).
  const played = savedDays();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const open = (d: string) => dispatch(dayOpened(d));
  const backdrop = useDialog(onClose);
  // The date as typed: the browser reports each digit of a year as its own (out-of-range) date, so the
  // field keeps what is typed and the day opens once it is a whole date that can be played.
  const [draft, setDraft] = useState(day);
  useEffect(() => setDraft(day), [day]);

  return (
    <div className="history-backdrop" {...backdrop} inert={covered}>
      <section className="history" role="dialog" aria-modal="true" aria-label="History">
        <header>
          <h2>History</h2>
          <button type="button" className="close" aria-label="Close" title="Close" onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="day-picker">
          <button
            type="button"
            className="day-step"
            aria-label="Previous day"
            title="Previous day"
            disabled={day <= FIRST_DAY}
            onClick={() => open(addDays(day, -1))}
          >
            ‹
          </button>
          <input
            type="date"
            aria-label="Day"
            value={draft}
            min={FIRST_DAY}
            max={TODAY}
            onChange={(e) => {
              const typed = e.currentTarget.value;
              setDraft(typed);
              if (typed >= FIRST_DAY && typed <= TODAY) open(typed);
            }}
            onBlur={() => setDraft(day)}
          />
          <button
            type="button"
            className="day-step"
            aria-label="Next day"
            title="Next day"
            disabled={day >= TODAY}
            onClick={() => open(addDays(day, 1))}
          >
            ›
          </button>
          {day !== TODAY && (
            <button type="button" className="to-today" onClick={() => open(TODAY)}>
              Jump to Today
            </button>
          )}
        </div>

        {guesses.length ? (
          <ol className="guess-list">
            {guesses.map((guess, i) => (
              <li key={i}>
                <button type="button" title={`Meanings of ${guess.trimStart()}`} onClick={() => onOpenWord(guess.trimStart())}>
                  <span className={`order ${guessFill(i)}`}>{i + 1}</span>
                  {guess.trimStart()}
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">None yet</p>
        )}

        {played.length > 0 && (
          <>
            <h3 className="days-played">Days played</h3>
            <div className="played-days">
              {played.map((d) => (
                <button key={d} type="button" className={d === day ? 'active' : ''} aria-pressed={d === day} onClick={() => open(d)}>
                  {shortDate(d)}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

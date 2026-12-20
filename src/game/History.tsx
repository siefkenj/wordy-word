import { useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../store';
import { playedWith } from '../store/gameSlice';
import { savedDays } from '../store/savedGames';
import { dayOpened } from '../store/thunks';
import { guessFill } from './guessFill';
import { FIRST_DAY } from './puzzle';
import { TODAY } from './today';
import { scoreOf } from './score';
import { useDialog } from '../useDialog';

/** The day `n` days from `day` (both YYYY-MM-DD). */
function addDays(day: string, n: number): string {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

/** "Dec 17" for 2026-12-17. */
const shortDate = (day: string) =>
  new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** One play's score and its words in order, each numbered in the colour it gave the grid; pressing one opens its meanings. */
function Play({
  title,
  words,
  revealed,
  guesses,
  solved,
  onOpenWord,
}: {
  title: string | null;
  words: string[];
  revealed: (number | null)[][];
  guesses: string[];
  solved: boolean;
  onOpenWord: (word: string) => void;
}) {
  const { unlocked, score, unlocks } = useMemo(() => scoreOf(words, revealed, guesses), [words, revealed, guesses]);
  return (
    <section className="play">
      {title && <h3 className="play-title">{title}</h3>}
      {guesses.length > 0 && (
        <p className="day-score">
          {solved ? `Score ${score}` : 'Not finished'}
          {unlocked > 0 ? ` · ${guesses.length} words − ${unlocked} unlocked` : !solved && ` · ${guesses.length} ${guesses.length === 1 ? 'word' : 'words'}`}
        </p>
      )}
      {guesses.length ? (
        <ol className="guess-list">
          {guesses.map((guess, i) => (
            <li key={i}>
              <button type="button" title={`Meanings of ${guess.trimStart()}`} onClick={() => onOpenWord(guess.trimStart())}>
                <span className={`order ${guessFill(i)}`}>{i + 1}</span>
                {guess.trimStart()}
                {unlocks[i].length > 0 && (
                  <span
                    className="unlocks"
                    role="img"
                    title={`Unlocked ${unlocks[i].map((r) => words[r]).join(' and ')}`}
                    aria-label={`Unlocked ${unlocks[i].map((r) => words[r]).join(' and ')}`}
                  >
                    ◆
                  </span>
                )}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">None yet</p>
      )}
    </section>
  );
}

/**
 * The words spelled on the open day, in order, each numbered in the colour it gave the grid; pressing one
 * opens its meanings. Other days, back to the first and up to today, open from here, and the button at the
 * bottom goes to the open day's game.
 */
export function History({ onClose, onOpenWord, covered }: { onClose: () => void; onOpenWord: (word: string) => void; covered: boolean }) {
  const dispatch = useAppDispatch();
  const day = useAppSelector((s) => s.game.dayKey);
  const game = useAppSelector((s) => s.game);
  // Earlier plays of this level, the latest first.
  const earlier = useMemo(() => game.earlier.map((guesses) => playedWith(game, guesses)).reverse(), [game]);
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

        <Play
          title={earlier.length ? `Play ${earlier.length + 1}` : null}
          words={game.words}
          revealed={game.revealed}
          guesses={game.guesses}
          solved={game.solved}
          onOpenWord={onOpenWord}
        />
        {earlier.map((play, i) => (
          <Play
            key={earlier.length - i}
            title={`Play ${earlier.length - i}`}
            words={play.words}
            revealed={play.revealed}
            guesses={play.guesses}
            solved={play.solved}
            onOpenWord={onOpenWord}
          />
        ))}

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

        {/* The open day is already the one behind the dialog: this goes to it. */}
        <footer className="history-footer">
          <button type="button" className="play-day" onClick={onClose}>
            {game.solved ? 'View' : 'Play'} {day === TODAY ? 'today' : shortDate(day)}
          </button>
        </footer>
      </section>
    </div>
  );
}

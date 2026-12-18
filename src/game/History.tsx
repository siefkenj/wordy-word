import { useEffect } from 'react';
import { useAppSelector } from '../store';
import { guessFill } from './guessFill';

/** The words spelled today, in order, each numbered in the colour it gave the grid; pressing one opens its meanings. */
export function History({ onClose, onOpenWord }: { onClose: () => void; onOpenWord: (word: string) => void }) {
  const guesses = useAppSelector((s) => s.game.guesses);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="history-backdrop" onClick={onClose}>
      <section className="history" role="dialog" aria-label="History" onClick={(e) => e.stopPropagation()}>
        <header>
          <h2>History</h2>
          <button type="button" className="close" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </header>
        {guesses.length ? (
          <ol className="guess-list">
            {guesses.map((guess, i) => (
              <li key={i}>
                <button type="button" onClick={() => onOpenWord(guess.trimStart())}>
                  <span className={`order ${guessFill(i)}`}>{i + 1}</span>
                  {guess.trimStart()}
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="empty">None yet</p>
        )}
      </section>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useAppSelector } from '../store';
import { BookIcon } from './BookIcon';
import { definitionsOf, loadedDefinitionsOf, parseDefinition } from './definitions';
import { guessFill } from './guessFill';
import { WiktionaryCredit } from './WiktionaryCredit';
import { wordLog } from './wordLog';

/** A word's definition under its entry; nothing while loading or when there is none. */
function Meaning({ entry }: { entry: string | undefined }) {
  if (!entry) return null;
  const { base, senses } = parseDefinition(entry);
  return (
    <span className="meaning">
      {base && <span className="base">form of {base}</span>}
      {senses.map(({ pos, text }, i) => (
        <span key={i} className="sense">
          <em>{pos}</em> {text}
        </span>
      ))}
    </span>
  );
}

/** The History: hidden words completed so far, and every word tried, with definitions. */
export function Dictionary({ onClose, onOpenWord }: { onClose: () => void; onOpenWord: (word: string) => void }) {
  const hidden = useAppSelector((s) => s.game.words);
  const offsets = useAppSelector((s) => s.game.offsets);
  const guesses = useAppSelector((s) => s.game.guesses);
  const { tried, completed } = useMemo(() => wordLog(hidden, offsets, guesses), [hidden, offsets, guesses]);

  // Definitions of every listed word. They are usually fetched ahead of time (App's usePrefetchMeanings); if
  // not, the list appears once they are in, rather than growing as they arrive.
  const words = useMemo(() => [...completed.map((c) => c.word), ...tried.map((t) => t.word.trimStart())], [completed, tried]);
  const [fetched, setFetched] = useState<{ words: string[]; definitions: Record<string, string> } | null>(null);
  const definitions = fetched?.words === words ? fetched.definitions : loadedDefinitionsOf(words);
  useEffect(() => {
    if (definitions) return;
    let current = true;
    definitionsOf(words).then((found) => current && setFetched({ words, definitions: found }));
    return () => {
      current = false;
    };
  }, [words, definitions]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="dictionary-backdrop" onClick={onClose}>
      {definitions && (
        <section className="dictionary" role="dialog" aria-label="History" onClick={(e) => e.stopPropagation()}>
          <header>
            <h2>History</h2>
            <button type="button" className="close" aria-label="Close" onClick={onClose}>
              ✕
            </button>
          </header>

          <h3>
            Completed <span>{completed.length} of {hidden.length}</span>
          </h3>
          {completed.length ? (
            <ul className="word-list">
              {completed.map(({ word, spelled }) => (
                <li key={word}>
                  <span className="entry">
                    {word}
                    <button type="button" className="book" aria-label={`Meanings of ${word}`} onClick={() => onOpenWord(word)}>
                      <BookIcon />
                    </button>
                  </span>
                  <span className="note">{spelled ? 'spelled' : 'revealed'}</span>
                  <Meaning entry={definitions[word]} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">None yet</p>
          )}

          <h3>
            Tried <span>{tried.length}</span>
          </h3>
          {tried.length ? (
            <ul className="word-list">
              {tried
                .map((t, i) => ({ ...t, i }))
                .reverse()
                .map(({ word, found, i }) => (
                  <li key={word}>
                    <span className="entry">
                      <span className={`swatch ${guessFill(i)}`} />
                      {/* Leading spaces shifted the word right. */}
                      <span className="shift">{'␣'.repeat(word.length - word.trimStart().length)}</span>
                      {word.trimStart()}
                      <button type="button" className="book" aria-label={`Meanings of ${word.trimStart()}`} onClick={() => onOpenWord(word.trimStart())}>
                        <BookIcon />
                      </button>
                    </span>
                    <span className="note">{found ? `+${found}` : 'no new letters'}</span>
                    <Meaning entry={definitions[word.trimStart()]} />
                  </li>
                ))}
            </ul>
          ) : (
            <p className="empty">None yet</p>
          )}
          {Object.keys(definitions).length > 0 && <WiktionaryCredit />}
        </section>
      )}
    </div>
  );
}

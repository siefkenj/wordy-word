import { useEffect, useState } from 'react';
import { lexiconEntry, loadedLexiconEntry, type LexiconEntry, type SenseGroup } from './definitions';
import { WiktionaryCredit } from './WiktionaryCredit';

const POS_NAMES: Record<string, string> = {
  noun: 'noun',
  verb: 'verb',
  adj: 'adjective',
  adv: 'adverb',
  prep: 'preposition',
  conj: 'conjunction',
  pron: 'pronoun',
  intj: 'interjection',
  det: 'determiner',
  num: 'number',
  article: 'article',
  particle: 'particle',
  contraction: 'contraction',
};

/** Parts of speech with their meanings, examples, similar words and origins. */
function Groups({ groups }: { groups: SenseGroup[] }) {
  return groups.map(({ pos, senses, ety }, g) => (
    <div key={g} className="pos-group">
      <h3>{POS_NAMES[pos] ?? pos}</h3>
      <ol>
        {senses.map((sense, i) => (
          <li key={i}>
            <p className="def">{sense.def}</p>
            {sense.ex?.map((ex) => (
              <p key={ex} className="example">
                “{ex}”
              </p>
            ))}
            {sense.syn && (
              <p className="related">
                <span>Similar:</span> {sense.syn.join(', ')}
              </p>
            )}
            {sense.kind && (
              <p className="related">
                <span>A kind of:</span> {sense.kind}
              </p>
            )}
          </li>
        ))}
      </ol>
      {ety && (
        <p className="origin">
          <span>Origin:</span> {ety}
        </p>
      )}
    </div>
  ));
}

/** "simple past of run", with the word it is a form of picked out. */
function FormNote({ note, base }: { note: string; base: string }) {
  const at = note.lastIndexOf(base);
  if (at === -1) return <p className="base">{note}</p>;
  return (
    <p className="base">
      {note.slice(0, at)}
      <strong>{base}</strong>
      {note.slice(at + base.length)}
    </p>
  );
}

/** A word's meanings, from Wiktionary: several per part of speech, with examples, similar words and origins. */
export function WordCard({ word, onClose }: { word: string; onClose: () => void }) {
  // Usually fetched ahead of time (App's usePrefetchMeanings), so there is no wait.
  const [entry, setEntry] = useState<LexiconEntry | null | undefined>(() => loadedLexiconEntry(word));

  useEffect(() => {
    if (entry !== undefined) return;
    let current = true;
    lexiconEntry(word).then((found) => current && setEntry(found));
    return () => {
      current = false;
    };
  }, [word, entry]);

  // Escape closes this card only, not the History that may be open underneath.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    }
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  return (
    <div className="word-card-backdrop" onClick={onClose}>
      {/* The card appears whole once its meanings are in, rather than growing as they arrive. */}
      {entry !== undefined && (
        <section className="word-card" role="dialog" aria-label={`${word} meanings`} onClick={(e) => e.stopPropagation()}>
          <header>
            <h2>{word}</h2>
            <button type="button" className="close" aria-label="Close" title="Close" onClick={onClose}>
              ✕
            </button>
          </header>
          {entry === null && <p className="empty">No definition found</p>}
          {entry?.base && <FormNote note={entry.note ?? `A form of ${entry.base}`} base={entry.base} />}
          {entry && <Groups groups={entry.groups} />}
          {entry?.also && (
            <>
              <h4 className="also">Other meanings of {word}</h4>
              <Groups groups={entry.also} />
            </>
          )}
          {entry && <WiktionaryCredit />}
        </section>
      )}
    </div>
  );
}

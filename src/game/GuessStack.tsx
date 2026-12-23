import { guessFill } from './guessFill';
import { GuessColumns } from './GuessColumns';
import { GRID_WIDTH } from './layout';

/**
 * The words sent, in order, stacked: each numbered (in its colour) and laid out in the grid's columns, so they
 * line up under each other with their spaces as gaps; with the fuel any gave back by unlocking rows (and which). With
 * `onOpenWord`, each opens its meanings.
 */
export function GuessStack({
  guesses,
  words,
  unlocks,
  onOpenWord,
}: {
  guesses: readonly string[];
  /** The hidden words, one per row. */
  words: readonly string[];
  /** For each guess, the rows it unlocked. */
  unlocks: readonly (readonly number[])[];
  onOpenWord?: (word: string) => void;
}) {
  // Room on the right of the columns for letters that ran past the grid's edge.
  const overhang = guesses.some((g) => g.length > GRID_WIDTH);
  return (
    <ol className={overhang ? 'guess-stack overhanging' : 'guess-stack'}>
      {guesses.map((guess, i) => {
        const word = guess.trimStart();
        const row = (
          <>
            <span className={`order ${guessFill(i)}`}>{i + 1}</span>
            {/* Read out as the word, not letter by letter. */}
            <span aria-hidden="true">
              <GuessColumns word={guess} className="stack-columns" letterClass="stack-letter" />
            </span>
            <span className="visually-hidden">{word}</span>
            {unlocks[i]?.length > 0 && (
              <span className="unlocks" title={`Unlocked ${unlocks[i].map((r) => words[r]).join(' and ')}`}>
                <span className="visually-hidden">Unlocked {unlocks[i].map((r) => words[r]).join(' and ')}: </span>+{unlocks[i].length} fuel
              </span>
            )}
          </>
        );
        return (
          <li key={i}>
            {onOpenWord ? (
              <button type="button" title={`Meanings of ${word}`} onClick={() => onOpenWord(word)}>
                {row}
              </button>
            ) : (
              <span className="stack-row">{row}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

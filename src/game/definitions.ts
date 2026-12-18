/**
 * Word meanings from Wiktionary (scripts/build-definitions.mjs), fetched in small pieces only when needed:
 * a word's full entry comes in a file with the others that begin with the same three letters.
 */
const cache = new Map<string, Promise<Record<string, unknown>>>();
/** Files that have arrived, for reading without waiting. */
const loaded = new Map<string, Record<string, unknown>>();

/** A file from public/ (served next to the game), or {} if there is none, e.g. no word begins that way. */
function dataFile<T>(path: string): Promise<Record<string, T>> {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetch(`${import.meta.env.BASE_URL}${path}`)
        .then((r) => (r.ok ? r.json() : {}))
        .then((data: Record<string, unknown>) => {
          loaded.set(path, data);
          return data;
        })
        .catch(() => {
          // Offline or missing: try again next time.
          cache.delete(path);
          return {};
        }),
    );
  }
  return cache.get(path)! as Promise<Record<string, T>>;
}

const lexiconFile = (lower: string) => `lexicon/${lower.slice(0, 3)}.json`;

/** Starts fetching the entries of the given words. */
export function prefetchMeanings(words: readonly string[]) {
  for (const word of words) dataFile(lexiconFile(word.toLowerCase()));
}

/** A meaning in a word's card. */
export interface Sense {
  def: string;
  ex?: string[];
  syn?: string[];
  kind?: string;
}

/** A part of speech in a word's card, with the origin of the word in that sense. */
export interface SenseGroup {
  pos: string;
  senses: Sense[];
  ety?: string;
}

/** The full entry shown in a word's card. */
export interface LexiconEntry {
  /** Set when the word is a form of another, e.g. "run" for "ran"; the groups are then that word's. */
  base?: string;
  /** How the form describes itself, e.g. "simple past of run". */
  note?: string;
  groups: SenseGroup[];
  /** Meanings a form has of its own ("ran" is also a nautical term). */
  also?: SenseGroup[];
}

/** A word's entry, or null if there is none. */
export async function lexiconEntry(word: string): Promise<LexiconEntry | null> {
  const lower = word.toLowerCase();
  return (await dataFile<LexiconEntry>(lexiconFile(lower)))[lower] ?? null;
}

/** The same, if its file has already arrived; otherwise undefined. */
export function loadedLexiconEntry(word: string): LexiconEntry | null | undefined {
  const lower = word.toLowerCase();
  const file = loaded.get(lexiconFile(lower));
  return file && ((file[lower] as LexiconEntry | undefined) ?? null);
}

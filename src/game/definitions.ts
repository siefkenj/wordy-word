/**
 * Word meanings from Wiktionary (scripts/build-definitions.mjs), fetched in small pieces only when needed:
 * a word's full entry comes in a file with the others that begin with the same three letters.
 */
const cache = new Map<string, Promise<Record<string, unknown> | null>>();
/** Files that have arrived, for reading without waiting. */
const loaded = new Map<string, Record<string, unknown>>();

/**
 * A file from public/ (served next to the game), or {} if there is none, e.g. no word begins that way; null if it
 * couldn't be fetched (offline, and not saved ahead: see offline.ts).
 */
function dataFile<T>(path: string): Promise<Record<string, T> | null> {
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
          // Offline: try again next time.
          cache.delete(path);
          return null;
        }),
    );
  }
  return cache.get(path)! as Promise<Record<string, T> | null>;
}

/** The file (under public/) with a word's entry: with the others that begin with the same three letters. */
export const lexiconFile = (lower: string) => `lexicon/${lower.slice(0, 3)}.json`;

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

/** A part of speech in a word's card. */
export interface SenseGroup {
  pos: string;
  senses: Sense[];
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

/** A word's entry; null if there is none, 'offline' if it couldn't be fetched. */
export async function lexiconEntry(word: string): Promise<LexiconEntry | null | 'offline'> {
  const lower = word.toLowerCase();
  const file = await dataFile<LexiconEntry>(lexiconFile(lower));
  return file ? (file[lower] ?? null) : 'offline';
}

/** The same, if its file has already arrived; otherwise undefined. */
export function loadedLexiconEntry(word: string): LexiconEntry | null | undefined {
  const lower = word.toLowerCase();
  const file = loaded.get(lexiconFile(lower));
  return file && ((file[lower] as LexiconEntry | undefined) ?? null);
}

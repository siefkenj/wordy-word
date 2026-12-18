/**
 * Definitions from Wiktionary (scripts/build-definitions.mjs), fetched in small pieces only when
 * needed. Short definitions are grouped by a word's first two letters. An entry is senses separated by " | ", each starting with its part
 * of speech ("n. a projectile…"); "@base " at the start means the word is a form of base.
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

const definitionsFile = (lower: string) => `definitions/${lower.slice(0, 2)}.json`;
const lexiconFile = (lower: string) => `lexicon/${lower.slice(0, 3)}.json`;

/** Starts fetching the short definitions and full entries of the given words. */
export function prefetchMeanings(words: readonly string[]) {
  for (const word of words) {
    const lower = word.toLowerCase();
    dataFile(definitionsFile(lower));
    dataFile(lexiconFile(lower));
  }
}

/** Definitions of the given words (lower or upper case), keyed by the word as given. */
export async function definitionsOf(words: readonly string[]): Promise<Record<string, string>> {
  await Promise.all(words.map((word) => dataFile(definitionsFile(word.toLowerCase()))));
  // A file that failed to arrive (offline) leaves its words out.
  return collectDefinitions(words, false)!;
}

/** The same, if every file needed has already arrived; otherwise undefined. */
export function loadedDefinitionsOf(words: readonly string[]): Record<string, string> | undefined {
  return collectDefinitions(words, true);
}

function collectDefinitions(words: readonly string[], needAll: boolean): Record<string, string> | undefined {
  const out: Record<string, string> = {};
  for (const word of words) {
    const lower = word.toLowerCase();
    const file = loaded.get(definitionsFile(lower));
    if (!file && needAll) return undefined;
    const text = file?.[lower];
    if (typeof text === 'string') out[word] = text;
  }
  return out;
}

export interface Definition {
  /** Set when the word is a form of another, e.g. "walk" for "walked". */
  base: string | null;
  senses: { pos: string; text: string }[];
}

export function parseDefinition(entry: string): Definition {
  let rest = entry;
  let base: string | null = null;
  if (rest.startsWith('@')) {
    base = rest.slice(1, rest.indexOf(' '));
    rest = rest.slice(rest.indexOf(' ') + 1);
  }
  const senses = rest.split(' | ').map((sense) => {
    const space = sense.indexOf(' ');
    return { pos: sense.slice(0, space), text: sense.slice(space + 1) };
  });
  return { base, senses };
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

/** A word's full entry, fetched with the others that begin with the same three letters. */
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

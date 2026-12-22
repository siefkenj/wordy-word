import { backgroundFiles } from './fx/backgroundFiles';
import { lexiconFile } from './game/definitions';
import { DIFFICULTIES } from './game/difficulty';
import { FIRST_DAY, dailyPuzzle } from './game/puzzle';
import { TODAY } from './game/today';
import { THEME_IDS } from './store/wheelSlice';

// Offline play. The puzzles are in the game's own code; public/sw.js keeps the page, its code and styles, and the
// backgrounds and meanings once fetched. This registers it, and then saves ahead what a player may want without
// a connection: every theme's background, and the meanings of the hidden words of today and the days before it.

/** Days back whose hidden words' meanings are saved ahead (about two months). */
const DAYS_BACK = 60;
/** Where public/sw.js keeps backgrounds and meanings. */
const DATA = 'wordy-word-data';
/** Files fetched at once while saving ahead. */
const AT_ONCE = 4;

/** The day `n` days before `day` (YYYY-MM-DD). */
const daysBefore = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** The files saved ahead: every background, and the meaning files of the last DAYS_BACK days' hidden words. */
export function filesToSave(): string[] {
  const files = new Set(THEME_IDS.flatMap(backgroundFiles));
  for (let n = 0; n <= DAYS_BACK; n++) {
    const day = daysBefore(TODAY, n);
    if (day < FIRST_DAY) break;
    for (const vocab of DIFFICULTIES) {
      for (const word of dailyPuzzle(day, vocab).words) files.add(`${import.meta.env.BASE_URL}${lexiconFile(word.toLowerCase())}`);
    }
  }
  return [...files];
}

/** Fetches and keeps the files not kept yet, a few at a time; stops quietly when offline. */
async function saveAhead() {
  const cache = await caches.open(DATA);
  const missing: string[] = [];
  for (const file of filesToSave()) if (!(await cache.match(file))) missing.push(file);
  const next = async (): Promise<void> => {
    const file = missing.shift();
    if (!file) return;
    const response = await fetch(file);
    if (response.ok) await cache.put(file, response);
    return next();
  };
  await Promise.all(Array.from({ length: AT_ONCE }, next));
}

/** In a built game (not while developing), sets up offline play once the page has loaded. */
export function startOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
      // When the browser is idle, so it doesn't hold up the game.
      const idle = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000));
      idle(() => void saveAhead().catch(() => undefined));
    } catch {
      // No offline play (e.g. a private window): the game works as before.
    }
  });
}

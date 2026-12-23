// Lets the game run offline. The puzzles are in the game's own code, so what it needs is the page with its code
// and styles (the shell), the theme backgrounds, and word meanings (lexicon/). Registered by src/offline.ts, which
// also saves ahead the meanings of the last weeks' hidden words.
//
// The page is fetched fresh whenever there's a connection (so an update shows at once), and saved with the code and
// styles it names; offline, the saved one is used. Code and styles are kept once fetched (their names change when
// they do). Backgrounds and meanings are kept too, and refreshed in the background whenever they're used online.

const SHELL = 'wordy-word-shell';
/** Backgrounds and meanings; offline.ts saves into it too. */
const DATA = 'wordy-word-data';

/**
 * How a saved copy is found: whatever the query, and whatever the request's headers (the page's code and styles are
 * fetched with an Origin header, which a server may say its answer varies by, and they were saved without one).
 */
const MATCH = { ignoreSearch: true, ignoreVary: true };

const scope = new URL(self.registration.scope);
const pageUrl = new URL('./', scope).href;

/** The code and styles a page names (relative to the page). */
function assetsOf(html) {
  return [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => new URL(m[1], scope).href)
    .filter((url) => url.startsWith(scope.href) && /\.(js|css)$/.test(new URL(url).pathname));
}

/** Saves the page and what it names, dropping what an older page named. */
async function saveShell(response) {
  const html = await response.clone().text();
  const assets = assetsOf(html);
  const cache = await caches.open(SHELL);
  await Promise.all(assets.map(async (url) => (await cache.match(url, MATCH)) || cache.add(url)));
  await cache.put(pageUrl, response);
  const keep = new Set([pageUrl, ...assets]);
  for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request);
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    fetch(pageUrl, { cache: 'no-cache' })
      .then((r) => (r.ok ? saveShell(r) : undefined))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!url.href.startsWith(scope.href)) return;

  // The page: fresh when online (saved for later), the saved one when not.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response.ok) event.waitUntil(saveShell(response.clone()));
          return response;
        })
        .catch(async () => (await caches.match(pageUrl, MATCH)) ?? Response.error()),
    );
    return;
  }

  // Backgrounds and meanings: the saved copy at once if there is one, and fetched again to keep it up to date
  // (they change when the dictionary or the art is rebuilt); else fetched and saved.
  const path = url.pathname.slice(scope.pathname.length);
  if (/^(lexicon|backgrounds)\//.test(path)) {
    const fresh = fetch(request).then(async (response) => {
      if (response.ok) await (await caches.open(DATA)).put(request, response.clone());
      return response;
    });
    event.waitUntil(fresh.catch(() => undefined));
    event.respondWith(caches.match(request, MATCH).then((saved) => saved ?? fresh));
    return;
  }

  // Code and styles (their names change when they do): the saved copy if there is one, else fetched.
  event.respondWith(caches.match(request, MATCH).then((saved) => saved ?? fetch(request)));
});

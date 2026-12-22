/// <reference lib="webworker" />

/*
 * Keeps a copy of the site, so that it also opens without a connection. Pages always come from the site when it can be
 * reached, so a new version shows up straight away.
 */

/** Paths of everything in this build. `offlineFiles` in `vite.config.ts` fills them in. */
declare const BUILD_FILES: readonly string[];

const worker = self as unknown as ServiceWorkerGlobalScope;
const CACHE = 'site';
/** Long enough for a slow connection, but not for one that has died. */
const PAGE_TIMEOUT_MS = 4000;
/** There is a lot of cat artwork, so it is only kept once a cat needed it. */
const ARTWORK = /\.(bin|json)$/;

const buildUrls = new Set(BUILD_FILES.map((path) => new URL(path, worker.registration.scope).href));

/** Files in `assets` are named after what is in them, so a copy can never be out of date. */
const isPage = (url: string) => !url.includes('/assets/');

async function keepBuild(): Promise<void> {
  const cache = await caches.open(CACHE);
  const wanted = [...buildUrls].filter((url) => !ARTWORK.test(url));
  const known = new Set((await cache.keys()).map(({ url }) => url));
  const missing = wanted.filter((url) => isPage(url) || !known.has(url));
  await cache.addAll(missing.map((url) => new Request(url, { cache: 'no-cache' })));
}

/** Runs once no tab uses the previous version any more. */
async function dropOldFiles(): Promise<void> {
  const cache = await caches.open(CACHE);
  const old = (await cache.keys()).filter(({ url }) => !buildUrls.has(url));
  await Promise.all(old.map((request) => cache.delete(request)));
}

async function fetchAndKeep(url: string, options?: RequestInit): Promise<Response> {
  const response = await fetch(url, options);
  if (response.ok) await (await caches.open(CACHE)).put(url, response.clone());
  return response;
}

async function getPage(url: string): Promise<Response> {
  try {
    return await fetchAndKeep(url, { cache: 'no-cache', signal: AbortSignal.timeout(PAGE_TIMEOUT_MS) });
  } catch {
    return (await caches.match(url)) ?? Response.error();
  }
}

async function getFile(url: string): Promise<Response> {
  return (await caches.match(url)) ?? fetchAndKeep(url);
}

/** The address of a file of this site as it is kept: without search terms, and with the name of the main page. */
function toFileUrl(address: string): string {
  const url = new URL(address);
  if (url.href.split(/[?#]/)[0] === worker.registration.scope) return new URL('index.html', worker.registration.scope).href;
  return url.origin + url.pathname;
}

worker.addEventListener('install', (event) => event.waitUntil(keepBuild()));
worker.addEventListener('activate', (event) => event.waitUntil(dropOldFiles().then(() => worker.clients.claim())));
worker.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(worker.registration.scope)) return;
  const url = toFileUrl(request.url);
  event.respondWith(isPage(url) ? getPage(url) : getFile(url));
});

// بدون نت: منجرّب الشبكة أول (حتى توصلك التحديثات)، وإذا ما في منرجع للنسخة المحفوظة
const CACHE = 'raqaati-25';
const CORE = ['./', 'index.html', 'css/style.css', 'css/fonts.css', 'fonts/markazi-arabic.woff2', 'fonts/plex-400-arabic.woff2', 'fonts/plex-500-arabic.woff2', 'fonts/plex-600-arabic.woff2', 'assets/pieces.svg', 'data/openings.json', 'data/stories.json', 'data/news.json', 'data/puzzles.json', 'data/champions.json', 'data/videos.json',
  'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm',
  ...['chess', 'explain', 'white', 'defenses', 'data', 'answers', 'encyclopedia', 'engine', 'rating', 'mistakes', 'plan', 'board', 'store', 'sound', 'speech', 'ui', 'challenge', 'moments', 'account', 'profile', 'online', 'game', 'setup', 'openings', 'lobby', 'puzzles', 'level', 'people', 'progress', 'answers-page', 'app'].map((n) => `js/${n}.js`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/api/')) return;
  e.respondWith(fetch(e.request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(e.request, copy));
    }
    return response;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

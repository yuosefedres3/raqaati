// بدون نت: منجرّب الشبكة أول (حتى توصلك التحديثات)، وإذا ما في منرجع للنسخة المحفوظة
const CACHE = 'raqaati-26';
const CORE = ['./', 'index.html', 'css/style.css', 'css/fonts.css', 'fonts/markazi-arabic.woff2', 'fonts/plex-400-arabic.woff2', 'fonts/plex-500-arabic.woff2', 'fonts/plex-600-arabic.woff2', 'assets/pieces.svg', 'data/openings.json', 'data/stories.json', 'data/news.json', 'data/puzzles.json', 'data/champions.json', 'data/videos.json',
  'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm',
  ...['chess', 'explain', 'white', 'defenses', 'data', 'answers', 'encyclopedia', 'engine', 'rating', 'mistakes', 'plan', 'board', 'store', 'sound', 'speech', 'ui', 'challenge', 'moments', 'account', 'profile', 'online', 'game', 'setup', 'openings', 'lobby', 'puzzles', 'level', 'people', 'remind', 'progress', 'answers-page', 'app'].map((n) => `js/${n}.js`)];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'raqaati-note').map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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

// ---------- التذكير اليومي ----------
// الإشعار بيوصل فاضي، والنص من اللي حفظته الصفحة على الجهاز (js/remind.js)
function words(note, now) {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
  const { run = 0, last = 0, rest = 0, due = [] } = note || {};
  const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`);
  if (run > 1 && day - last - 1 <= rest) return { title: `${count(run, '', 'يومين', 'أيام', 'يوم')} ورا بعض`, body: 'لغز واحد، واليوم بينحسب.', hash: '#puzzles' };
  const ready = due.filter((d) => d <= day).length;
  if (ready) return { title: 'وقت المراجعة', body: `${count(ready, 'رد واحد', 'ردّين', 'ردود', 'رد')} من «شو لعب خصمك؟». دقيقتين وبتخلص.`, hash: '#answers' };
  return { title: 'لغز اليوم ناطرك', body: 'دقيقة وحدة بتكفي لتبلّش سلسلة جديدة.', hash: '#puzzles' };
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let note = null;
    try { note = await (await caches.match('note.json', { cacheName: 'raqaati-note' }))?.json(); } catch { /* منكتب النص العام */ }
    const { title, body, hash } = words(note, new Date());
    await self.registration.showNotification(title, { body, icon: 'assets/icons/icon-192.png', tag: 'daily', lang: 'ar', dir: 'rtl', data: hash });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const url = new URL('./' + (e.notification.data || ''), self.registration.scope).href;
    const open = (await self.clients.matchAll({ type: 'window' }))[0];
    if (open) { try { await open.navigate(url); return await open.focus(); } catch { /* منفتح شباك جديد */ } }
    return self.clients.openWindow(url);
  })());
});

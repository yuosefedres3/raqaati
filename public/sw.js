// بدون نت: منجرّب الشبكة أول (حتى توصلك التحديثات)، وإذا ما في منرجع للنسخة المحفوظة
const CACHE = 'raqaati-29';
const CORE = ['./', 'index.html', 'css/style.css', 'css/fonts.css', 'fonts/markazi-arabic.woff2', 'fonts/plex-400-arabic.woff2', 'fonts/plex-500-arabic.woff2', 'fonts/plex-600-arabic.woff2', 'assets/pieces.svg', 'data/openings.json', 'data/stories.json', 'data/news.json', 'data/puzzles.json', 'data/champions.json', 'data/videos.json',
  'engine/stockfish-19-lite-single.js', 'engine/stockfish-19-lite-single.wasm',
  ...['chess', 'explain', 'white', 'defenses', 'data', 'answers', 'encyclopedia', 'engine', 'rating', 'mistakes', 'plan', 'board', 'store', 'sound', 'speech', 'ui', 'challenge', 'moments', 'account', 'profile', 'online', 'game', 'setup', 'openings', 'lobby', 'puzzles', 'level', 'people', 'remind', 'send', 'progress', 'answers-page', 'app'].map((n) => `js/${n}.js`)];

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

// ---------- الإشعارات ----------
// الإشعار بيوصل فاضي، والنص من اللي حفظته الصفحة على الجهاز (js/remind.js)
function words(note, now, items = []) {
  const day = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
  const { run = 0, last = 0, rest = 0, due = [], days = {}, near = null, topics = 1, seen = 0 } = note || {};
  const count = (n, one, two, few, many) => (n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many}`);
  const row = (n) => count(n, 'يوم واحد', 'يومين', 'أيام', 'يوم'), played = last === day;
  const alive = run > 1 && !played && day - last - 1 <= rest;
  // الجديد أول، لأنه ما بيستنى. وسلسلتك بتلحقه بنفس الإشعار
  const item = items.filter((x) => topics & x.topic && x.at > seen && x.at <= now.getTime()).sort((a, b) => b.at - a.at)[0];
  if (item) return { title: item.title, body: [item.body, alive && `وسلسلتك ${row(run)}، كمّلها اليوم.`].filter(Boolean).join(' '), hash: item.hash };
  if (topics & 2 && now.getDay() === 5) {
    const week = (end) => { const list = Object.keys(days).filter((d) => +d > end - 7 && +d <= end && days[d]); return { days: list.length, all: list.reduce((n, d) => n + days[d], 0) }; };
    const mine = week(day), old = week(day - 7), more = old.all ? mine.all - old.all : 0;
    if (mine.days) return { title: `أسبوعك: ${row(mine.days)} ع الرقعة`, body: `خلّصت ${mine.all} بين درس ولغز ومباراة${more > 0 ? `، أكتر من الأسبوع الماضي بـ${more}` : ''}.`, hash: '#profile' };
  }
  if (near && !played) return { title: `باقي ${near.left} ${near.name}`, body: alive ? `وسلسلتك ${row(run)}، كمّلها اليوم.` : 'دقيقتين وبتقرّب.', hash: near.hash };
  if (alive) return { title: `${row(run)} ورا بعض`, body: 'لغز واحد، واليوم بينحسب.', hash: '#puzzles' };
  const ready = due.filter((d) => d <= day).length;
  if (ready) return { title: 'وقت المراجعة', body: `${count(ready, 'رد واحد', 'ردّين', 'ردود', 'رد')} من «شو لعب خصمك؟». دقيقتين وبتخلص.`, hash: '#answers' };
  return { title: 'لغز اليوم ناطرك', body: 'دقيقة وحدة بتكفي.', hash: '#puzzles' };
}
// الدروس الجديدة والأخبار الكبيرة من ملفات الموقع نفسها
function whatsnew(list, news) {
  const good = (x) => typeof x?.title === 'string' && x.title;
  return (Array.isArray(list) ? list : []).filter(good).map((x) => ({ topic: 4, at: Date.parse(x.at), title: x.title, body: x.body, hash: /^#[a-z0-9-]+$/.test(x.hash) ? x.hash : '#learn' }))
    .concat((Array.isArray(news?.items) ? news.items : []).filter((x) => good(x) && x.big).map((x) => ({ topic: 8, at: Date.parse(x.big), title: x.title, body: x.body, hash: '#news' })));
}
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let note = null, items = [];
    const box = await caches.open('raqaati-note').catch(() => null);
    try { note = await (await box.match('note.json')).json(); } catch { /* منكتب النص العام */ }
    if (note?.topics & 12) {
      const load = (file) => fetch('data/' + file, { cache: 'no-store', signal: AbortSignal.timeout(8000) }).then((r) => r.json()).catch(() => null);
      items = whatsnew(await load('whatsnew.json'), await load('news.json'));
    }
    const now = new Date(), { title, body, hash } = words(note, now, items);
    await self.registration.showNotification(title, { body, icon: 'assets/icons/icon-192.png', tag: 'daily', lang: 'ar', dir: 'rtl', data: hash });
    if (note) await box.put('note.json', new Response(JSON.stringify({ ...note, seen: now.getTime() })));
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

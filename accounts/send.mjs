// «ابعتلنا لعبتك»: الزائر بيبعت مباراته لنعملها فيديو. اللي وصل ما بيشوفه غير صاحب الموقع (env.OWNER)، والمرسل فيه يسحب لعبته بالرمز اللي أخده.
import { session } from './api.mjs';
const DAY = 86400000;
const MAX = 12_000; // أكبر طلب
const KEEP = 180; // بعد 6 شهور بتنمسح لحالها
const DAILY = 5, LIMIT = 2000;
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/json; charset=utf-8' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bytes = (text) => new TextEncoder().encode(text);
const hash = async (text) => base64url(await crypto.subtle.digest('SHA-256', bytes(text)));

const TABLES = [
  'CREATE TABLE IF NOT EXISTS sent (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, who TEXT, moves TEXT NOT NULL, link TEXT NOT NULL, side TEXT NOT NULL, name TEXT NOT NULL, tiktok TEXT NOT NULL, note TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS sent_at ON sent(at)',
];
async function ready(db) {
  try { await db.prepare('SELECT 1 FROM sent LIMIT 1').first(); } catch { await db.batch(TABLES.map((sql) => db.prepare(sql))); }
}

const clean = (x, max) => (typeof x === 'string' ? [...x.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim()].slice(0, max).join('') : '');
const MOVE = /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?)[+#]?$/;
const HOSTS = /(^|\.)(chess\.com|lichess\.org|tiktok\.com|youtube\.com|youtu\.be)$/;
// اللي بيوصل من الصفحة بينفحص من جديد: نقلات بشكل نقلات، ورابط من موقع منعرفه
export function check(body) {
  const { moves = '', link = '', side } = body || {};
  if (body?.agree !== true || !['w', 'b'].includes(side) || typeof moves !== 'string' || typeof link !== 'string') return null;
  const list = moves ? moves.split(' ') : [];
  if (list.length > 600 || !list.every((m) => MOVE.test(m))) return null;
  let url = '';
  if (link) {
    let u;
    try { u = new URL(link); } catch { return null; }
    if (link.length > 400 || u.protocol !== 'https:' || u.port || u.username || u.password || !HOSTS.test(u.hostname) || u.pathname === '/') return null;
    url = u.href;
  }
  if (list.length < 10 && !url) return null;
  const name = clean(body.name, 24), tiktok = clean(body.tiktok, 30).replace(/^@/, '');
  if (!name || (tiktok && !/^[\w.]{2,24}$/.test(tiktok))) return null;
  return { moves: list.join(' '), link: url, side, name, tiktok, note: clean(body.note, 300) };
}

// عنوان الزائر ما بينحفظ: بصمة إلها مفتاح، بتتغيّر كل يوم وبتنمسح تاني يوم. بس لنمنع الإغراق
async function visitor(request, env, now) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const net = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
  const key = await crypto.subtle.importKey('raw', bytes(env.GOOGLE_CLIENT_SECRET || 'local'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const day = Math.floor(now / DAY);
  return `${day}.${base64url(await crypto.subtle.sign('HMAC', key, bytes(`sent ${day} ${net}`)))}`;
}

export async function handle(request, env) {
  try { return await answer(request, env); } catch (e) {
    console.error(JSON.stringify({ at: 'send', error: String(e?.message || e) }));
    return json(500, { error: 'server error' });
  }
}
async function answer(request, env) {
  const url = new URL(request.url), path = url.pathname.replace(/^\/api\/send\/?/, ''), now = env.now?.() ?? Date.now(), db = env.DB;
  if (!db) return json(503, { error: 'not ready' });
  const owner = async () => { const me = await session(request, db); return !!me && !!env.OWNER && me.id === env.OWNER; };

  if (request.method === 'GET' && path === 'list') {
    if (!await owner()) return json(403, { error: 'owner only' });
    await ready(db);
    const { results } = await db.prepare('SELECT id, at, moves, link, side, name, tiktok, note, done FROM sent ORDER BY done, id DESC LIMIT 200').all();
    return json(200, results);
  }
  if (request.method === 'GET' && path === 'count') {
    if (!await owner()) return json(403, { error: 'owner only' });
    await ready(db);
    return json(200, { fresh: (await db.prepare('SELECT COUNT(*) AS n FROM sent WHERE done = 0').first()).n });
  }
  if (request.method !== 'POST') return json(404, { error: 'not found' });
  if (request.headers.get('Origin') !== url.origin) return json(403, { error: 'bad origin' });
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return json(415, { error: 'json only' });
  // الحجم لازم يكون معروف قبل ما نقرا، والمتصفحات دايماً بتبعته
  const size = Number(request.headers.get('Content-Length'));
  if (!(size > 0)) return json(411, { error: 'length required' });
  if (size > MAX) return json(413, { error: 'too large' });
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json(400, { error: 'bad json' }); }
  await ready(db);

  if (path === 'game') {
    const game = check(body);
    if (!game) return json(400, { error: 'bad game' });
    const who = await visitor(request, env, now), token = base64url(crypto.getRandomValues(new Uint8Array(24)));
    await db.batch([
      db.prepare('DELETE FROM sent WHERE at < ?').bind(now - KEEP * DAY),
      db.prepare('UPDATE sent SET who = NULL WHERE who IS NOT NULL AND at < ?').bind(now - DAY),
    ]);
    const done = await db.prepare(`INSERT INTO sent (token, at, who, moves, link, side, name, tiktok, note) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM sent WHERE who = ?) < ${DAILY} AND (SELECT COUNT(*) FROM sent) < ${LIMIT}`)
      .bind(await hash(token), now, who, game.moves, game.link, game.side, game.name, game.tiktok, game.note, who).run();
    return done.meta.changes ? json(201, { token }) : json(429, { error: 'enough' });
  }
  if (path === 'withdraw') {
    if (typeof body?.token !== 'string') return json(400, { error: 'bad token' });
    await db.prepare('DELETE FROM sent WHERE token = ?').bind(await hash(body.token)).run();
    return json(200, { ok: true });
  }
  if (path === 'done' || path === 'delete') {
    if (!await owner()) return json(403, { error: 'owner only' });
    if (!Number.isInteger(body?.id)) return json(400, { error: 'bad id' });
    if (path === 'done') await db.prepare('UPDATE sent SET done = 1 - done WHERE id = ?').bind(body.id).run();
    else await db.prepare('DELETE FROM sent WHERE id = ?').bind(body.id).run();
    return json(200, { ok: true });
  }
  return json(404, { error: 'not found' });
}

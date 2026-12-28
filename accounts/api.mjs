// الحسابات: دخول بغوغل، مزامنة التقدّم، وبروفايل عام لمين بدّه.
// بيشتغل على Cloudflare Pages (functions/api/account) وعلى الخادم المحلي (server/server.js).
const DAY = 86400000;
const SESSION_DAYS = 90;
const MAX = 700_000; // أكبر حجم لتقدّم لاعب واحد
const GAP = 2000; // أقل وقت بين كتابتين لنفس الحساب
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

const json = (status, body, headers = {}) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { ...HEADERS, ...(body === undefined ? {} : { 'Content-Type': 'application/json; charset=utf-8' }), ...headers } });
const go = (to, cookies = []) => {
  const res = new Response(null, { status: 302, headers: { ...HEADERS, Location: to } });
  cookies.forEach((c) => res.headers.append('Set-Cookie', c));
  return res;
};
const cookie = (name, value, seconds) => `__Host-${name}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
const readCookie = (request, name) => (request.headers.get('Cookie') || '').split(/;\s*/).find((c) => c.startsWith(`__Host-${name}=`))?.slice(name.length + 8) || '';
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const random = (n = 32) => base64url(crypto.getRandomValues(new Uint8Array(n)));
const hash = async (text) => base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
const slug = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

// ---------- غوغل ----------
const google = {
  start: (env, { redirect, state, nonce }) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code', scope: 'openid', prompt: 'select_account', state, nonce,
  }),
  async finish(env, { redirect, code, nonce }) {
    const res = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirect, grant_type: 'authorization_code',
    }) });
    if (!res.ok) throw new Error('google ' + res.status);
    return identity((await res.json()).id_token, { client: env.GOOGLE_CLIENT_ID, nonce, now: Date.now() });
  },
};
// البطاقة واصلة من غوغل مباشرة على HTTPS، فما بدها فحص توقيع (OpenID Connect Core 3.1.3.7). الباقي كله بينفحص
export function identity(token, { client, nonce, now }) {
  const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss)) throw new Error('bad issuer');
  if (claims.aud !== client) throw new Error('bad audience');
  if (!(claims.exp * 1000 > now)) throw new Error('expired');
  if (!nonce || claims.nonce !== nonce) throw new Error('bad nonce');
  if (typeof claims.sub !== 'string' || !claims.sub) throw new Error('no subject');
  return claims.sub;
}

// ---------- البروفايل العام: بس أرقام وأسماء منعرفها، وما بيطلع شي تاني من اللي محفوظ ----------
const num = (x, max = 1e6) => (Number.isFinite(x) ? Math.max(0, Math.min(max, Math.round(x))) : 0);
const text = (x, max) => (typeof x === 'string' ? [...x.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()].slice(0, max).join('') : '');
export function publicView(data) {
  const p = data?.prefs || {}, now = Math.floor(Date.now() / DAY);
  const by = {};
  for (const level of ['1', '2', '3', '4', '5', '6', 'online']) {
    const row = p.record?.by?.[level];
    if (Array.isArray(row)) by[level] = [0, 1, 2].map((i) => num(row[i]));
  }
  const best = p.record?.best, line = (kind) => (Array.isArray(p.history?.[kind]) ? p.history[kind].slice(-500).map((x) => [num(x?.[0], 1e14), num(x?.[1], 4000)]) : []);
  return {
    name: text(p.name, 16),
    avatar: { piece: /^[PNBRQK]$/.test(p.avatar?.piece) ? p.avatar.piece : 'N', tone: /^[a-z]{1,10}$/.test(p.avatar?.tone) ? p.avatar.tone : 'green' },
    since: num(p.since, 1e14),
    play: { value: num(p.rating?.value ?? 800, 4000), games: num(p.rating?.games) },
    puzzles: { value: num(p.puzzles?.value ?? 800, 4000), games: num(p.puzzles?.games) },
    history: { play: line('play'), puzzles: line('puzzles') },
    race: num(p.race), lessons: Array.isArray(data?.done) ? num(data.done.length) : 0,
    record: { by, best: best ? { elo: num(best.elo, 4000), level: /^([1-6]|online)$/.test(best.level) ? best.level : 'online', name: text(best.name, 16) } : null },
    days: Object.fromEntries(Object.entries(p.days || {}).filter(([d]) => /^\d{1,6}$/.test(d) && +d > now - 70).slice(-80).map(([d, n]) => [d, num(n)])),
    medals: Array.isArray(p.medals?.ids) ? p.medals.ids.filter((x) => typeof x === 'string' && /^[a-z-]{1,20}$/.test(x)).slice(0, 50) : [],
    rank: num(p.medals?.rank, 5),
  };
}

function valid(data) {
  return data?.app === 'raqaati' && Array.isArray(data.done) && data.done.every((x) => typeof x === 'string') &&
    Array.isArray(data.games) && data.games.length <= 100 && data.games.every((g) => typeof g?.moves === 'string' && typeof g?.played_at === 'string') &&
    data.prefs !== null && typeof data.prefs === 'object' && !Array.isArray(data.prefs);
}

// مين داخل؟ (send.mjs بيستعملها كمان)
export async function session(request, db) {
  const token = readCookie(request, 'session');
  return (token && await db.prepare('SELECT u.id, u.slug, u.version, u.updated FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.expires > ?').bind(await hash(token), Date.now()).first()) || null;
}

// ---------- الطلبات ----------
export async function handle(request, env) {
  try { return await answer(request, env); } catch (e) {
    console.error(JSON.stringify({ at: 'account', error: String(e?.message || e) }));
    return json(500, { error: 'server error' });
  }
}

async function answer(request, env) {
  const url = new URL(request.url), path = url.pathname.replace(/^\/api\/account\/?/, ''), method = request.method;
  const db = env.DB, provider = env.provider || google;
  if (!db || (!env.provider && !(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET))) return json(503, { error: 'not ready' });
  const redirect = url.origin + '/api/account/callback';

  if (method === 'GET' && path === 'login') {
    const state = random(), nonce = random();
    return go(provider.start(env, { redirect, state, nonce }), [cookie('login', `${state}.${nonce}`, 600)]);
  }
  if (method === 'GET' && path === 'callback') {
    const [state, nonce] = readCookie(request, 'login').split('.');
    const forget = cookie('login', '', 0), code = url.searchParams.get('code');
    if (!state || state !== url.searchParams.get('state') || !code) return go('/#profile-failed', [forget]);
    let sub;
    try { sub = await provider.finish(env, { redirect, code, nonce }); } catch (e) {
      console.error(JSON.stringify({ at: 'login', error: String(e?.message || e) }));
      return go('/#profile-failed', [forget]);
    }
    const now = Date.now(), token = random();
    await db.prepare('INSERT INTO users (id, google, created) VALUES (?, ?, ?) ON CONFLICT (google) DO NOTHING').bind(random(16), sub, now).run();
    await db.batch([
      db.prepare('DELETE FROM sessions WHERE expires < ?').bind(now),
      db.prepare('INSERT INTO sessions (token, user, expires) SELECT ?, id, ? FROM users WHERE google = ?').bind(await hash(token), now + SESSION_DAYS * DAY, sub),
    ]);
    return go('/#profile-in', [forget, cookie('session', token, SESSION_DAYS * DAY / 1000)]);
  }
  if (method === 'GET' && path.startsWith('player/')) {
    const id = path.slice(7);
    const row = /^[a-z0-9]{12}$/.test(id) ? await db.prepare('SELECT data FROM users WHERE slug = ?').bind(id).first() : null;
    return row ? json(200, publicView(row.data ? JSON.parse(row.data) : {})) : json(404, { error: 'not found' });
  }

  // من هون ولتحت لازم يكون داخل على حسابه
  const token = readCookie(request, 'session');
  if (method !== 'GET') {
    // موقع تاني ما بيقدر يكتب باسم اللاعب: الطلب لازم يكون من صفحتنا وبصيغة JSON
    if (request.headers.get('Origin') !== url.origin) return json(403, { error: 'bad origin' });
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return json(415, { error: 'json only' });
  }
  const me = await session(request, db);
  if (!me) return json(401, { error: 'signed out' });

  if (method === 'GET' && path === 'sync') {
    const about = { id: me.id, slug: me.slug, version: me.version, ...(env.OWNER && me.id === env.OWNER ? { owner: true } : {}) };
    if (url.searchParams.get('have') === `${me.id}.${me.version}`) return json(200, about);
    const row = await db.prepare('SELECT data, version FROM users WHERE id = ?').bind(me.id).first();
    return json(200, { ...about, version: row.version, data: row.data ? JSON.parse(row.data) : null });
  }
  if (method === 'PUT' && path === 'sync') {
    if (Number(request.headers.get('Content-Length')) > MAX) return json(413, { error: 'too large' });
    const raw = await limited(request);
    if (raw === null) return json(413, { error: 'too large' });
    let body;
    try { body = JSON.parse(raw); } catch { return json(400, { error: 'bad json' }); }
    if (!Number.isInteger(body?.version) || !valid(body.data)) return json(400, { error: 'bad data' });
    const now = Date.now();
    if (now - me.updated < GAP) return json(429, { error: 'too fast' }, { 'Retry-After': '3' });
    // إذا جهاز تاني كتب قبلنا، الرقم بيكون تغيّر: الصفحة بتقرا الجديد وبتدمجه وبترجع تبعت
    const done = await db.prepare('UPDATE users SET data = ?, version = version + 1, updated = ? WHERE id = ? AND version = ?').bind(JSON.stringify(body.data), now, me.id, body.version).run();
    return done.meta.changes ? json(200, { version: body.version + 1 }) : json(409, { error: 'changed' });
  }
  if (method === 'POST' && (path === 'share' || path === 'unshare')) {
    const next = path === 'share' ? me.slug || slug() : null;
    await db.prepare('UPDATE users SET slug = ? WHERE id = ?').bind(next, me.id).run();
    return json(200, { slug: next });
  }
  if (method === 'POST' && path === 'logout') {
    await db.prepare('DELETE FROM sessions WHERE token = ?').bind(await hash(token)).run();
    return json(200, { ok: true }, { 'Set-Cookie': cookie('session', '', 0) });
  }
  if (method === 'POST' && path === 'delete') {
    await db.batch([
      db.prepare('DELETE FROM sessions WHERE user = ?').bind(me.id),
      db.prepare('DELETE FROM users WHERE id = ?').bind(me.id),
    ]);
    return json(200, { ok: true }, { 'Set-Cookie': cookie('session', '', 0) });
  }
  return json(404, { error: 'not found' });
}

// بيقرا الطلب وبيوقف إذا طلع أكبر من المسموح، حتى لو ما قال حجمه
async function limited(request) {
  if (!request.body) return '';
  const reader = request.body.getReader(), decoder = new TextDecoder();
  let size = 0, out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out + decoder.decode();
    size += value.length;
    if (size > MAX) { await reader.cancel(); return null; }
    out += decoder.decode(value, { stream: true });
  }
}

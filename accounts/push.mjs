// التذكير اليومي (Web Push). الإشعار بينبعت فاضي، والنص بيكتبه الجهاز نفسه (public/sw.js): الخادم ما بيعرف شي عن تقدّم اللاعب
const HOUR = 3600000, DAY = 24 * HOUR;
const BATCH = 40; // الخطة المجانية بتسمح بـ 50 طلب لبرّا بكل مرة
const LATE = 4 * HOUR; // إذا تأخرنا أكتر من هيك منتركه لبكرا، أحسن ما نفيّق حدا
const LIMIT = 50000;
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/json; charset=utf-8' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: HEADERS });
const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const encode = (x) => base64url(new TextEncoder().encode(JSON.stringify(x)));
const EC = { name: 'ECDSA', namedCurve: 'P-256' };

// منبعت بس لخدمات الإشعارات المعروفة، حتى ما حدا يستعملنا لنطلب عناوين تانية
export function known(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false;
  let url;
  try { url = new URL(endpoint); } catch { return false; }
  return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    /^(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.apple\.com|([a-z0-9-]+\.)+push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)$/.test(url.hostname);
}

const TABLES = [
  'CREATE TABLE IF NOT EXISTS push (endpoint TEXT PRIMARY KEY, at INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS push_at ON push(at)',
  'CREATE TABLE IF NOT EXISTS push_key (id INTEGER PRIMARY KEY CHECK (id = 1), pub TEXT NOT NULL, jwk TEXT NOT NULL)',
];
async function keys(db) {
  const find = () => db.prepare('SELECT pub, jwk FROM push_key WHERE id = 1').first();
  let row = null;
  try { row = await find(); } catch { await db.batch(TABLES.map((sql) => db.prepare(sql))); }
  if (!row) {
    const pair = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
    const pub = base64url(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey));
    await db.prepare('INSERT INTO push_key (id, pub, jwk) VALUES (1, ?, ?) ON CONFLICT (id) DO NOTHING').bind(pub, jwk).run();
    row = await find(); // إذا طلبين إجوا سوا، بيربح مفتاح واحد
  }
  return row;
}
async function signer(row, site, now) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(row.jwk), EC, false, ['sign']), made = new Map();
  return (endpoint) => {
    const aud = new URL(endpoint).origin;
    if (!made.has(aud)) made.set(aud, (async () => {
      const text = `${encode({ typ: 'JWT', alg: 'ES256' })}.${encode({ aud, exp: Math.floor((now + 12 * HOUR) / 1000), sub: site })}`;
      const sign = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(text));
      return `vapid t=${text}.${base64url(sign)}, k=${row.pub}`;
    })());
    return made.get(aud);
  };
}

// أول 3 أيام كل يوم، بعدها مرة بالأسبوع، وبعد 7 تذكيرات بلا ولا زيارة منسكت
const NEXT = `at = at + (CASE WHEN sent < 2 THEN ${DAY} ELSE ${7 * DAY} END) * (1 + CAST((? - at) / (CASE WHEN sent < 2 THEN ${DAY} ELSE ${7 * DAY} END) AS INTEGER))`;
// مفتوح لأي حدا عن قصد: كل تذكير بينحجز قبل ما ينبعت، فالطلب المكرّر ما بيعمل شي
async function run(env, site, now) {
  const db = env.DB, send = env.send || fetch, row = await keys(db);
  await db.batch([
    db.prepare('DELETE FROM push WHERE sent >= 7'),
    db.prepare(`UPDATE push SET ${NEXT} WHERE at < ?`).bind(now, now - LATE),
  ]);
  const { results } = await db.prepare(`UPDATE push SET ${NEXT}, sent = sent + 1 WHERE endpoint IN (SELECT endpoint FROM push WHERE at <= ? ORDER BY at LIMIT ${BATCH}) RETURNING endpoint`).bind(now, now).all();
  if (!results.length) return { sent: 0, more: false };
  const sign = await signer(row, site, now);
  let sent = 0;
  const gone = [];
  await Promise.all(results.map(async ({ endpoint }) => {
    try {
      const res = await send(endpoint, { method: 'POST', redirect: 'manual', headers: { Authorization: await sign(endpoint), TTL: '10800', Urgency: 'normal', 'Content-Length': '0' }, signal: AbortSignal.timeout(10000) });
      if (res.ok) sent++;
      else if (res.status === 404 || res.status === 410) gone.push(endpoint); // الجهاز سكّر الإشعارات
      else console.error(JSON.stringify({ at: 'push', host: new URL(endpoint).hostname, status: res.status }));
    } catch (e) { console.error(JSON.stringify({ at: 'push', error: String(e?.message || e) })); }
  }));
  if (gone.length) await db.batch(gone.map((x) => db.prepare('DELETE FROM push WHERE endpoint = ?').bind(x)));
  return { sent, more: results.length === BATCH };
}

export async function handle(request, env) {
  try { return await answer(request, env); } catch (e) {
    console.error(JSON.stringify({ at: 'push', error: String(e?.message || e) }));
    return json(500, { error: 'server error' });
  }
}
async function answer(request, env) {
  const url = new URL(request.url), path = url.pathname.replace(/^\/api\/push\/?/, ''), now = env.now?.() ?? Date.now(), db = env.DB;
  if (!db) return json(503, { error: 'not ready' });
  if (request.method === 'GET' && path === 'key') return json(200, { key: (await keys(db)).pub });
  if (request.method !== 'POST') return json(404, { error: 'not found' });
  if (path === 'run') return json(200, await run(env, url.origin, now));
  if (path !== 'on' && path !== 'off') return json(404, { error: 'not found' });

  if (request.headers.get('Origin') !== url.origin) return json(403, { error: 'bad origin' });
  if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) return json(415, { error: 'json only' });
  if (Number(request.headers.get('Content-Length')) > 2000) return json(413, { error: 'too large' });
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch { return json(400, { error: 'bad json' }); }
  if (!known(body?.endpoint)) return json(400, { error: 'bad endpoint' });
  if (path === 'off') {
    await db.prepare('DELETE FROM push WHERE endpoint = ?').bind(body.endpoint).run();
    return json(200, { ok: true });
  }
  if (!Number.isInteger(body.at) || body.at < now - HOUR || body.at > now + 3 * DAY) return json(400, { error: 'bad time' });
  await keys(db);
  const done = await db.prepare(`INSERT INTO push (endpoint, at) SELECT ?, ? WHERE EXISTS (SELECT 1 FROM push WHERE endpoint = ?) OR (SELECT COUNT(*) FROM push) < ${LIMIT} ON CONFLICT (endpoint) DO UPDATE SET at = excluded.at, sent = 0`).bind(body.endpoint, body.at, body.endpoint).run();
  return done.meta.changes ? json(200, { ok: true }) : json(503, { error: 'full' });
}

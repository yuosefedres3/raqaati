// التذكير اليومي: الاشتراك، التوقيع، المواعيد، ونص الإشعار
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const { openD1 } = require('../server/d1.js');
const { times } = require('../public/js/remind.js');
const SITE = 'https://raqaati.test', DAY = 86400000, HOUR = 3600000, T0 = Date.UTC(2026, 11, 27, 18);
const FCM = 'https://fcm.googleapis.com/fcm/send/';

async function setup(reply = () => 201, files = {}) {
  const { handle } = await import('../accounts/push.mjs');
  const sent = [];
  let now = T0;
  const env = { DB: openD1(':memory:'), now: () => now, send: async (url, init) => { if (url.startsWith(SITE)) { const f = files[url.split('/').pop()]; return f === undefined ? new Response('', { status: 404 }) : Response.json(f); } sent.push({ url, init }); const r = reply(url); if (r instanceof Error) throw r; return new Response(null, { status: r }); } };
  const ask = async (path, body, headers = {}) => {
    const res = await handle(new Request(`${SITE}/api/push/${path}`, body === undefined ? {} : { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }), env);
    return { status: res.status, body: await res.json() };
  };
  const at = async (t) => { now = t; const n = sent.length, { body } = await ask('run', {}); return { ...body, urls: sent.slice(n).map((x) => x.url) }; };
  const rows = async () => (await env.DB.prepare('SELECT * FROM reminders').all()).results;
  return { env, ask, at, sent, rows };
}

test('the key is made once, and each push is signed for its own service', async () => {
  const { ask, at, sent } = await setup();
  const [a, b] = await Promise.all([ask('key'), ask('key')]);
  assert.equal(a.body.key, b.body.key);
  const raw = Buffer.from(a.body.key, 'base64url');
  assert.deepEqual([raw.length, raw[0]], [65, 4]);
  assert.equal((await ask('on', { endpoint: FCM + 'a', at: T0 + HOUR })).status, 200);
  await at(T0 + HOUR);
  const { init } = sent[0], [, t, k] = init.headers.Authorization.match(/^vapid t=(\S+), k=(\S+)$/), [head, claims, sign] = t.split('.');
  assert.equal(k, a.body.key);
  const { aud, exp, sub } = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.deepEqual([aud, sub], ['https://fcm.googleapis.com', SITE]);
  assert.ok(exp * 1000 > T0 && exp * 1000 < T0 + DAY);
  const key = await crypto.subtle.importKey('raw', raw, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(sign, 'base64url'), Buffer.from(`${head}.${claims}`)));
  assert.equal(init.body, undefined);
});

test('one reminder a day, then weekly, then silence; a visit starts over', async () => {
  const { ask, at, rows } = await setup();
  const first = T0 + HOUR;
  await ask('on', { endpoint: FCM + 'a', at: first });
  assert.equal((await at(first - 1)).sent, 0);
  assert.equal((await at(first)).sent, 1);
  assert.equal((await at(first + 60000)).sent, 0, 'a repeated call sends nothing');
  const days = [];
  for (let d = 1; d < 60; d++) if ((await at(first + d * DAY + 60000)).sent) days.push(d);
  assert.deepEqual(days, [1, 2, 9, 16, 23, 30]);
  assert.deepEqual(await rows(), []);
  await at(first);
  await ask('on', { endpoint: FCM + 'b', at: first });
  await at(first);
  await ask('on', { endpoint: FCM + 'b', at: first + DAY, topics: 5, since: first + 2 * DAY });
  const [row] = await rows();
  assert.deepEqual([row.at, row.since, row.topics], [first + DAY, first + 2 * DAY, 5]);
});

test('playing today silences the reminder, but not the weekly summary', async () => {
  const { ask, at } = await setup();
  const slot = T0 + HOUR;
  await ask('on', { endpoint: FCM + 'plain', at: slot, since: slot + DAY });
  await ask('on', { endpoint: FCM + 'week', at: slot, since: slot + DAY, topics: 3, week: slot });
  await ask('on', { endpoint: FCM + 'only', at: slot, since: slot, topics: 2, week: slot + DAY });
  assert.deepEqual((await at(slot)).urls, [FCM + 'week']);
  assert.deepEqual((await at(slot + DAY)).urls.sort(), ['only', 'plain', 'week'].map((x) => FCM + x), 'one push each, whatever the reasons');
  assert.deepEqual((await at(slot + 8 * DAY)).urls, [], 'no summary without a new visit');
});

test('new lessons and big news go only to those who asked, once, while they are new', async () => {
  const iso = (t) => new Date(t).toISOString(), slot = T0 + HOUR, files = { 'whatsnew.json': [{ at: iso(T0 + 60000), title: 'x' }], 'news.json': { items: [{ title: 'small' }, { title: 'big', big: iso(slot + DAY - 60000) }] } };
  const { ask, at } = await setup(undefined, files);
  const later = slot + 3 * DAY; // التذكير بعيد، فاللي بيوصل هو الجديد وبس
  for (const [name, topics] of [['remind', 1], ['lesson', 4], ['news', 8], ['both', 12]]) await ask('on', { endpoint: FCM + name, at: slot, since: later, topics });
  const names = async (t) => (await at(t)).urls.map((x) => x.slice(FCM.length)).sort();
  assert.deepEqual(await names(slot), ['both', 'lesson']);
  assert.deepEqual(await names(slot + DAY), ['both', 'news']);
  assert.deepEqual(await names(slot + 2 * DAY), []);
  files['whatsnew.json'] = 'broken'; delete files['news.json'];
  assert.deepEqual(await names(later), ['remind']);
});

test('people from the first version keep their reminder', async () => {
  const { env, ask, at, rows } = await setup();
  await env.DB.batch(['DROP TABLE reminders', 'CREATE TABLE push (endpoint TEXT PRIMARY KEY, at INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0)', `INSERT INTO push VALUES ('${FCM}old', ${T0 + HOUR}, 0)`].map((s) => env.DB.prepare(s)));
  const { body: { key } } = await ask('key');
  assert.deepEqual((await at(T0 + HOUR)).urls, [FCM + 'old']);
  assert.equal((await rows())[0].topics, 1);
  assert.equal((await ask('key')).body.key, key);
});

test('a late run waits for the next day instead of waking anyone up', async () => {
  const { ask, at } = await setup();
  await ask('on', { endpoint: FCM + 'a', at: T0 + HOUR });
  assert.equal((await at(T0 + 9 * HOUR)).sent, 0);
  assert.equal((await at(T0 + HOUR + DAY)).sent, 1);
});

test('closed devices are forgotten, failures are not, and batches stay small', async () => {
  const { ask, at, rows } = await setup((url) => (url.endsWith('gone') ? 410 : url.endsWith('down') ? 500 : url.endsWith('cut') ? new Error('net') : 201));
  for (const x of ['gone', 'down', 'cut', 'ok']) await ask('on', { endpoint: FCM + x, at: T0 });
  assert.equal((await at(T0)).sent, 1);
  assert.deepEqual((await rows()).map((r) => r.endpoint.slice(FCM.length)).sort(), ['cut', 'down', 'ok']);
  for (let i = 0; i < 45; i++) await ask('on', { endpoint: FCM + 'n' + i, at: T0 });
  const one = await at(T0), two = await at(T0);
  assert.deepEqual([one.sent, one.more, two.sent, two.more], [40, true, 5, false]);
});

test('refuses unknown addresses, other sites, and bad times', async () => {
  const { ask, rows } = await setup();
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://evil.test/x', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'https://notify.windows.com.evil.test/', 5, null]) assert.equal((await ask('on', { endpoint, at: T0 })).status, 400, String(endpoint));
  for (const endpoint of ['https://web.push.apple.com/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.equal((await ask('on', { endpoint, at: T0 })).status, 200, endpoint);
  for (const at of [undefined, 'x', T0 - DAY, T0 + 9 * DAY]) assert.equal((await ask('on', { endpoint: FCM + 'a', at })).status, 400);
  for (const bad of [{ topics: 0 }, { topics: 16 }, { topics: '1' }, { since: T0 - 1 }, { week: T0 + 20 * DAY }]) assert.equal((await ask('on', { endpoint: FCM + 'a', at: T0, ...bad })).status, 400, JSON.stringify(bad));
  assert.equal((await ask('on', { endpoint: FCM + 'a', at: T0 }, { Origin: 'https://evil.test' })).status, 403);
  assert.equal((await ask('on', { endpoint: FCM + 'a', at: T0 }, { 'Content-Type': 'text/plain' })).status, 415);
  await ask('off', { endpoint: 'https://web.push.apple.com/x' });
  assert.equal((await rows()).length, 2);
});

const dayOf = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
test('the page picks the next slot, the first reminder, and the Friday summary', () => {
  const day = (d, h = 19) => new Date(2026, 11, d, h).getTime(), n = (d) => dayOf(new Date(2026, 11, d));
  const ask = (d, h, days = {}) => times(19, new Date(day(d, h)), days, dayOf);
  assert.deepEqual(ask(27, 10), { at: day(27), since: day(27), week: 0 }); // 27/12/2026 أحد
  assert.deepEqual(ask(27, 20), { at: day(28), since: day(28), week: 0 });
  assert.deepEqual(ask(27, 10, { [n(27)]: 2 }), { at: day(27), since: day(28), week: new Date(2027, 0, 1, 19).getTime() });
  assert.equal(ask(25, 10, { [n(25)]: 1 }).week, day(25), 'Friday before the slot: tonight');
  assert.equal(ask(25, 20, { [n(25)]: 1 }).week, 0, 'Friday after the slot: next week has nothing yet');
});

const box = { self: { addEventListener() {} } };
vm.runInNewContext(fs.readFileSync(require.resolve('../public/sw.js'), 'utf8'), box);
test('the device writes the words, and never claims a streak that ended', () => {
  const now = new Date(2026, 11, 27, 19), t = dayOf(now), say = (note, items, when = now) => box.words(note, when, items);
  assert.equal(say({ run: 6, last: t - 1 }).title, '6 أيام ورا بعض');
  assert.equal(say({ run: 6, last: t - 2, rest: 1 }).title, '6 أيام ورا بعض');
  assert.equal(say({ run: 6, last: t - 2 }).title, 'لغز اليوم ناطرك');
  assert.match(say({ run: 6, last: t - 5, due: [t - 1, t, t, t + 3] }).body, /^3 ردود/);
  assert.equal(say(null).title, 'لغز اليوم ناطرك');
  const near = { left: '10 نقاط', name: 'للقب «فيل»', hash: '#puzzles' };
  assert.deepEqual({ ...say({ run: 6, last: t - 1, near }) }, { title: 'باقي 10 نقاط للقب «فيل»', body: 'وسلسلتك 6 أيام، كمّلها اليوم.', hash: '#puzzles' });
  const items = box.whatsnew([{ at: '2026-12-27T08:00:00Z', title: 'درس جديد: الفخ', hash: '#lesson-x' }, { at: '2026-12-27T08:00:00Z', title: 'رابط غلط', hash: 'https://evil.test' }], { items: [{ title: 'عادي' }, { title: 'كبير', body: 'خبر.', big: '2026-12-27T09:00:00Z' }] });
  assert.deepEqual([...items].map((x) => x.hash), ['#lesson-x', '#learn', '#news']);
  assert.equal(say({ topics: 5 }, items).title, 'درس جديد: الفخ');
  assert.equal(say({ topics: 13, run: 3, last: t - 1 }, items).body, 'خبر. وسلسلتك 3 أيام، كمّلها اليوم.');
  assert.equal(say({ topics: 13, seen: now.getTime() }, items).title, 'لغز اليوم ناطرك');
  const friday = new Date(2026, 11, 25, 19), f = t - 2, days = { [f]: 3, [f - 2]: 4, [f - 8]: 5 };
  assert.deepEqual({ ...say({ topics: 3, last: f, days }, [], friday) }, { title: 'أسبوعك: يومين ع الرقعة', body: 'خلّصت 7 بين درس ولغز ومباراة، أكتر من الأسبوع الماضي بـ2.', hash: '#profile' });
});

test('published alerts are complete, rare, and link inside the site', () => {
  const list = require('../public/data/whatsnew.json'), news = require('../public/data/news.json');
  for (const x of list) {
    assert.ok(Date.parse(x.at), x.at);
    assert.ok(x.title && x.title.length <= 60 && (x.body || '').length <= 120, x.title);
    assert.match(x.hash, /^#[a-z0-9-]+$/);
  }
  const big = news.items.filter((x) => x.big);
  assert.ok(big.length <= 1 && big.every((x) => Date.parse(x.big)), 'one big story at a time');
});

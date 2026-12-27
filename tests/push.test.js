// التذكير اليومي: الاشتراك، التوقيع، المواعيد، ونص الإشعار
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');
const { openD1 } = require('../server/d1.js');
const { nextAt } = require('../public/js/remind.js');
const SITE = 'https://raqaati.test', DAY = 86400000, HOUR = 3600000, T0 = Date.UTC(2026, 11, 27, 18);
const FCM = 'https://fcm.googleapis.com/fcm/send/';

async function setup(reply = () => 201) {
  const { handle } = await import('../accounts/push.mjs');
  const sent = [];
  let now = T0;
  const env = { DB: openD1(':memory:'), now: () => now, send: async (url, init) => { sent.push({ url, init }); const r = reply(url); if (r instanceof Error) throw r; return new Response(null, { status: r }); } };
  const ask = async (path, body, headers = {}) => {
    const res = await handle(new Request(`${SITE}/api/push/${path}`, body === undefined ? {} : { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) }), env);
    return { status: res.status, body: await res.json() };
  };
  const at = async (t) => { now = t; const n = sent.length, { body } = await ask('run', {}); return { ...body, urls: sent.slice(n).map((x) => x.url) }; };
  const rows = async () => (await env.DB.prepare('SELECT * FROM push').all()).results;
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
  await ask('on', { endpoint: FCM + 'b', at: first + DAY });
  assert.deepEqual((await rows()).map((r) => ({ ...r })), [{ endpoint: FCM + 'b', at: first + DAY, sent: 0 }]);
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
  assert.equal((await ask('on', { endpoint: FCM + 'a', at: T0 }, { Origin: 'https://evil.test' })).status, 403);
  assert.equal((await ask('on', { endpoint: FCM + 'a', at: T0 }, { 'Content-Type': 'text/plain' })).status, 415);
  await ask('off', { endpoint: 'https://web.push.apple.com/x' });
  assert.equal((await rows()).length, 2);
});

test('the next reminder skips a day already played', () => {
  const day = (d, h) => new Date(2026, 11, d, h).getTime();
  assert.equal(nextAt(19, new Date(day(27, 10)), false), day(27, 19));
  assert.equal(nextAt(19, new Date(day(27, 10)), true), day(28, 19));
  assert.equal(nextAt(19, new Date(day(27, 20)), false), day(28, 19));
});

test('the device writes the words, and never claims a streak that ended', () => {
  const box = { self: { addEventListener() {} } };
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/sw.js'), 'utf8'), box);
  const now = new Date(2026, 11, 27, 19), t = Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / DAY);
  assert.equal(box.words({ run: 6, last: t - 1 }, now).title, '6 أيام ورا بعض');
  assert.equal(box.words({ run: 6, last: t - 2, rest: 1 }, now).title, '6 أيام ورا بعض');
  assert.equal(box.words({ run: 6, last: t - 2 }, now).title, 'لغز اليوم ناطرك');
  assert.match(box.words({ run: 6, last: t - 5, due: [t - 1, t, t, t + 3] }, now).body, /^3 ردود/);
  assert.equal(box.words(null, now).title, 'لغز اليوم ناطرك');
});

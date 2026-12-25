// الحسابات: الدخول، المزامنة، الأمان، والبروفايل العام
const test = require('node:test');
const assert = require('node:assert');
const { openD1, fakeGoogle } = require('../server/d1.js');
const { merge } = require('../public/js/account.js');
const SITE = 'https://raqaati.test';
const api = import('../accounts/api.mjs');
const data = (prefs = {}, done = [], games = []) => ({ app: 'raqaati', version: 1, done, games, prefs });
const game = (n, moves = 'e4 e5') => ({ played_at: new Date(1e12 + n * 1e6).toISOString(), moves, level: '1', color: 'w', result: 'win' });

async function setup() {
  const { handle } = await api;
  let who = 'a';
  const env = { DB: openD1(':memory:'), provider: fakeGoogle(() => who) };
  const ask = (path, { method = 'GET', body, cookie = '', headers = {} } = {}) => handle(new Request(`${SITE}/api/account/${path}`, {
    method, headers: { Cookie: cookie, ...(method === 'GET' ? {} : { Origin: SITE, 'Content-Type': 'application/json' }), ...headers }, body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body || {}) }), env);
  const pair = (res, name) => res.headers.getSetCookie().find((c) => c.startsWith(`__Host-${name}=`));
  const login = async (user) => {
    who = user;
    const go = await ask('login'), back = new URL(go.headers.get('Location'));
    const res = await ask('callback' + back.search, { cookie: pair(go, 'login').split(';')[0] });
    assert.equal(res.headers.get('Location'), '/#profile-in');
    assert.match(pair(res, 'session'), /HttpOnly; Secure; SameSite=Lax/);
    return pair(res, 'session').split(';')[0];
  };
  const later = () => env.DB.prepare('UPDATE users SET updated = 0').run(); // منعدّي وقت الانتظار بين كتابتين
  return { env, ask, login, pair, later };
}

test('login, sync between two devices, conflict, and separate users', async () => {
  const { ask, login, later } = await setup();
  const phone = await login('a'), laptop = await login('a'), other = await login('b');
  const first = await (await ask('sync', { cookie: phone })).json();
  assert.equal(first.data, null);
  const put = (cookie, version, d) => ask('sync', { method: 'PUT', cookie, body: { version, data: d } });
  assert.equal((await put(phone, 0, data({ name: 'سامر' }, ['italian']))).status, 200);
  const seen = await (await ask('sync', { cookie: laptop })).json();
  assert.deepEqual([seen.version, seen.data.done, seen.data.prefs.name], [1, ['italian'], 'سامر']);
  assert.ok(!('data' in await (await ask(`sync?have=${seen.id}.1`, { cookie: laptop })).json()));
  assert.equal((await put(laptop, 1, data())).status, 429);
  await later();
  assert.equal((await put(laptop, 0, data())).status, 409);
  assert.equal((await (await ask('sync', { cookie: other })).json()).data, null);
});

test('refuses strangers, other sites, bad and huge data', async () => {
  const { env, ask, login, pair } = await setup();
  const me = await login('a'), good = { version: 0, data: data() };
  assert.equal((await ask('sync')).status, 401);
  assert.equal((await ask('sync', { cookie: '__Host-session=wrong' })).status, 401);
  assert.equal((await ask('delete', { method: 'POST' })).status, 401);
  assert.equal((await ask('sync', { method: 'PUT', cookie: me, body: good, headers: { Origin: 'https://evil.test' } })).status, 403);
  assert.equal((await ask('sync', { method: 'PUT', cookie: me, body: good, headers: { 'Content-Type': 'text/plain' } })).status, 415);
  for (const bad of ['{', { version: 0 }, { version: 'x', data: data() }, { version: 0, data: data([]) }, { version: 0, data: data({}, [1]) }, { version: 0, data: data({}, [], Array(101).fill(game(1))) }]) assert.equal((await ask('sync', { method: 'PUT', cookie: me, body: bad })).status, 400);
  assert.equal((await ask('sync', { method: 'PUT', cookie: me, body: { version: 0, data: data({ x: 'x'.repeat(800_000) }) } })).status, 413);
  // رابط رجوع مزوّر أو بلا كوكي
  const go = await ask('login'), search = new URL(go.headers.get('Location')).search;
  assert.equal((await ask('callback' + search)).headers.get('Location'), '/#profile-failed');
  assert.equal((await ask('callback?state=x&code=a', { cookie: pair(go, 'login').split(';')[0] })).headers.get('Location'), '/#profile-failed');
  // الجلسة محفوظة كبصمة، مش متل ما هي
  assert.notEqual((await env.DB.prepare('SELECT token FROM sessions').first()).token, me.split('=')[1]);
  await env.DB.prepare('UPDATE sessions SET expires = 1').run();
  assert.equal((await ask('sync', { cookie: me })).status, 401);
  assert.equal((await (await api).handle(new Request(SITE + '/api/account/login'), {})).status, 503);
});

test('public profile only when shared, with known fields only; logout and delete', async () => {
  const { env, ask, login } = await setup();
  const me = await login('a'), again = await login('a');
  await ask('sync', { method: 'PUT', cookie: me, body: { version: 0, data: data({ name: 'سامر\u202e' + 'x'.repeat(50), avatar: { piece: '<b>', tone: 'x"y' }, rating: { value: 1e99, games: 'x' }, secret: 'no', mistakes: [1], record: { by: { 1: [2, 'x', -4] }, best: { elo: 900, level: '<', name: 'z' } }, medals: { ids: ['win', '<b>'], rank: 99 }, history: { play: [[1, 800], null] } }, [], [game(1, 'd4')]) } });
  const { slug } = await (await ask('share', { method: 'POST', cookie: me })).json();
  assert.match(slug, /^[a-z0-9]{12}$/);
  const res = await ask('player/' + slug), raw = await res.text(), p = JSON.parse(raw);
  assert.ok(!/secret|mistakes|d4|google|<b>|\u202e/.test(raw));
  assert.equal([...p.name].length, 16);
  assert.deepEqual([p.avatar, p.play.value, p.record.by, p.medals, p.rank], [{ piece: 'N', tone: 'green' }, 4000, { 1: [2, 0, 0] }, ['win'], 5]);
  await ask('unshare', { method: 'POST', cookie: me });
  assert.equal((await ask('player/' + slug)).status, 404);
  assert.equal((await ask('logout', { method: 'POST', cookie: me })).status, 200);
  assert.equal((await ask('sync', { cookie: me })).status, 401);
  assert.equal((await ask('delete', { method: 'POST', cookie: again })).status, 200);
  assert.equal((await ask('sync', { cookie: again })).status, 401);
  for (const t of ['users', 'sessions']) assert.equal((await env.DB.prepare(`SELECT count(*) n FROM ${t}`).first()).n, 0);
});

test('google identity: issuer, audience, expiry and nonce are checked', async () => {
  const { identity } = await api, now = 1e12;
  const token = (c) => 'h.' + Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'me', exp: now / 1000 + 60, nonce: 'n', sub: '42', ...c })).toString('base64url') + '.s';
  const check = (c, nonce = 'n') => identity(token(c), { client: 'me', nonce, now });
  assert.equal(check({}), '42');
  for (const bad of [{ iss: 'https://evil.test' }, { aud: 'other' }, { exp: 1 }, { exp: undefined }, { nonce: 'x' }, { sub: '' }]) assert.throws(() => check(bad));
  assert.throws(() => check({ nonce: '' }, ''));
});

test('merge keeps progress from both devices', () => {
  const mine = data({ name: 'هون', race: 5, days: { 1: 2, 2: 1 }, rating: { value: 900, games: 12 }, history: { play: [[1, 900]], puzzles: [[1, 1]] }, puzzles: { value: 800, games: 1 }, record: { by: { 1: [3, 0, 0] }, best: null }, medals: { ids: ['win'], rank: 1 }, mistakes: [{ id: 'm' }] }, ['a'], [game(1), game(2)]);
  const theirs = data({ name: 'هنيك', race: 9, days: { 1: 1, 3: 4 }, rating: { value: 850, games: 10 }, history: { play: [[1, 850]], puzzles: [[1, 2]] }, puzzles: { value: 990, games: 30 }, record: { by: { 1: [2, 1, 0], 2: [1, 0, 0] }, best: { elo: 700 } }, medals: { ids: ['lesson'], rank: 2 }, mistakes: [{ id: 't' }], boards: { active: 'x', list: [] } }, ['b'], [game(2), game(3)]);
  const m = merge(mine, theirs, {}, true);
  assert.deepEqual([m.done.sort(), m.games.length, m.prefs.name, m.prefs.race, m.prefs.days], [['a', 'b'], 3, 'هنيك', 9, { 1: 2, 2: 1, 3: 4 }]);
  assert.deepEqual([m.prefs.rating.value, m.prefs.history, m.prefs.puzzles.value], [900, { play: [[1, 900]], puzzles: [[1, 2]] }, 990]);
  assert.deepEqual([m.prefs.record, m.prefs.medals, m.prefs.mistakes.length, m.prefs.boards.active], [{ by: { 1: [3, 1, 0], 2: [1, 0, 0] }, best: { elo: 700 } }, { ids: ['lesson', 'win'], rank: 2 }, 2, 'x']);
  // بعد أول مرة: اللي تغيّر على الجهاز بيغلب، والباقي من الحساب
  assert.equal(merge(mine, theirs, { name: 1 }).prefs.name, 'هون');
  assert.deepEqual(merge(mine, theirs, {}).prefs.mistakes, [{ id: 't' }]);
  assert.equal(merge(mine, null), mine);
  assert.deepEqual(merge(m, m), m);
});

test('the login button is replaced by steps inside other apps', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../public/js/install.js'), 'utf8');
  const where = new Function(src.match(/function where\(nav\) \{[\s\S]*?\n {2}\}/)[0] + '; return where;')();
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  const kind = (userAgent) => where({ userAgent, maxTouchPoints: 5 });
  assert.equal(kind(`${ios} Mobile/15E148 Twitter for iPhone/11.0`), 'app');
  assert.equal(kind(`${ios} Version/18.0 Mobile/15E148 Safari/604.1 Twitter for iPhone`), 'app');
  assert.equal(kind(`${ios} Mobile/15E148 musical_ly_40 BytedanceWebview`), 'app');
  assert.equal(kind(`${ios} Version/18.0 Mobile/15E148 Safari/604.1`), 'ios');
  assert.equal(kind(`${ios} CriOS/140.0 Mobile/15E148 Safari/604.1`), 'ios');
});

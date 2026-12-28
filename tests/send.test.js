// «ابعتلنا لعبتك»: قراءة اللي انلصق، وحماية الاستقبال
const test = require('node:test');
const assert = require('node:assert');
const { openD1, fakeGoogle } = require('../server/d1.js');
const { read } = require('../public/js/send.js');
const SITE = 'https://raqaati.test', DAY = 86400000;
const OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#';

test('reads a pasted PGN with names, clocks, variations and marks', () => {
  const pgn = `[Event "Live Chess"]\n[White "someone"]\n[Black "rival"]\n[Link "https://www.chess.com/game/live/123456789"]\n\n1. e4 {[%clk 0:09:58]} 1... e5 {[%clk 0:09:57]} 2. Nf3 d6 $6 3. d4 Bg4?! (3... exd4 4. Nxd4 (4. Qxd4 Nc6) 4... Nf6) 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. 0-0-0 Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+!! Nxb8 17. Rd8# 1-0`;
  assert.equal(read(pgn).moves.join(' '), OPERA);
  assert.equal(read(OPERA).moves.length, 33);
  assert.equal(read('1.e4 e5 2.Nf3 Nc6 3.Bb5 a6 4.Ba4 Nf6 5.O-O Be7').moves.length, 10);
});
test('reads links, with or without share text', () => {
  const at = (x) => { const r = read(x); return r.error || [r.from, !!r.video, r.link].join(' '); };
  assert.equal(at('Check out this #chess game: a vs b - https://www.chess.com/live/game/123456789'), 'Chess.com false https://www.chess.com/live/game/123456789');
  assert.equal(at('www.chess.com/game/live/123456789?username=x'), 'Chess.com false https://www.chess.com/game/live/123456789?username=x');
  assert.equal(at('https://lichess.org/abcdEFGH/black#20'), 'Lichess false https://lichess.org/abcdEFGH/black#20');
  assert.equal(at('https://vm.tiktok.com/ZGdVYJnuk/'), 'TikTok true https://vm.tiktok.com/ZGdVYJnuk/');
  assert.equal(at('http://youtu.be/abc123'), 'YouTube true https://youtu.be/abc123');
  for (const [text, error] of [['https://www.chess.com/member/x', 'page'], ['https://lichess.org/@/x', 'page'], ['https://evil.test/chess.com/game/123456', 'site'], ['https://chess.com.evil.test/game/123456', 'site'], ['', 'empty'], ['مرحبا', 'what'], ['1. e4 e5', 'short']]) assert.equal(read(text).error, error, text);
  assert.deepEqual(read('1. e4 e5 2. Nf3 Nc6 3. Qh8'), { error: 'move', token: 'Qh8', at: 3 });
  assert.equal(read('[FEN "8/8/8/8/8/8/8/K1k5 w - - 0 1"]\n1. e4 e5').error, 'fen');
});

async function setup() {
  const { handle } = await import('../accounts/send.mjs'), account = await import('../accounts/api.mjs');
  let who = 'a';
  const env = { DB: openD1(':memory:'), provider: fakeGoogle(() => who), now: () => env.time, time: Date.now() };
  const ask = (path, body, { cookie = '', ip = '1.1.1.1', headers = {} } = {}) => {
    const text = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
    return handle(new Request(`${SITE}/api/send/${path}`, { method: text === undefined ? 'GET' : 'POST', body: text, headers: { Cookie: cookie, 'CF-Connecting-IP': ip, ...(text === undefined ? {} : { Origin: SITE, 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(text)) }), ...headers } }), env);
  };
  const login = async (user) => {
    who = user;
    const hit = (path, cookie = '') => account.handle(new Request(`${SITE}/api/account/${path}`, { headers: { Cookie: cookie } }), env);
    const go = await hit('login'), pick = (res, n) => res.headers.getSetCookie().find((c) => c.startsWith(`__Host-${n}=`)).split(';')[0];
    const cookie = pick(await hit('callback' + new URL(go.headers.get('Location')).search, pick(go, 'login')), 'session');
    return { cookie, id: (await (await hit('sync', cookie)).json()).id };
  };
  return { env, ask, login };
}
const good = { moves: OPERA, link: '', side: 'w', name: 'سامر', tiktok: '@samer.chess', note: 'ضحّيت بالوزير', agree: true };

test('only the owner reads the games, and the sender can take one back', async () => {
  const { env, ask, login } = await setup();
  const owner = await login('a'), other = await login('b');
  const res = await ask('game', good), { token } = await res.json();
  assert.equal(res.status, 201);
  assert.equal((await ask('list', undefined, owner)).status, 403); // قبل ما ينحط OWNER ما حدا بيشوف
  env.OWNER = owner.id;
  assert.equal((await ask('list')).status, 403);
  assert.equal((await ask('count')).status, 403);
  assert.equal((await ask('count', undefined, other)).status, 403);
  assert.deepEqual(await (await ask('count', undefined, owner)).json(), { fresh: 1 });
  const flag = async (who) => (await (await (await import('../accounts/api.mjs')).handle(new Request(`${SITE}/api/account/sync`, { headers: { Cookie: who.cookie } }), env)).json()).owner;
  assert.deepEqual([await flag(owner), await flag(other)], [true, undefined]);
  assert.equal((await ask('list', undefined, other)).status, 403);
  const [game] = await (await ask('list', undefined, owner)).json();
  assert.deepEqual([game.moves, game.name, game.tiktok, game.done, 'who' in game, 'token' in game], [OPERA, 'سامر', 'samer.chess', 0, false, false]);
  for (const path of ['done', 'delete']) assert.equal((await ask(path, { id: game.id }, other)).status, 403);
  assert.equal((await ask('done', { id: game.id }, owner)).status, 200);
  assert.equal((await (await ask('list', undefined, owner)).json())[0].done, 1);
  await ask('withdraw', { token: 'wrong' });
  assert.equal((await (await ask('list', undefined, owner)).json()).length, 1);
  await ask('withdraw', { token });
  assert.equal((await (await ask('list', undefined, owner)).json()).length, 0);
  await ask('game', good);
  const [next] = await (await ask('list', undefined, owner)).json();
  assert.equal((await ask('delete', { id: next.id }, owner)).status, 200);
  assert.equal((await (await ask('list', undefined, owner)).json()).length, 0);
});
test('refuses bad games, other sites and floods, and forgets on time', async () => {
  const { env, ask } = await setup();
  for (const bad of [{ agree: false }, { side: 'x' }, { name: ' ' }, { moves: '' }, { moves: 'e4 e5' }, { moves: OPERA + ' <b>' }, { moves: 5 }, { tiktok: 'a b' }, { link: 'javascript:alert(1)' }, { link: 'https://evil.test/x' }, { link: 'https://chess.com.evil.test/x' }, { link: 'https://a@chess.com/x' }]) assert.equal((await ask('game', { ...good, ...bad })).status, 400, JSON.stringify(bad));
  assert.equal((await ask('game', '{')).status, 400);
  assert.equal((await ask('game', 'null')).status, 400);
  assert.equal((await ask('game', { ...good, note: 'x'.repeat(13000) })).status, 413);
  assert.equal((await ask('game', good, { headers: { Origin: 'https://evil.test' } })).status, 403);
  assert.equal((await ask('game', good, { headers: { 'Content-Type': 'text/plain' } })).status, 415);
  for (let i = 0; i < 5; i++) assert.equal((await ask('game', { ...good, moves: '', link: 'https://www.chess.com/game/live/123456' })).status, 201);
  assert.equal((await ask('game', good)).status, 429);
  assert.equal((await ask('game', good, { ip: '2.2.2.2' })).status, 201);
  const row = () => env.DB.prepare('SELECT COUNT(*) AS n, COUNT(who) AS who FROM sent').first();
  assert.ok(!JSON.stringify((await env.DB.prepare('SELECT * FROM sent').all()).results).includes('2.2.2.2'));
  env.time += 1.5 * DAY;
  assert.equal((await ask('game', good)).status, 201);
  assert.deepEqual({ ...await row() }, { n: 7, who: 1 });
  env.time += 181 * DAY;
  await ask('game', good);
  assert.equal((await row()).n, 1);
});
test('makes its own table when the database is older', async () => {
  const { env, ask } = await setup();
  await env.DB.prepare('DROP TABLE sent').run();
  assert.equal((await ask('game', good)).status, 201);
});

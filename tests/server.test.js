const test = require('node:test');
const assert = require('node:assert');
const { createServer } = require('../server/server.js');

test('API: progress, games, validation, static files', async () => {
  const server = createServer(':memory:');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://localhost:${server.address().port}`;
  const post = (p, body, type = 'application/json') => fetch(base + p, { method: 'POST', headers: { 'Content-Type': type }, body: JSON.stringify(body) });
  try {
    assert.equal((await post('/api/progress', { lesson: 'italian' })).status, 201);
    assert.equal((await post('/api/progress', { lesson: 'italian' })).status, 201);
    assert.deepEqual(await (await fetch(base + '/api/progress')).json(), ['italian']);
    assert.equal((await post('/api/progress', { lesson: '../x' })).status, 400);
    assert.equal((await post('/api/progress', { lesson: 'a' }, 'text/plain')).status, 415);
    assert.equal((await post('/api/games', { level: '2', color: 'w', result: 'win', moves: 'e4 e5' })).status, 201);
    assert.equal((await post('/api/games', { level: '99' })).status, 400);
    assert.equal((await (await fetch(base + '/api/games')).json()).length, 1);
    assert.equal((await fetch(base + '/js/chess.js')).status, 200);
    assert.equal((await fetch(base + '/..%2fserver%2fserver.js')).status, 403);
  } finally {
    server.closeAllConnections();
    server.close();
  }
});

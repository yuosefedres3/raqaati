// كل قصة فيها نقلات لازم تكون نقلاتها قانونية
const test = require('node:test');
const assert = require('node:assert');
const Chess = require('../public/js/chess.js');
const stories = require('../public/data/stories.json');

test('stories are complete and their moves are legal', () => {
  const ids = new Set();
  for (const s of stories) {
    assert.ok(s.id && s.title && s.when && s.body.length, s.id);
    assert.ok(!ids.has(s.id), `duplicate ${s.id}`);
    ids.add(s.id);
    if (!s.moves) continue;
    const chess = new (Chess.Chess || Chess)();
    for (const m of s.moves.split(' ')) assert.ok(chess.move(m), `${s.id}: ${m}`);
  }
});

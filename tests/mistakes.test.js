const test = require('node:test');
const assert = require('node:assert');
const Chess = require('../public/js/chess.js');
const M = require('../public/js/mistakes.js');

const item = { fen: Chess.START, played: 'f2f3', best: 'e2e4', grade: 'mistake' };

test('keeps real mistakes once', () => {
  let list = M.add([], item, 1000);
  assert.strictEqual(list.length, 1);
  assert.strictEqual(M.add(list, item, 2000), list);
  assert.strictEqual(M.add([], Object.assign({}, item, { grade: 'good' }), 1).length, 0);
  assert.strictEqual(M.add([], Object.assign({}, item, { best: 'f2f3' }), 1).length, 0);
  assert.strictEqual(list[0].phase, 'opening');
});

test('comes back later, then goes away', () => {
  let list = M.add([], item, 0);
  const id = list[0].id;
  assert.strictEqual(M.due(list, 0).length, 1);
  list = M.answer(list, id, true, 0);
  assert.strictEqual(M.due(list, M.DAY).length, 0);
  assert.strictEqual(M.due(list, 3 * M.DAY).length, 1);
  list = M.answer(list, id, false, 3 * M.DAY);
  assert.strictEqual(list[0].box, 0);
  list = M.answer(M.answer(M.answer(list, id, true, 0), id, true, 0), id, true, 0);
  assert.strictEqual(list.length, 0);
});

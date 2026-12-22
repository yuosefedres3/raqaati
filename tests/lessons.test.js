const test = require('node:test');
const assert = require('node:assert');
const Chess = require('../public/js/chess.js');
const categories = require('../public/js/data.js');

test('every lesson move is legal and notation is exact', () => {
  const ids = new Set();
  const errors = [];
  for (const cat of categories) for (const lesson of cat.lessons) {
    assert.ok(!ids.has(lesson.id), lesson.id);
    ids.add(lesson.id);
    const chess = new Chess(lesson.fen);
    if (chess.inCheck(chess.turn === 'w' ? 'b' : 'w')) errors.push(`${lesson.id}: illegal position`);
    for (const [san] of lesson.steps) {
      if (!san) continue;
      const done = chess.move(san);
      if (!done) { errors.push(`${lesson.id}: illegal ${san}`); break; }
      if (done.san !== san) errors.push(`${lesson.id}: ${san} should be ${done.san}`);
    }
  }
  assert.deepStrictEqual(errors, []);
});

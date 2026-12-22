const test = require('node:test');
const assert = require('node:assert');
const Chess = require('../public/js/chess.js');
const puzzles = require('../public/data/puzzles.json');

test('every puzzle plays through legally and mate puzzles end in mate', () => {
  assert.ok(puzzles.length >= 50);
  assert.strictEqual(new Set(puzzles.map((p) => p.id)).size, puzzles.length);
  for (const p of puzzles) {
    const chess = new Chess(p.fen);
    assert.strictEqual(p.moves.length % 2, 0, p.id);
    for (const uci of p.moves) assert.ok(chess.move(uci), `${p.id} ${uci}`);
    if (p.theme.startsWith('mate')) {
      assert.strictEqual(chess.result()?.type, 'mate', p.id);
      assert.strictEqual(p.moves.length / 2, Number(p.theme.slice(4)), p.id);
    }
  }
});

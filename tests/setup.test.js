const test = require('node:test');
const assert = require('node:assert/strict');
const Chess = require('../public/js/chess.js');
const { check, rights, parse, READY, BARE } = require('../public/js/setup.js');
const board = (placement) => new Chess(placement + ' w - - 0 1').board;

test('a normal position is accepted, with castling when kings and rooks are home', () => {
  assert.deepEqual(check(new Chess().board, 'w'), { fen: Chess.START, error: null });
  assert.equal(check(new Chess().board, 'b', false).fen, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b - - 0 1');
  assert.equal(rights(new Chess(BARE).board), '');
  assert.equal(check(new Chess(BARE).board, 'w').error, null);
});
test('impossible positions never reach the engine', () => {
  const bad = (placement, turn = 'w') => assert.ok(check(board(placement), turn).error, placement);
  bad('8/8/8/8/8/8/8/4K3'); // بلا ملك أسود
  bad('4k3/8/8/8/8/8/8/3KK3');
  bad('P3k3/8/8/8/8/8/8/4K3');
  bad('4k3/8/8/8/8/P7/PPPPPPPP/4K3');
  bad('4k3/8/8/8/8/Q7/PPPPPPPP/Q3K3'); // وزيرين و8 بيادق
  bad('4k3/8/8/8/8/8/8/4RK2'); // الأسود بكش ودور الأبيض
  bad('8/8/8/3kK3/8/8/8/8'); // الملكين لزقين
  assert.equal(check(board('4k3/8/8/8/8/8/8/4RK2'), 'b').error, null);
  assert.equal(check(board('4k3/8/8/8/8/Q7/PPPPPPP1/Q3K3'), 'w').error, null);
});
test('every ready position is legal and playable', () => {
  for (const [name, fen] of READY) {
    const p = parse(fen);
    assert.equal(p.error, null, name);
    assert.equal(new Chess(p.fen).result(), null, name);
  }
});
test('a pasted FEN is read, and nonsense is refused', () => {
  assert.equal(parse('  ' + Chess.START + ' ').fen, Chess.START);
  assert.equal(parse('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b - - 3 9').fen, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b - - 0 1');
  for (const bad of ['', 'hello', '8/8/8/8/8/8/8/8 w', '4k3/9/8/8/8/8/8/4K3 w', '4k3/8/8/8/8/8/8/4K3 x', '4k3/8/8/8/8/8/4K3 w']) assert.ok(parse(bad).error, bad);
});

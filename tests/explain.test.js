const test = require('node:test');
const assert = require('node:assert');
const Coach = require('../public/js/explain.js');
const smothered = '5r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1';
const forkPos = 'r3k3/5ppp/8/3N4/8/8/5PPP/5RK1 w - - 0 1';

test('sacrifice is recognised, ordinary moves are not', () => {
  assert.equal(Coach.isSacrifice(smothered, 'b3g8'), true);
  assert.equal(Coach.isSacrifice(forkPos, 'd5c7'), false);
});
test('grades', () => {
  const s = (cp, best, extra) => Object.assign({ cp, best, mate: null }, extra);
  assert.equal(Coach.classify({ fen: smothered, uci: 'b3g8', before: s(10000, 'b3g8'), after: s(10000) }), 'brilliant');
  assert.equal(Coach.classify({ fen: forkPos, uci: 'd5c7', before: s(800, 'd5c7'), after: s(800) }), 'best');
  assert.equal(Coach.classify({ fen: forkPos, uci: 'g2g3', before: s(800, 'd5c7'), after: s(0) }), 'blunder');
});
test('explanations', () => {
  assert.match(Coach.ideas(forkPos, 'd5c7').join(' '), /شوكة/);
  const why = Coach.explain({
    fen: forkPos, uci: 'd5b6', grade: 'blunder',
    before: { cp: 800, mate: null, best: 'd5c7' }, after: { cp: -100, mate: null, best: 'a8a2' },
  }).join(' ');
  assert.match(why, /الأحسن كانت Nc7\+/);
  assert.equal(Coach.describe(forkPos, 'd5c7'), 'الحصان من d5 على c7');
});

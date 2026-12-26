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

test('no lesson move is left without an explanation', () => {
  for (const c of categories) for (const l of c.lessons) for (const [san, text] of l.steps) assert.ok(text, `${l.id}: ${san}`);
});

test('every added opening is legal in all its branches and is fully explained', () => {
  const defenses = categories.find((c) => c.id === 'openings').lessons.filter((l) => l.side === 'b' || l.more);
  assert.ok(defenses.length >= 22);
  for (const l of defenses) {
    if (l.side === 'b') assert.ok(['e4', 'd4'].includes(l.against) && l.steps[0][0] === l.against, l.id);
    for (const b of l.branches || []) {
      const chess = new Chess();
      for (const [san, text] of l.steps.slice(0, b.from).concat(b.steps)) {
        assert.ok(text, `${l.id} / ${b.title}: ${san}`);
        assert.equal(chess.move(san)?.san, san, `${l.id} / ${b.title}`);
      }
      assert.equal(b.from % 2, l.side === 'b' ? 0 : 1, 'الفرع بيبلّش بنقلة الخصم');
      assert.notEqual(b.steps[0][0], l.steps[b.from][0], `${l.id} / ${b.title}`);
    }
    if (l.more) for (const k of ['idea', 'pieces', 'mistake']) assert.ok(l.plan[k], l.id);
  }
});

test('every lesson, section and branch has an English name', () => {
  const latin = /^[A-Za-zÀ-ÿ0-9 '’:,()-]+$/;
  for (const c of categories) {
    assert.match(c.en, latin);
    for (const l of c.lessons) for (const x of [l, ...(l.branches || [])]) assert.match(x.en || '', latin, `${l.id}: ${x.title}`);
  }
});

test('every story has an English name', () => {
  for (const s of require('../public/data/stories.json')) assert.match(s.en || '', /^[A-Za-zÀ-ÿ0-9 '’:,-]+$/, s.id);
});

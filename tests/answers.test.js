const test = require('node:test');
const assert = require('node:assert/strict');
const Chess = require('../public/js/chess.js');
const { TREE, STAGE, GAPS, lines, lineId, stages, review } = require('../public/js/answers.js');
const { speakable } = require('../public/js/speech.js');
const ids = new Set(require('../public/js/data.js').flatMap((c) => c.lessons.map((l) => l.id)));

test('every opponent move has one legal answer with a reason', () => {
  for (const side of ['b', 'w']) for (const path of lines(side)) {
    const chess = new Chess();
    TREE[side].start.forEach((m) => chess.move(m));
    for (const o of path) {
      for (const m of [o.move, o.answer]) assert.equal(chess.move(m)?.san, m, `${side} ${lineId(path)}: ${m}`);
      assert.ok(o.why.length > 5 && !/[A-Za-z]/.test(speakable(o.why)), o.why);
      assert.ok(!o.lesson || ids.has(o.lesson), o.lesson);
    }
  }
});

test('no choice is listed twice, and saved line names are unique', () => {
  const walk = (options) => { assert.equal(new Set(options.map((o) => o.move)).size, options.length); options.forEach((o) => walk(o.kids)); };
  for (const side of ['b', 'w']) { walk(TREE[side].options); assert.equal(new Set(lines(side).map(lineId)).size, lines(side).length); }
});

test('stages cover every line once, five at a time, common ones first', () => {
  for (const side of ['b', 'w']) {
    const all = stages(side);
    assert.ok(all.every((s, i) => s.length === STAGE || i === all.length - 1));
    assert.deepEqual(all.flat().map(lineId).sort(), lines(side).map(lineId).sort());
    assert.equal(lineId(all[0][0]), lineId(lines(side)[0]));
  }
});

test('a learned reply comes back later each time, and tomorrow when forgotten', () => {
  let saved = review(null, true, 100);
  assert.deepEqual(saved, [0, 101]);
  assert.equal(review(saved, true, 100), saved, 'repeating it early changes nothing');
  for (const gap of GAPS.slice(1).concat(GAPS.at(-1))) { const day = saved[1]; saved = review(saved, true, day); assert.equal(saved[1], day + gap); }
  assert.deepEqual(review(saved, false, 500), [0, 501]);
  assert.equal(review(null, false, 100), null, 'not learned yet');
});

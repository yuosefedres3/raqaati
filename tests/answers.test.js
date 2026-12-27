const test = require('node:test');
const assert = require('node:assert/strict');
const Chess = require('../public/js/chess.js');
const { TREE, lines, lineId } = require('../public/js/answers.js');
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

const test = require('node:test');
const assert = require('node:assert');
const C = require('../public/js/challenge.js');
const Chess = require('../public/js/chess.js');
const stories = require('../public/data/stories.json');
const puzzles = require('../public/data/puzzles.json');

test('the daily streak counts one solve a day, and breaks after a missed day', () => {
  let s = C.solve(C.miss(C.open(null, 100)));
  assert.deepEqual([s.tries, s.streak, s.total], [2, 1, 1]);
  assert.equal(C.solve(s), s);
  assert.equal(C.miss(s), s);
  s = C.solve(C.open(s, 101));
  assert.deepEqual([s.tries, s.streak], [1, 2]);
  assert.equal(C.streakNow(s, 102), 2);
  assert.equal(C.streakNow(s, 103), 0);
  s = C.solve(C.open(s, 104));
  assert.deepEqual([s.streak, s.best, s.total], [1, 2, 3]);
});
test('the shared daily result shows the tries and not the move', () => {
  const text = C.dailyText({ tries: 3, streak: 4 }, 'https://x.test/');
  assert.match(text, /🟥🟥🟩\n/);
  assert.match(text, /من تالت محاولة.*4 أيام/);
  assert.ok(!/[a-h][1-8]/.test(text));
});
test('the race gets harder and never repeats a puzzle', () => {
  const used = new Set(), seen = [];
  for (let n = 0; n < 40; n++) { const p = C.raceNext(puzzles, used, n); assert.ok(!used.has(p.id)); used.add(p.id); seen.push(p.rating); }
  const mean = (a) => a.reduce((x, y) => x + y) / a.length;
  assert.ok(mean(seen.slice(0, 5)) + 200 < mean(seen.slice(15, 20)));
  assert.equal(C.raceNext(puzzles, new Set(puzzles.map((p) => p.id)), 3), null);
});
test('every champion game is legal, starts on the right side, and was not lost', () => {
  for (const hero of C.HEROES) {
    const moves = stories.find((s) => s.id === hero.id).moves.split(' '), chess = new Chess();
    moves.forEach((m, i) => { if (i === hero.from) assert.equal(chess.turn, hero.side, hero.id); assert.ok(chess.move(m), `${hero.id} ${m}`); });
    // المباراة ممكن تخلص قبل المات
    if (chess.result()) assert.equal(chess.result().winner, hero.side);
    assert.ok(hero.to <= moves.length);
    assert.equal(C.percent(C.guesses(hero) * 3, hero), 100);
  }
});
test('ranks rise with lessons and puzzles, and medals start locked', () => {
  const none = { lessons: 0, allLessons: 54, games: [], puzzles: 0, brilliants: 0, streak: 0, race: 0, hero: 0 };
  assert.equal(C.rank(none).now.name, 'بيدق');
  assert.equal(C.rank({ ...none, lessons: 6 }).now.name, 'حصان');
  assert.deepEqual([C.rank({ ...none, lessons: 54, puzzles: 200 }).next, C.rank({ ...none, lessons: 54, puzzles: 200 }).left], [null, 0]);
  assert.ok(C.MEDALS.every((m) => !m.got(none)));
  const helped = { ...none, games: [{ result: 'win', delta: null, level: '6' }] };
  assert.ok(!C.MEDALS.find((m) => m.id === 'win').got(helped));
});

const test = require('node:test');
const assert = require('node:assert');
const Chess = require('../public/js/chess.js');
const P = require('../public/js/plan.js');
const lessons = require('../public/js/data.js').flatMap((c) => c.lessons.map((l) => l.id));
const puzzles = require('../public/data/puzzles.json');

const DAY = 86400000, now = Date.UTC(2026, 11, 23, 12);
const make = (extra) => P.build(Object.assign({ habits: [], order: lessons, done: new Set(), due: 0, last: null, now }, extra));
const habit = (kind, n, at = now) => Array.from({ length: n }, () => ({ kind, at }));

test('every topic points at real lessons and has enough puzzles', () => {
  for (const [id, k] of Object.entries(P.KINDS)) {
    for (const l of k.lessons) assert.ok(lessons.includes(l), `${id}: ${l}`);
    assert.strictEqual(P.pick(puzzles, id, 800, []).length, P.PUZZLES, id);
    for (const p of P.pick(puzzles, id, 800, [])) assert.ok(k.themes.includes(puzzles.find((x) => x.id === p).theme));
  }
});

test('names the kind of mistake', () => {
  const kind = (fen, played, best, grade = 'blunder') => P.kindOf({ fen, played, best, grade });
  // وزير راح على مربع بياكله بيدق
  assert.strictEqual(kind('4k3/6p1/8/8/8/8/8/3QK3 w - - 0 30', 'd1h5', 'd1d4'), 'endgame');
  assert.strictEqual(kind('4k3/6p1/8/8/8/3Q4/8/4K3 w - - 0 30', 'd3g6', 'd3d4'), 'endgame');
  assert.strictEqual(kind('4k3/6p1/8/8/8/3Q4/8/4K3 w - - 0 30', 'd3h7', 'd3d4'), 'endgame');
  assert.strictEqual(kind('4k3/6p1/8/8/8/4Q3/8/4K3 w - - 0 30', 'e3h6', 'e3e6'), 'loose');
  // المات المجنون
  assert.strictEqual(kind('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'g2g4', 'e2e4'), 'danger');
  // مات على الصف الأخير فات
  assert.strictEqual(kind('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 30', 'd1d2', 'd1d8'), 'mate');
  // قلعة ببلاش
  assert.strictEqual(kind('3r2k1/5ppp/8/8/8/8/3Q1PPP/6K1 w - - 0 30', 'g1f1', 'd2d8'), 'mate');
  assert.strictEqual(kind('6k1/5ppp/8/3r4/8/8/3Q1PPP/6K1 w - - 0 30', 'd2e3', 'd2d5', 'mistake'), 'capture');
  assert.strictEqual(kind(Chess.START, 'f2f3', 'e2e4', 'mistake'), 'opening');
});

test('a beginner starts at the first lesson and plays a game', () => {
  const plan = make();
  assert.strictEqual(plan.kind, null);
  assert.strictEqual(plan.lesson, lessons[0]);
  assert.strictEqual(plan.third.type, 'game');
  assert.strictEqual(make({ done: new Set(lessons) }).lesson !== undefined, true);
});

test('follows the most common recent mistake and skips finished lessons', () => {
  const habits = [...habit('fork', 2), ...habit('loose', 4), ...habit('endgame', 9, now - 40 * DAY)];
  const plan = make({ habits, done: new Set(['values']), due: 7 });
  assert.deepStrictEqual([plan.kind, plan.count, plan.total, plan.lesson], ['loose', 4, 6, 'plan']);
  assert.deepStrictEqual(plan.third, { type: 'mistakes', need: 3, done: 0 });
});

test('steps tick once, and a finished topic changes the next day', () => {
  const habits = [...habit('loose', 4), ...habit('fork', 2)];
  let plan = make({ habits, due: 1 });
  plan.puzzles = ['a', 'b', 'c'];
  assert.strictEqual(P.tick(plan, 'lesson', 'other'), plan);
  assert.strictEqual(P.tick(plan, 'game'), plan);
  plan = P.tick(plan, 'lesson', plan.lesson);
  for (const id of ['a', 'a', 'b', 'c', 'zzz']) plan = P.tick(plan, 'puzzle', id);
  assert.strictEqual(P.complete(plan), false);
  plan = P.tick(plan, 'mistakes');
  assert.strictEqual(P.tick(plan, 'mistakes'), plan);
  assert.strictEqual(P.complete(plan), true);
  assert.strictEqual(make({ habits, last: plan, now: now + DAY }).kind, 'fork');
  assert.strictEqual(make({ habits, last: make({ habits }), now: now + DAY }).kind, 'loose');
});

test('puzzles avoid the ones already solved', () => {
  const first = P.pick(puzzles, 'fork', 900, []);
  const second = P.pick(puzzles, 'fork', 900, first);
  assert.ok(second.every((id) => !first.includes(id)));
});

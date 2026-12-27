const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../public/js/profile.js');

test('results are counted per opponent, and the strongest win is kept', () => {
  let r = P.addGame(null, { level: '2', result: 'win' }, 700);
  r = P.addGame(r, { level: '2', result: 'loss' }, 700);
  r = P.addGame(r, { level: 'online', result: 'win', rival: { name: 'سامر' } }, 900);
  r = P.addGame(r, { level: '6', result: 'draw' }, 2800);
  assert.deepEqual(r.by, { 2: [1, 0, 1], online: [1, 0, 0], 6: [0, 1, 0] });
  assert.deepEqual(r.best, { elo: 900, level: 'online', name: 'سامر' });
  assert.deepEqual(P.totals(r), { win: 2, draw: 1, loss: 1, games: 4 });
  assert.equal(P.totals(null).games, 0);
});
test('older games give back the rating line, oldest first', () => {
  const games = [{ delta: 10, played_at: '2026-12-03T10:00:00Z' }, { delta: null, played_at: '2026-12-02T10:00:00Z' }, { delta: -20, played_at: '2026-12-01T10:00:00Z' }];
  assert.deepEqual(P.rewind(790, games).map((p) => p[1]), [800, 780, 790]);
  assert.deepEqual(P.rewind(800, []).map((p) => p[1]), [800]);
  assert.equal(P.addPoint(Array.from({ length: 500 }, () => [0, 1]), 2, 3).length, 500);
});
test('streaks count neighbouring days, and yesterday still counts', () => {
  const days = [10, 11, 12, 20, 21].reduce((all, d) => P.addDay(all, d), {});
  const short = (all, t) => { const { now, best } = P.streaks(all, t); return { now, best }; };
  assert.deepEqual(short(days, 21), { now: 2, best: 3 });
  assert.deepEqual(short(days, 22), { now: 2, best: 3 });
  assert.deepEqual(short(days, 23), { now: 0, best: 3 });
  assert.deepEqual(short({}, 0), { now: 0, best: 0 });
  assert.equal(P.addDay(days, 21)[21], 2);
});
test('five days in a row earn a rest day, two at most, and it is spent on a missed day', () => {
  const row = (...list) => Object.fromEntries(list.map((d) => [d, 1]));
  const five = row(1, 2, 3, 4, 5);
  assert.deepEqual(P.streaks(five, 5), { now: 5, best: 5, rest: 1, rests: [] });
  assert.deepEqual(P.streaks(five, 7), { now: 5, best: 5, rest: 0, rests: [6] });
  assert.equal(P.streaks(five, 8).now, 0);
  assert.deepEqual(P.streaks(row(1, 2, 3, 4, 5, 7), 7), { now: 6, best: 6, rest: 0, rests: [6] });
  assert.equal(P.streaks(row(1, 2, 3, 4, 5, 7, 9), 9).now, 1, 'only one was earned');
  assert.equal(P.streaks(Object.fromEntries(Array.from({ length: 20 }, (_, i) => [i, 1])), 19).rest, 2);
});
test('the longest known line names the opening', () => {
  const index = new Map([['e4', "King's Pawn"], ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game']]);
  assert.equal(P.openingOf(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], index), 'Italian Game');
  assert.equal(P.openingOf(['e4', 'c5'], index), "King's Pawn");
  assert.equal(P.openingOf(['h4'], index), null);
});
test('an avatar from the network must be one we know', () => {
  assert.deepEqual(P.avatarOf({ piece: 'Q', tone: 'wine', x: 1 }), { piece: 'Q', tone: 'wine' });
  for (const bad of [null, 'Q', { piece: '<img>', tone: 'wine' }, { piece: 'Q', tone: 'url(x)' }]) assert.equal(P.avatarOf(bad), null);
});

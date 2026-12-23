const test = require('node:test');
const assert = require('node:assert');
const { players } = require('../public/data/champions.json');
const groups = require('../public/data/videos.json');
const { TITLES, COUNTRIES, filter } = require('../public/js/people.js');
const categories = require('../public/js/data.js');

test('every player has a real title, country, FIDE id and dated rating', () => {
  const titles = TITLES.map((t) => t[0]);
  assert.strictEqual(new Set(players.map((p) => p.id)).size, players.length);
  for (const p of players) {
    assert.ok(titles.includes(p.title) && COUNTRIES[p.country], p.id);
    assert.match(p.id, /^\d{5,9}$/);
    assert.match(p.date, /^\d{4}-\d{2}$/);
    assert.ok(p.latin && p.rating >= 1000 && p.peak >= p.rating && p.peak < 2900, p.id);
    assert.ok(!('born' in p));
  }
});
test('the celebrated champion is listed and has a story', () => {
  assert.ok(players.some((p) => p.id === '7611625'));
  assert.ok(require('../public/data/stories.json').some((s) => s.id === 'mazen'));
});
test('search ignores hamza forms and works in both scripts', () => {
  assert.ok(filter(players, { text: 'باسم امين' }).some((p) => p.id === '10601457'));
  assert.ok(filter(players, { text: 'bassem' }).some((p) => p.id === '10601457'));
  assert.ok(filter(players, { title: 'GM', country: 'eg' }).every((p) => p.title === 'GM' && p.country === 'eg'));
});
test('videos are unique and each one leads to a page that exists', () => {
  const lessons = new Set(categories.flatMap((c) => c.lessons.map((l) => 'lesson-' + l.id)));
  const pages = new Set(['learn', 'openings', 'puzzles', ...categories.map((c) => 'cat-' + c.id)]);
  const all = groups.flatMap((g) => g.videos);
  assert.strictEqual(new Set(all.map((v) => v.id)).size, all.length);
  for (const v of all) {
    assert.match(v.id, /^[\w-]{11}$/);
    assert.ok(v.title && v.by && v.minutes > 0);
    assert.ok(lessons.has(v.next[0]) || pages.has(v.next[0]), v.next[0]);
  }
});

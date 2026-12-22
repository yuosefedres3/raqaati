const test = require('node:test');
const assert = require('node:assert');
const { BOTS, parseTime, clockText, change } = require('../public/js/rating.js');

test('rating moves toward the result', () => {
  assert.ok(change(800, 800, 1, 0) > 0);
  assert.strictEqual(change(800, 800, 1, 0), -change(800, 800, 0, 0));
  assert.ok(change(800, 1500, 1, 20) > change(800, 400, 1, 20));
  assert.strictEqual(change(800, 800, 0.5, 5), 0);
});
test('time controls and clock text', () => {
  assert.deepStrictEqual(parseTime('3_2'), { base: 180000, inc: 2000 });
  assert.strictEqual(parseTime('none'), null);
  assert.strictEqual(clockText(600000), '10:00');
  assert.strictEqual(clockText(9500), '0:09.5');
  assert.strictEqual(clockText(-5), '0:00.0');
});
test('bots get stronger in order', () => {
  for (let i = 1; i < BOTS.length; i++) assert.ok(BOTS[i].elo > BOTS[i - 1].elo);
});

const test = require('node:test');
const assert = require('node:assert');
const { reader, packet } = require('../public/js/online.js');

test('packets survive being split and joined', () => {
  const got = [];
  const read = reader((header, body) => got.push([header, body.length]));
  const long = packet(0x31, new Array(300).fill(7));
  const bytes = new Uint8Array([...long, ...packet(0x90, [0, 1, 0])]);
  for (let i = 0; i < bytes.length; i += 5) read(bytes.subarray(i, i + 5));
  assert.deepStrictEqual(got, [[0x31, 300], [0x90, 3]]);
});

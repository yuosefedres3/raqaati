// بيرسم أيقونة التطبيق (رقعة صغيرة) بدون مكتبات: node tools/build-icons.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const table = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (buf) => (buf.reduce((c, b) => table[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(data.length + 12);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), data.length + 8);
  return out;
}
function png(size) {
  const DARK = [19, 21, 27], LIGHT = [235, 236, 208], GREEN = [111, 149, 82], GOLD = [240, 181, 46];
  const margin = Math.round(size * 0.16), cell = (size - 2 * margin) / 4;
  const rows = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor((x - margin) / cell), cy = Math.floor((y - margin) / cell);
      const inside = x >= margin && y >= margin && cx < 4 && cy < 4;
      const color = !inside ? DARK : cx === 2 && cy === 1 ? GOLD : (cx + cy) % 2 ? GREEN : LIGHT;
      rows.set(color, y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
for (const size of [180, 192, 512]) fs.writeFileSync(path.join(__dirname, '..', 'public', 'assets', 'icons', `icon-${size}.png`), png(size));

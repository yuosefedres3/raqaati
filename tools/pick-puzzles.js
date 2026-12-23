// بيختار ألغاز الموقع من قاعدة ألغاز Lichess المفتوحة (CC0): https://database.lichess.org/#puzzles
// التشغيل: node tools/pick-puzzles.js <مسار lichess_db_puzzle.csv.zst>
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const Chess = require('../public/js/chess.js');
const OUT = path.join(__dirname, '../public/data/puzzles.json');
const PER_CELL = 16, FROM = 400, TO = 2200;
// موضوع واحد لكل لغز: أول واحد بيطابق
const THEMES = [['mateIn1', 'mate1'], ['mateIn2', 'mate2'], ['mateIn3', 'mate3'], ['promotion', 'promotion'], ['smotheredMate', null], ['mate', null], ['equality', null],
  ['fork', 'fork'], ['pin', 'pin'], ['skewer', 'skewer'], ['discoveredAttack', 'discovered'], ['deflection', 'deflection'], ['trappedPiece', 'trapped'], ['hangingPiece', 'hanging'], ['crushing', 'win'], ['advantage', 'win']];

// الملف مضغوط بأجزاء (pzstd): قبل كل جزء 12 بايت فيها طوله
function* lines(file) {
  const fd = fs.openSync(file, 'r'), head = Buffer.alloc(12);
  let at = 0, rest = Buffer.alloc(0);
  while (fs.readSync(fd, head, 0, 12, at) === 12) {
    if ((head.readUInt32LE(0) & 0xfffffff0) >>> 0 !== 0x184d2a50 || head.readUInt32LE(4) !== 4) throw new Error('شكل الملف مش متوقّع');
    const part = Buffer.alloc(head.readUInt32LE(8));
    fs.readSync(fd, part, 0, part.length, at + 12);
    at += 12 + part.length;
    const data = Buffer.concat([rest, zlib.zstdDecompressSync(part)]), end = data.lastIndexOf(10);
    rest = data.subarray(end + 1);
    yield* data.toString('latin1', 0, end).split('\n');
  }
  fs.closeSync(fd);
}

{
  const cells = new Map();
  let seen = 0;
  for (const line of lines(process.argv[2])) {
    const [id, fen, moves, rating, deviation, popularity, plays, tags] = line.split(',');
    if (!(+plays >= 1500) || +popularity < 94 || +deviation > 80 || +rating < FROM || +rating >= TO) continue;
    const uci = moves.split(' ');
    if (uci.length > 8) continue;
    const list = tags.split(' ');
    const theme = THEMES.find(([tag]) => list.includes(tag))?.[1];
    if (!theme) continue;
    seen++;
    const key = theme + Math.floor(rating / 100);
    if (!cells.has(key)) cells.set(key, []);
    const cell = cells.get(key);
    // منخلّي أحسن الألغاز بكل خانة: الأحب للناس، بعدين الأكتر تجربة
    cell.push({ id, fen, moves: uci, theme, rating: +rating, score: popularity * 1e7 + +plays });
    if (cell.length > PER_CELL * 4) { cell.sort((a, b) => b.score - a.score); cell.length = PER_CELL; }
  }
  const puzzles = [];
  for (const cell of cells.values()) {
    cell.sort((a, b) => b.score - a.score);
    for (const { score, ...p } of cell.slice(0, PER_CELL)) {
      const chess = new Chess(p.fen);
      if (p.moves.every((m) => chess.move(m)) && (!p.theme.startsWith('mate') || (chess.result()?.type === 'mate' && p.moves.length / 2 === +p.theme.slice(4)))) puzzles.push(p);
      else console.log('مرفوض', p.id);
    }
  }
  puzzles.sort((a, b) => a.rating - b.rating || (a.id < b.id ? -1 : 1));
  fs.writeFileSync(OUT, '[\n' + puzzles.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n');
  const count = {};
  puzzles.forEach((p) => { count[p.theme] = (count[p.theme] || 0) + 1; });
  console.log({ fits: seen, picked: puzzles.length, bytes: fs.statSync(OUT).size, gzip: zlib.gzipSync(fs.readFileSync(OUT)).length, count });
}

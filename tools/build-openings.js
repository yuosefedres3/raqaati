// يحوّل ملفات ECO إلى data/openings.json ويتأكد إن كل نقلة قانونية
const fs = require('node:fs');
const path = require('node:path');
const Chess = require('../public/js/chess.js');
const out = [];
for (const f of 'abcde') {
  for (const line of fs.readFileSync(path.join(__dirname, 'openings', `${f}.tsv`), 'utf8').trim().split(/\r?\n/).slice(1)) {
    const [eco, name, pgn] = line.split('\t');
    const chess = new Chess();
    const moves = pgn.split(/\s+/).filter((t) => !/^\d+\./.test(t)).map((san) => {
      const m = chess.move(san);
      if (!m) throw new Error(`${name}: ${san}`);
      return m.san;
    });
    out.push([eco, name, moves.join(' ')]);
  }
}
fs.writeFileSync(path.join(__dirname, '../public/data/openings.json'), JSON.stringify(out).replace(/\],\[/g, '],\n['));
console.log(out.length, 'openings,', new Set(out.map((o) => o[1].split(':')[0])).size, 'families');

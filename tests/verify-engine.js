// يتأكد من ألغاز التكتيك والنهايات باستخدام Stockfish
const { spawn } = require('node:child_process');
const path = require('node:path');
const Chess = require('../public/js/chess.js');
const categories = require('../public/js/data.js');
const sf = spawn(process.execPath, [path.join(__dirname, '../public/engine/stockfish-19-lite-single.js')]);
let buffer = '', waiter;
sf.stdout.on('data', (d) => {
  buffer += d;
  const lines = buffer.split(/\r?\n/);
  buffer = lines.pop();
  lines.forEach((l) => waiter && waiter(l));
});
const search = (fen) => new Promise((resolve) => {
  let score = '';
  waiter = (l) => {
    const m = /score (cp|mate) (-?\d+)/.exec(l);
    if (m) score = `${m[1]} ${m[2]}`;
    if (l.startsWith('bestmove')) resolve({ best: l.split(' ')[1], score });
  };
  sf.stdin.write(`position fen ${fen}\ngo depth 18\n`);
});
(async () => {
  for (const cat of categories.filter((c) => ['tactics', 'endgame', 'middlegame'].includes(c.id))) {
    for (const lesson of cat.lessons) {
      if (!lesson.fen) continue;
      const chess = new Chess(lesson.fen);
      const notes = [];
      for (const [i, [san]] of lesson.steps.entries()) {
        if (!san) continue;
        const mine = chess.turn === (lesson.side || 'w');
        const found = await search(chess.fen());
        const expected = chess.find(san);
        const uci = Chess.squareName(expected.from) + Chess.squareName(expected.to) + (expected.promotion || '');
        if (mine) notes.push(`${san}=${found.best === uci ? 'best' : 'sf:' + chess.san(chess.find(found.best))} (${found.score})`);
        chess.move(san);
      }
      console.log(lesson.id, notes.join(' | '));
    }
  }
  sf.kill();
})();

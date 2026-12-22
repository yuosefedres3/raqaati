// بيولّد public/data/puzzles.json: المحرك بيلعب ضد حاله بمستوى ضعيف، ومنطلّع اللحظات
// اللي فيها حل واحد واضح (مات أو ربح قطع). التشغيل: node tools/build-puzzles.js [دقايق]
const { spawn } = require('node:child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const Chess = require('../public/js/chess.js');

const OUT = path.join(__dirname, '../public/data/puzzles.json');
const ENGINE = path.join(__dirname, '../public/engine/stockfish-19-lite-single.js');
const MINUTES = Number(process.argv[2]) || 8;
const LIMITS = { mate1: 45, mate2: 60, mate3: 30, fork: 60, hanging: 45, promotion: 20, win: 90 };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

function engine() {
  const process_ = spawn(process.execPath, [ENGINE]);
  let buffer = '', waiter = null;
  process_.stdout.on('data', (data) => {
    buffer += data;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop();
    lines.forEach((l) => waiter && waiter(l));
  });
  return {
    search(fen, { depth, movetime, skill = 20, multipv = 1 }) {
      return new Promise((resolve) => {
        const found = [];
        waiter = (line) => {
          const m = /score (cp|mate) (-?\d+)/.exec(line);
          if (m && !/bound/.test(line)) {
            const k = Number((/ multipv (\d+)/.exec(line) || [0, 1])[1]) - 1;
            found[k] = { [m[1]]: +m[2], move: (/ pv (\S+)/.exec(line) || [])[1] };
          }
          if (line.startsWith('bestmove')) { waiter = null; resolve({ best: line.split(' ')[1], first: found[0] || {}, second: found[1] || null }); }
        };
        process_.stdin.write(`setoption name MultiPV value ${multipv}\nsetoption name Skill Level value ${skill}\nposition fen ${fen}\ngo ${depth ? `depth ${depth}` : `movetime ${movetime}`}\n`);
      });
    },
    quit() { process_.kill(); },
  };
}

// حل واضح: إما مات ما في أسرع منه، أو ربح كبير وباقي النقلات ما بتعطي شي
function unique({ first, second }) {
  if (first.mate > 0) return !second || !(second.mate > 0 && second.mate <= first.mate);
  if (!(first.cp >= 200)) return false;
  return !second || second.mate < 0 || second.cp <= 60;
}
const material = (chess, color) => chess.board.reduce((sum, p) => {
  if (!p || p.toLowerCase() === 'k') return sum;
  return sum + VALUE[p.toLowerCase()] * ((p === p.toUpperCase()) === (color === 'w') ? 1 : -1);
}, 0);

function forks(chess, move) {
  const turn = chess.turn;
  chess.turn = turn === 'w' ? 'b' : 'w';
  const hits = chess.pseudo().filter((m) => m.from === Chess.squareIndex(move.to) && m.captured
    && VALUE[m.captured.toLowerCase()] > VALUE[move.piece.toLowerCase()]);
  chess.turn = turn;
  return new Set(hits.map((m) => m.to)).size >= 2;
}

async function solve(sf, fen, before) {
  const chess = new Chess(fen);
  const solver = chess.turn;
  const start = material(chess, solver);
  const line = [];
  let mate = 0, theme = null, quiet = false;
  for (let step = 0; step < 3; step++) {
    const found = await sf.search(chess.fen(), { depth: 16, multipv: 2 });
    if (!unique(found)) break;
    if (step === 0) mate = found.first.mate > 0 ? found.first.mate : 0;
    if (mate > 3) return null;
    const move = chess.move(found.best);
    if (!move) return null;
    if (step === 0) {
      // استرجاع القطعة اللي انأكلت هلأ مو لغز
      if (before.captured && move.captured && move.to === before.to) return null;
      quiet = !move.captured && !chess.inCheck();
      if (move.promotion) theme = 'promotion';
      else if (forks(chess, move)) theme = 'fork';
      else if (move.captured) theme = 'hanging';
    }
    line.push(move.uci);
    if (chess.result()) break;
    const reply = await sf.search(chess.fen(), { depth: 14 });
    if (!chess.move(reply.best)) break;
    line.push(reply.best);
  }
  if (line.length % 2 === 0) line.pop(); // الحل لازم يخلص بنقلة اللاعب
  if (!line.length) return null;
  const end = new Chess(fen);
  line.forEach((uci) => end.move(uci));
  const moves = (line.length + 1) / 2;
  const mated = end.result()?.type === 'mate';
  if (mate) {
    if (!mated) return null;
    return { line, theme: `mate${moves}`, rating: [600, 1100, 1600][moves - 1] + (quiet ? 200 : 0) };
  }
  if (end.result() || material(end, solver) - start < 2) return null;
  if (theme === 'hanging' && moves > 1) theme = 'win';
  theme = theme || 'win';
  const base = { hanging: 500, fork: 900, promotion: 900, win: 1100 }[theme];
  return { line, theme, rating: base + 200 * (moves - 1) + (quiet ? 200 : 0) };
}

async function worker(puzzles, seen, counts, until) {
  const sf = engine();
  while (Date.now() < until) {
    const chess = new Chess();
    const skills = [Math.floor(Math.random() * 5), Math.floor(Math.random() * 5)];
    for (let ply = 0; ply < 90 && Date.now() < until && !chess.result(); ply++) {
      const legal = chess.legal();
      const random = Math.random() < (ply < 6 ? 0.6 : 0.06);
      const uci = random ? null : (await sf.search(chess.fen(), { movetime: 15, skill: skills[ply % 2] })).best;
      const pick = legal[Math.floor(Math.random() * legal.length)];
      const fen = chess.fen();
      const move = chess.move(uci || { from: Chess.squareName(pick.from), to: Chess.squareName(pick.to), promotion: pick.promotion });
      if (!move) break;
      if (ply < 9 || chess.result()) continue;
      const key = chess.key();
      if (seen.has(key)) continue;
      const quick = await sf.search(chess.fen(), { depth: 9, multipv: 2 });
      if (!unique(quick)) continue;
      seen.add(key);
      const solved = await solve(sf, chess.fen(), move);
      if (!solved || counts[solved.theme] >= LIMITS[solved.theme]) continue;
      counts[solved.theme] = (counts[solved.theme] || 0) + 1;
      puzzles.push({ fen, moves: [move.uci, ...solved.line], theme: solved.theme, rating: solved.rating + Math.floor(Math.random() * 100) - 50 });
    }
  }
  sf.quit();
}

(async () => {
  const puzzles = [], seen = new Set(), counts = {};
  const until = Date.now() + MINUTES * 60000;
  await Promise.all(Array.from({ length: Math.min(12, os.cpus().length - 4) }, () => worker(puzzles, seen, counts, until)));
  puzzles.sort((a, b) => a.rating - b.rating);
  fs.writeFileSync(OUT, `[\n${puzzles.map((p, i) => JSON.stringify({ id: `p${i + 1}`, ...p })).join(',\n')}\n]\n`);
  console.log(puzzles.length, JSON.stringify(counts));
})();

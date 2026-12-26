// المدرب: بيصنّف النقلة (بريليانت، غلطة...) وبيشرح ليش بالعربي.
(function (root) {
  'use strict';
  const Chess = typeof module !== 'undefined' ? require('./chess.js') : root.Chess;
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const NAME = { p: 'البيدق', n: 'الحصان', b: 'الفيل', r: 'القلعة', q: 'الوزير', k: 'الملك' };
  const GRADES = {
    brilliant: { label: 'بريليانت', en: 'Brilliant', mark: '!!', color: '#12a7a0' },
    great: { label: 'نقلة عظيمة', en: 'Great move', mark: '!', color: '#3b7dd8' },
    best: { label: 'أحسن نقلة', en: 'Best move', mark: '★', color: '#3f9b4f' },
    excellent: { label: 'ممتازة', en: 'Excellent', mark: '✓', color: '#5aa83c' },
    good: { label: 'منيحة', en: 'Good', mark: '✓', color: '#7d9b6a' },
    book: { label: 'نقلة افتتاحية معروفة', en: 'Book move', mark: '≡', color: '#a07c52' },
    inaccuracy: { label: 'مش دقيقة', en: 'Inaccuracy', mark: '?!', color: '#d9a400' },
    miss: { label: 'فرصة ضاعت', en: 'Miss', mark: '✕', color: '#e0662f' },
    mistake: { label: 'غلطة', en: 'Mistake', mark: '?', color: '#e6821e' },
    blunder: { label: 'غلطة كبيرة', en: 'Blunder', mark: '??', color: '#d3362d' },
  };
  const BAD = ['inaccuracy', 'miss', 'mistake', 'blunder'];
  const sq = Chess.squareName;
  const uciOf = (m) => sq(m.from) + sq(m.to) + (m.promotion || '');
  const mine = (p, color) => p && (p === p.toUpperCase()) === (color === 'w');
  const winChance = (cp) => 1 / (1 + Math.pow(10, -cp / 400));

  // أكبر ربح مادي بيقدر يحققه صاحب الدور بسلسلة أكل على مربع معيّن
  function exchange(chess, square) {
    const captures = chess.legal().filter((m) => m.to === square && m.captured)
      .sort((a, b) => VALUE[a.piece.toLowerCase()] - VALUE[b.piece.toLowerCase()]);
    if (!captures.length) return 0;
    const m = captures[0];
    const undo = chess.apply(m);
    const gain = VALUE[m.captured.toLowerCase()] - exchange(chess, square);
    chess.restore(undo);
    return Math.max(0, gain);
  }

  function isSacrifice(fen, uci) {
    const chess = new Chess(fen);
    const m = chess.find(uci);
    if (!m || m.piece.toLowerCase() === 'p' || m.promotion) return false;
    const taken = m.captured ? VALUE[m.captured.toLowerCase()] : 0;
    chess.apply(m);
    return exchange(chess, m.to) - taken >= 2;
  }

  // قطع اللاعب color المعرّضة للأكل بربح (الدور للخصم)
  function hanging(chess, color) {
    const out = [];
    chess.board.forEach((p, i) => {
      if (!mine(p, color) || p.toLowerCase() === 'k') return;
      const gain = exchange(chess, i);
      if (gain > 0) out.push({ square: i, piece: p.toLowerCase(), gain });
    });
    return out.sort((a, b) => b.gain - a.gain);
  }

  // شو بتعمل النقلة
  function ideas(fen, uci) {
    const chess = new Chess(fen);
    const m = chess.find(uci);
    if (!m) return [];
    const us = chess.turn, them = us === 'w' ? 'b' : 'w', type = m.piece.toLowerCase();
    const flipped = new Chess(fen);
    flipped.turn = them;
    flipped.ep = -1;
    const wasHanging = hanging(flipped, us).find((x) => x.square === m.from);
    chess.apply(m);
    const out = [];
    if (chess.inCheck() && !chess.legal().length) return ['كش مات! انتهت المباراة.'];
    if (m.castle) out.push('بتبيّت: الملك صار بأمان والقلعة طلعت للعب.');
    if (m.promotion) out.push(`البيدق ترقّى وصار ${NAME[m.promotion]}.`);
    if (m.captured) out.push(`بتاكل ${NAME[m.captured.toLowerCase()]} على ${sq(m.to)}.`);
    if (chess.inCheck()) out.push('بتعطي كش، والخصم مجبور يرد.');

    const safe = exchange(chess, m.to) === 0;
    // التهديدات من القطعة اللي تحركت
    const again = new Chess(chess.fen());
    again.turn = us;
    again.ep = -1;
    const targets = again.pseudo().filter((x) => x.from === m.to && x.captured && x.captured.toLowerCase() !== 'k')
      .filter((x) => {
        const worth = VALUE[x.captured.toLowerCase()];
        return worth > VALUE[type] || chess.attacked(x.to, them) === false;
      });
    const names = [...new Map(targets.map((x) => [x.to, `${NAME[x.captured.toLowerCase()]} على ${sq(x.to)}`])).values()];
    if (safe && names.length + (chess.inCheck() ? 1 : 0) >= 2) out.push(`شوكة: بتهدد ${chess.inCheck() ? 'الملك و' : ''}${names.join(' و')}.`);
    else if (safe && names.length) out.push(`بتهدد ${names[0]}.`);
    if (wasHanging && safe) out.push(`بتنقذ ${NAME[type]} اللي كان مهدد.`);

    const opening = +fen.split(' ')[5] <= 12;
    const homeRank = us === 'w' ? 7 : 0;
    if (opening && (type === 'n' || type === 'b') && Math.floor(m.from / 8) === homeRank) out.push(`بتطوّر ${NAME[type]} لمكان أنشط.`);
    if (opening && type === 'p' && ['d4', 'd5', 'e4', 'e5'].includes(sq(m.to))) out.push('بتسيطر على وسط الرقعة.');
    return out;
  }

  // before/after من وجهة نظر الأبيض: {cp, mate, best, pv, second}
  function classify({ fen, uci, before, after, book }) {
    const side = fen.split(' ')[1] === 'w' ? 1 : -1;
    const chance = (s) => winChance(side * s.cp);
    const w0 = chance(before), w1 = chance(after);
    const drop = Math.max(0, w0 - w1);
    const isBest = uci === before.best;
    if (book && drop < 0.07) return 'book';
    const second = before.second ? chance(before.second) : null;
    if ((isBest || drop <= 0.02) && w1 >= 0.5 && (second === null || second < 0.97) && isSacrifice(fen, uci)) return 'brilliant';
    if (isBest) {
      const chess = new Chess(fen);
      const m = chess.find(uci);
      return second !== null && w0 - second >= 0.15 && !m.captured ? 'great' : 'best';
    }
    if (drop <= 0.02) return 'excellent';
    if (drop <= 0.07) return 'good';
    const missedMate = before.mate != null && before.mate * side > 0 && !(after.mate != null && after.mate * side > 0);
    if (drop <= 0.15) return missedMate ? 'miss' : 'inaccuracy';
    if (missedMate && w1 >= 0.45) return 'miss';
    return drop <= 0.3 ? 'mistake' : 'blunder';
  }

  function explain({ fen, uci, grade, before, after }) {
    const chess = new Chess(fen);
    const m = chess.find(uci);
    const side = chess.turn === 'w' ? 1 : -1;
    const lines = [];
    if (!BAD.includes(grade)) {
      if (grade === 'brilliant') lines.push(`ضحّيت بـ${NAME[m.piece.toLowerCase()]} وبتضل متفوق. هاي نقلة صعب تنشاف!`);
      if (grade === 'great') lines.push('تقريباً هاي النقلة الوحيدة اللي بتحافظ على وضعك.');
      if (grade === 'book') lines.push('هاي من نقلات الافتتاحيات المعروفة.');
      lines.push(...ideas(fen, uci));
      if (!lines.length) lines.push(grade === 'good' ? 'نقلة سليمة، وفي خيارات أقوى شوي.' : 'بتحسّن وضعك وما بتترك شي مكشوف.');
    } else {
      chess.apply(m);
      const reply = after.best && chess.find(after.best);
      const hadMate = before.mate != null && before.mate * side > 0;
      if (hadMate && !(after.mate != null && after.mate * side > 0)) lines.push(`كان عندك مات بـ${Math.abs(before.mate)} وراح.`);
      if (after.mate != null && after.mate * side < 0 && !(before.mate != null && before.mate * side < 0)) {
        lines.push(`هاي النقلة بتسمح للخصم يعمل مات بـ${Math.abs(after.mate)}.`);
      } else if (reply && reply.captured && exchange(chess, reply.to) > 0) {
        lines.push(`الخصم بيقدر ياخد ${NAME[reply.captured.toLowerCase()]} على ${sq(reply.to)} ويطلع ربحان.`);
      } else if (reply) {
        const answer = ideas(chess.fen(), uciOf(reply))[0];
        lines.push(`أقوى رد للخصم ${chess.san(reply)}${answer ? '، ' + answer : '.'}`);
      }
    }
    if (before.best && before.best !== uci && !['brilliant', 'great', 'book'].includes(grade)) {
      const start = new Chess(fen);
      const best = start.find(before.best);
      if (best) {
        const why = ideas(fen, before.best)[0];
        lines.push(`الأحسن كانت ${start.san(best)}${why ? ': ' + why : '.'}`);
      }
    }
    return lines;
  }

  // "الحصان من g1 على f3"
  function describe(fen, uci) {
    const chess = new Chess(fen);
    const m = chess.find(uci);
    if (!m) return '';
    if (m.castle) return m.castle === 'k' ? 'تبييت قصير' : 'تبييت طويل';
    const verb = m.captured ? 'بياكل على' : 'على';
    return `${NAME[m.piece.toLowerCase()]} من ${sq(m.from)} ${verb} ${sq(m.to)}`;
  }

  // دقة اللاعب 0-100 من مقدار الفرص اللي ضيّعها
  const accuracy = (drops) => drops.length
    ? Math.round(drops.reduce((sum, d) => sum + Math.max(0, Math.min(100, 103.17 * Math.exp(-4.354 * d) - 3.17)), 0) / drops.length)
    : null;

  const api = { GRADES, NAME, classify, explain, ideas, describe, isSacrifice, hanging, exchange, accuracy, winChance };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Coach = api;
})(this);

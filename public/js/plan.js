// خطة اليوم: منعرف نوع أغلاطك، ومنختار درس وألغاز ومراجعة على قدّها
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Chess = node ? require('./chess.js') : root.Chess;
  const Coach = node ? require('./explain.js') : root.Coach;
  const Mistakes = node ? require('./mistakes.js') : root.Mistakes;
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const DAY = 86400000, KEEP = 30, PUZZLES = 3;

  // label: شو عم يصير معك، tip: شو تعمل، themes: أنواع الألغاز
  const KINDS = {
    loose: { label: 'بتترك قطع بلا حماية', tip: 'قبل كل نقلة اسأل: مين بيقدر ياخد هالقطعة؟', lessons: ['values', 'plan', 'fork-pawn', 'pin', 'deflection'], themes: ['hanging', 'trapped', 'pin'] },
    danger: { label: 'بتترك ملكك معرّض للمات', tip: 'قبل كل نقلة شوف كل كش ممكن يعطيك ياه الخصم.', lessons: ['fools-mate', 'scholar', 'castling', 'back-rank', 'king-attack'], themes: ['mate1', 'mate2'] },
    mate: { label: 'بيفوتك المات', tip: 'لما يكون ملك الخصم مكشوف، جرّب كل كش بعقلك قبل أي نقلة تانية.', lessons: ['mate', 'back-rank', 'smothered', 'arabian', 'boden', 'double-check'], themes: ['mate1', 'mate2', 'mate3'] },
    capture: { label: 'بيفوتك أكل بيربّحك', tip: 'بكل دور ابدأ بالسؤال: في قطعة للخصم بلا حماية؟', lessons: ['values', 'discovered', 'skewer', 'deflection', 'pin'], themes: ['hanging', 'trapped', 'win'] },
    fork: { label: 'بتفوتك الشوكة', tip: 'دوّر على مربع بتهدد منه قطعتين سوا.', lessons: ['fork-knight', 'fork-pawn', 'queen-fork'], themes: ['fork'] },
    opening: { label: 'بتتعثّر بأول النقلات', tip: 'وسط الرقعة، بعدين الأحصنة والفيلة، بعدين التبييت.', lessons: ['principles', 'italian', 'scholar', 'london', 'caro-kann', 'legal-trap'], themes: ['hanging', 'fork', 'pin'] },
    middlegame: { label: 'بتحتار بوسط اللعبة', tip: 'إذا ما في شي بيربح، حسّن أسوأ قطعة عندك.', lessons: ['plan', 'open-file', 'outpost', 'pawns', 'king-attack'], themes: ['win', 'pin', 'skewer', 'discovered', 'deflection'] },
    endgame: { label: 'بتضيّع النهايات', tip: 'بالنهاية ملكك قطعة هجوم، طلّعه عالوسط.', lessons: ['mate-queen', 'mate-ladder', 'opposition', 'square', 'mate-rook', 'endgame-rules', 'lucena', 'philidor', 'breakthrough', 'wrong-bishop'], themes: ['promotion', 'win'] },
  };

  // كم مادة بتخسر بعد النقلة، ناقص اللي أكلته
  function cost(fen, uci) {
    const chess = new Chess(fen);
    const us = chess.turn;
    const m = chess.move(uci);
    if (!m) return 0;
    return (Coach.hanging(chess, us)[0]?.gain || 0) - (m.captured ? VALUE[m.captured.toLowerCase()] : 0);
  }
  const mates = (chess) => chess.legal().some((m) => {
    const undo = chess.apply(m);
    const mate = chess.inCheck() && !chess.legal().length;
    chess.restore(undo);
    return mate;
  });

  function kindOf({ fen, played, best, grade }) {
    const after = new Chess(fen), better = new Chess(fen);
    if (!after.move(played) || !better.move(best)) return Mistakes.phase(fen);
    if (grade === 'miss' || better.result()?.type === 'mate') return 'mate';
    if (mates(after)) return 'danger';
    const lost = cost(fen, played), kept = cost(fen, best);
    if (lost >= 2 && lost - kept >= 2) return 'loose';
    if (kept <= -2) return 'capture';
    if (Coach.ideas(fen, best).some((x) => x.startsWith('شوكة'))) return 'fork';
    return Mistakes.phase(fen);
  }

  const dayOf = (now) => { const d = new Date(now); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  // أغلاط آخر شهر مرتّبة: الأكتر تكراراً أول، وإذا تساووا فالأحدث
  function tally(habits, now) {
    const seen = new Map();
    for (const { kind, at } of habits) {
      if (!KINDS[kind] || now - at > 30 * DAY) continue;
      const x = seen.get(kind) || { kind, count: 0, at: 0 };
      seen.set(kind, { kind, count: x.count + 1, at: Math.max(x.at, at) });
    }
    return [...seen.values()].sort((a, b) => b.count - a.count || b.at - a.at);
  }
  // من درس البداية (حسب «شو مستواك؟») لآخر الدروس، وبعدها اللي قبله
  const from = (ids, start) => { const i = Math.max(0, ids.indexOf(start)); return [...ids.slice(i), ...ids.slice(0, i)]; };
  const complete = (plan) => plan.lessonDone && plan.solved.length >= PUZZLES && plan.third.done >= plan.third.need;

  // order: كل الدروس بالترتيب، done: المخلّصة، due: عدد الأغلاط اللي وقت مراجعتها إجا
  function build({ habits, order, done, due, last, now }) {
    const ranked = tally(habits, now);
    // إذا خلّصت خطة امبارح على نفس الموضوع، اليوم منغيّر
    const top = ranked.length > 1 && last?.kind === ranked[0].kind && complete(last) ? ranked[1] : ranked[0];
    const own = top ? KINDS[top.kind].lessons : [];
    const turn = Math.floor(now / DAY);
    const lesson = own.find((id) => !done.has(id)) || (top ? own[turn % own.length] : order.find((id) => !done.has(id)) || order[turn % order.length]);
    return {
      day: dayOf(now), kind: top?.kind || null, count: top?.count || 0, total: ranked.reduce((n, x) => n + x.count, 0),
      lesson, lessonDone: false, puzzles: null, solved: [],
      third: due ? { type: 'mistakes', need: Math.min(3, due), done: 0 } : { type: 'game', need: 1, done: 0 },
    };
  }

  // أقرب ألغاز لتقييمك من نفس الموضوع، من الأسهل للأصعب
  function pick(list, kind, rating, seen) {
    const themes = kind && KINDS[kind].themes;
    const fits = list.filter((p) => !themes || themes.includes(p.theme));
    const fresh = fits.filter((p) => !seen.includes(p.id));
    return (fresh.length >= PUZZLES ? fresh : fits).sort((a, b) => Math.abs(a.rating - rating) - Math.abs(b.rating - rating)).slice(0, PUZZLES)
      .sort((a, b) => a.rating - b.rating).map((p) => p.id);
  }

  function tick(plan, type, id) {
    if (type === 'lesson') return id === plan.lesson && !plan.lessonDone ? Object.assign({}, plan, { lessonDone: true }) : plan;
    if (type === 'puzzle') return plan.puzzles?.includes(id) && !plan.solved.includes(id) ? Object.assign({}, plan, { solved: [...plan.solved, id] }) : plan;
    if (type !== plan.third.type || plan.third.done >= plan.third.need) return plan;
    return Object.assign({}, plan, { third: Object.assign({}, plan.third, { done: plan.third.done + 1 }) });
  }

  // ---------- المحفوظ بالمتصفح ----------
  const mistakes = () => root.Store.pref('mistakes', []);
  // اللي لعب قبل ما تنعمل الخطة: مناخد أغلاطه المحفوظة
  const habits = () => root.Store.pref('habits', null) || mistakes().map((m) => ({ kind: kindOf(m), at: Date.now() }));
  // «notation» كان أول درس قبل ما ننقله لبعد القطع: اللي بلّش منه بيبلّش من الأول
  const order = () => { const start = root.Store.pref('start', null); const all = root.CATEGORIES.flatMap((c) => c.lessons); return from([...all.filter((l) => !l.more), ...all.filter((l) => l.more)].map((l) => l.id), start === 'notation' ? null : start); };
  const nextLesson = () => order().find((id) => !root.Store.done.has(id));
  function today() {
    const now = Date.now(), last = root.Store.pref('plan', null);
    if (last?.day === dayOf(now) && last.third) return last;
    const plan = build({ habits: habits(), order: order(), done: root.Store.done, due: Mistakes.due(mistakes(), now).length, last: last?.third ? last : null, now });
    root.Store.setPref('plan', plan);
    return plan;
  }
  function update(type, id) {
    const plan = today(), next = tick(plan, type, id);
    if (next !== plan) root.Store.setPref('plan', next);
    return next;
  }
  function puzzlesFor(list) {
    const plan = today();
    // إذا تغيّرت مجموعة الألغاز، منختار من جديد
    if (plan.puzzles?.every((id) => list.some((p) => p.id === id))) return plan;
    const saved = root.Store.pref('puzzles', {});
    const next = Object.assign({}, plan, { solved: [], puzzles: pick(list, plan.kind, saved.value || 800, saved.seen || []) });
    root.Store.setPref('plan', next);
    return next;
  }
  // لازم تنادى قبل ما تنضاف الغلطة للقائمة
  const note = (mistake) => root.Store.setPref('habits', [{ kind: kindOf(mistake), at: Date.now() }, ...habits()].slice(0, KEEP));
  const example = (kind) => mistakes().find((m) => kindOf(m) === kind);

  const api = { KINDS, PUZZLES, from, nextLesson, kindOf, tally, build, pick, tick, complete, today, update, puzzlesFor, note, example, habits };
  if (node) module.exports = api;
  else root.Plan = api;
})(this);

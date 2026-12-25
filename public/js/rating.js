// الروبوتات وتقييماتها، وحساب تقييم اللاعب (Elo) والوقت
(function (root) {
  'use strict';
  // التقييمات تقريبية: ضبط قوة المحرك مش معايرة رسمية
  const BOTS = [
    { id: '1', name: 'سمسم', elo: 400, piece: 'P', about: 'لسا عم يتعلّم، وبيترك قطعه', skill: 0, depth: 1, random: 0.5 },
    { id: '2', name: 'ليلى', elo: 700, piece: 'N', about: 'بتعرف القوانين وبتغلط كتير', skill: 0, depth: 2, random: 0.2 },
    { id: '3', name: 'أبو فادي', elo: 1100, piece: 'B', about: 'لاعب قهوة، ما بيهدي ببلاش', skill: 3, depth: 4, random: 0 },
    { id: '4', name: 'ريما', elo: 1500, piece: 'R', about: 'لاعبة نادي، بتعاقب الأغلاط', skill: 8, depth: 8, random: 0 },
    { id: '5', name: 'الأستاذ نبيل', elo: 2000, piece: 'Q', about: 'مدرّب قديم، صعب تمشي عليه', skill: 14, movetime: 800, random: 0 },
    { id: '6', name: 'ستوكفيش', elo: 2800, piece: 'K', about: 'المحرك بكامل قوته', skill: 20, movetime: 2000, random: 0 },
  ];
  const TIMES = [['none', 'بلا وقت'], ['1_0', '1 دقيقة'], ['3_2', '3 + 2'], ['5_0', '5 دقايق'], ['10_0', '10 دقايق'], ['15_10', '15 + 10']];
  const START = 800;

  // "3_2" يعني 3 دقايق وكل نقلة بتزيد ثانيتين
  function parseTime(id) {
    const m = /^(\d+)_(\d+)$/.exec(id || '');
    return m ? { base: m[1] * 60000, inc: m[2] * 1000 } : null;
  }
  function clockText(ms) {
    const left = Math.max(0, ms);
    if (left < 20000) return `0:${(left / 1000).toFixed(1).padStart(4, '0')}`;
    const s = Math.ceil(left / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  // score: ربح 1، تعادل 0.5، خسارة 0. أول عشر مباريات بتتغيّر أسرع
  function change(mine, theirs, score, games) {
    const expected = 1 / (1 + Math.pow(10, (theirs - mine) / 400));
    return Math.round((games < 10 ? 48 : 24) * (score - expected));
  }
  const mine = () => root.Store.pref('rating', { value: START, games: 0 });
  function record(theirs, result) {
    const current = mine();
    const score = { win: 1, draw: 0.5, loss: 0 }[result];
    const delta = change(current.value, theirs, score, current.games);
    root.Store.setPref('rating', { value: Math.max(100, current.value + delta), games: current.games + 1 });
    root.Profile?.log('play', mine().value, mine().value - current.value);
    return delta;
  }

  const api = { BOTS, TIMES, parseTime, clockText, change, mine, record };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Rating = api;
})(this);

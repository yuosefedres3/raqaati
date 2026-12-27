// منطق التحدّيات بدون شاشة: تحدّي اليوم، السباق، مكان البطل، والمستويات والأوسمة
(function (root) {
  'use strict';
  // ---------- تحدّي اليوم ----------
  // رقم اليوم بتوقيت الزائر، فاللغز بيتغيّر عند نص الليل عنده
  const dayNumber = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
  // saved: { day, tries, solved, streak, best, total, last } و last آخر يوم انحلّ
  function open(saved, day) {
    const s = Object.assign({ streak: 0, best: 0, total: 0, last: null }, saved);
    return s.day === day ? s : Object.assign(s, { day, tries: 0, solved: false });
  }
  const miss = (s) => (s.solved ? s : Object.assign({}, s, { tries: s.tries + 1 }));
  function solve(s) {
    if (s.solved) return s;
    const streak = s.last === s.day - 1 ? s.streak + 1 : 1;
    return Object.assign({}, s, { tries: s.tries + 1, solved: true, streak, best: Math.max(s.best, streak), total: s.total + 1, last: s.day });
  }
  const streakNow = (s, day) => (s && s.last >= day - 1 ? s.streak : 0);
  const TRY = ['أول', 'تاني', 'تالت', 'رابع', 'خامس'];
  const triesText = (n) => (TRY[n - 1] ? `من ${TRY[n - 1]} محاولة` : `بعد ${n} ${n <= 10 ? 'محاولات' : 'محاولة'}`);
  const days = (n) => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`);
  const dailyText = (s, url) => [`تحدّي اليوم على رقعتي ${'🟥'.repeat(Math.min(5, s.tries - 1))}🟩`, `حلّيته ${triesText(s.tries)}.${s.streak > 1 ? ` ${days(s.streak)} ورا بعض 🔥` : ''}`, `دورك: ${url}`].join('\n');

  // ---------- سباق الألغاز ----------
  const RACE = { time: 180000, lives: 3 };
  // كل لغز أصعب شوي من اللي قبله، ومن غير تكرار. n: ترتيب اللغز بالسباق
  function raceNext(list, used, n, random = Math.random) {
    const target = Math.min(2100, 450 + n * 45);
    const left = list.filter((p) => !used.has(p.id)).sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, 8);
    return left[Math.floor(random() * left.length)] || null;
  }
  const puzzles = (n) => (n === 0 ? 'ولا لغز' : n === 1 ? 'لغز واحد' : n === 2 ? 'لغزين' : n <= 10 ? `${n} ألغاز` : `${n} لغز`);
  // نفس الرمز بيعطي نفس الألغاز بنفس الترتيب على كل جهاز (mulberry32)
  function seeded(code) {
    let a = parseInt(code, 36) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const newSeed = () => Math.floor(Math.random() * 1e9).toString(36);
  const raceHash = (seed, score, name) => `#race-${seed}-${score}${name ? '-' + encodeURIComponent(name.slice(0, 16)) : ''}`;
  // رابط التحدّي من رفيقك: الرمز، نتيجته، واسمه. أي شي مش مزبوط منتجاهله
  function parseRace(id) {
    const m = /^([a-z0-9]{1,7})-(\d{1,3})(?:-(.+))?$/.exec(id || '');
    if (!m) return null;
    let name = '';
    try { name = decodeURIComponent(m[3] || '').trim().slice(0, 16); } catch { /* اسم مكسور */ }
    return { seed: m[1], score: +m[2], name: name || 'رفيقك' };
  }
  const raceText = (n, url) => [`سباق الألغاز على رقعتي ⏱️`, `حلّيت ${puzzles(n)}، ونفس الألغاز ناطرينك.`, `فيك تغلبني؟ ${url}`].join('\n');

  // ---------- شو مستواك؟ ----------
  const LEVEL = { start: 900, steps: [300, 220, 160, 120, 90, 70] };
  const levelStep = (value, step, right) => Math.max(400, value + (right ? 1 : -1) * LEVEL.steps[step]);
  function levelPuzzle(list, used, value, random = Math.random) {
    const near = list.filter((p) => !used.has(p.id) && p.moves.length <= 4).sort((a, b) => Math.abs(a.rating - value) - Math.abs(b.rating - value)).slice(0, 12);
    return near[Math.floor(random() * near.length)];
  }
  // from: أقل تقدير، lesson: من وين يبلّش، bot: خصم مناسب
  const LEVELS = [
    { id: 'new', from: 0, name: 'لسا بأول الطريق', about: 'أحسن بداية: كيف بتمشي كل قطعة، وكيف بيصير المات.', lesson: 'board', bot: '1' },
    { id: 'basics', from: 600, name: 'بتعرف القوانين', about: 'هلأ وقت تتعلّم كيف تبلّش المباراة صح.', lesson: 'principles', bot: '2' },
    { id: 'casual', from: 900, name: 'لاعب هاوي', about: 'بتشوف الأفكار البسيطة. التكتيك هو اللي بيطلّعك لفوق.', lesson: 'fork-knight', bot: '3' },
    { id: 'strong', from: 1300, name: 'لاعب قوي', about: 'التكتيك عندك منيح. ركّز على التخطيط بوسط اللعبة.', lesson: 'plan', bot: '4' },
    { id: 'club', from: 1650, name: 'لاعب نادي', about: 'بتحسب منيح. النهايات هي اللي بتفرق بهالمستوى.', lesson: 'opposition', bot: '5' },
  ];
  const levelOf = (value) => LEVELS.findLast((l) => value >= l.from);
  const levelText = (level, url) => [`عملت فحص المستوى على رقعتي ♟️`, `طلعت: ${level.name}.`, `شو مستواك إنت؟ ${url}`].join('\n');

  // ---------- مكان البطل ----------
  // from: أول نقلة بينطلب تحزرها، to: وين منوقف (العدّ من الصفر)
  const HEROES = [
    { id: 'samarkand', name: 'مازن فندي', side: 'b', from: 31, to: 70, piece: 'n', about: 'أولمبياد سمرقند، 2026. الطاولة الأولى لسوريا، ومازن بالأسود.' },
    { id: 'adlane', name: 'عدلان عراب', side: 'b', from: 45, to: 74, piece: 'r', about: 'الجزائر. ضحّى بقلعته، وغلب لاعب تقييمه 2633.' },
    { id: 'wafa', name: 'حامد وفا', side: 'b', from: 37, to: 68, piece: 'q', about: 'مصر. لاحق ملك خصمه من أول الرقعة لنصها.' },
    { id: 'khoder', name: 'أكرم خضر', side: 'w', from: 16, to: 47, piece: 'R', about: 'لبنان. هجوم على الملك خلص بـ24 نقلة.' },
    { id: 'kholti', name: 'ياسر حاج خلطي', side: 'b', from: 47, to: 78, piece: 'b', about: 'المغرب. أخد وزير خصمه، ووقّف بيدق على باب الترقية.' },
    { id: 'hosani', name: 'عمران الحوسني', side: 'w', from: 24, to: 49, piece: 'B', about: 'الإمارات. ملك الخصم بنص الرقعة، والكل عليه.' },
    { id: 'opera', name: 'بول مورفي', side: 'w', from: 8, to: 33, piece: 'R', about: 'باريس، 1858. تطوير سريع وتضحيات، والمات بالنقلة 17.' },
    { id: 'immortal', name: 'أدولف أندرسن', side: 'w', from: 10, to: 45, piece: 'B', about: 'لندن، 1851. ضحّى بالوزير وبالقلعتين، وربح.' },
    { id: 'century', name: 'بوبي فيشر', side: 'b', from: 21, to: 46, piece: 'q', about: 'نيويورك، 1956. عمره 13 سنة، وساب وزيره ينأكل عن قصد.' },
  ];
  const POINTS = { same: 3, brilliant: 3, great: 2, best: 2, excellent: 2, book: 2, good: 1 };
  const guesses = (hero) => Math.ceil((hero.to - hero.from) / 2);
  const percent = (points, hero) => Math.round(points / (guesses(hero) * 3) * 100);
  const heroText = (hero, p, url) => [`لعبت مكان ${hero.name} على رقعتي ♟️`, `أخدت ${p} من 100.`, `كم بتاخد إنت؟ ${url}`].join('\n');

  // ---------- المستويات والأوسمة ----------
  const RANKS = [['P', 'بيدق', 0], ['N', 'حصان', 60], ['B', 'فيل', 160], ['R', 'قلعة', 320], ['Q', 'وزير', 550], ['K', 'ملك', 850]].map(([piece, name, need]) => ({ piece, name, need }));
  const points = (x) => x.lessons * 10 + (x.puzzles + (x.answers || 0)) * 3;
  function rank(x) {
    const p = points(x), at = RANKS.findLastIndex((r) => p >= r.need), next = RANKS[at + 1] || null;
    return { at, points: p, now: RANKS[at], next, left: next ? next.need - p : 0, part: next ? (p - RANKS[at].need) / (next.need - RANKS[at].need) : 1 };
  }
  const won = (x, least) => x.games.some((g) => g.result === 'win' && g.delta != null && (least ? +g.level >= least : true));
  const unit = (x, id) => !!x.units?.includes(id);
  const MEDALS = [
    { id: 'lesson', icon: 'P', name: 'أول خطوة', how: 'خلّص أول درس', got: (x) => x.lessons >= 1 },
    { id: 'lessons', icon: 'N', name: 'طالب شاطر', how: 'خلّص 15 درس', got: (x) => x.lessons >= 15 },
    { id: 'course', icon: 'Q', name: 'ختم الدروس', how: 'خلّص كل الدروس', got: (x) => x.lessons >= x.allLessons },
    { id: 'unit-basics', icon: 'P', name: 'أساس متين', how: 'خلّص وحدة الأساسيات', got: (x) => unit(x, 'basics') },
    { id: 'unit-openings', icon: 'B', name: 'خبير البدايات', how: 'خلّص الدروس الأساسية بالافتتاحيات', got: (x) => unit(x, 'openings') },
    { id: 'unit-tactics', icon: 'N', name: 'عين الصقر', how: 'خلّص وحدة التكتيك', got: (x) => unit(x, 'tactics') },
    { id: 'unit-middlegame', icon: 'R', name: 'صاحب خطة', how: 'خلّص وحدة وسط اللعبة', got: (x) => unit(x, 'middlegame') },
    { id: 'unit-endgame', icon: 'K', name: 'سيّد النهايات', how: 'خلّص وحدة النهايات', got: (x) => unit(x, 'endgame') },
    { id: 'guard', icon: 'b', name: 'حارس البداية', how: 'احفظ 10 ردود من «شو لعب خصمك؟»', got: (x) => x.answers >= 10 },
    { id: 'steady', icon: '14', name: 'ما بيوقف', how: 'تعلّم أو العب 14 يوم ورا بعض', got: (x) => x.run >= 14 },
    { id: 'win', icon: 'R', name: 'أول ربح', how: 'اربح مباراة بدون تلميح ولا تراجع', got: (x) => won(x) },
    { id: 'club', icon: 'K', name: 'لاعب نادي', how: 'اربح على ريما أو أقوى، بدون تلميح', got: (x) => won(x, 4) },
    { id: 'brilliant', icon: '!!', name: 'بريليانت', how: 'العب نقلة بريليانت بمباراة', got: (x) => x.brilliants >= 1 },
    { id: 'puzzles', icon: 'B', name: 'صيّاد', how: 'حلّ 50 لغز', got: (x) => x.puzzles >= 50 },
    { id: 'week', icon: '7', name: 'أسبوع كامل', how: 'حلّ تحدّي اليوم 7 أيام ورا بعض', got: (x) => x.streak >= 7 },
    { id: 'race', icon: '10', name: 'سريع', how: 'حلّ 10 ألغاز بالسباق', got: (x) => x.race >= 10 },
    { id: 'hero', icon: 'k', name: 'بعقل بطل', how: 'خود 60 أو أكتر مكان البطل', got: (x) => x.hero >= 60 },
  ];

  const api = { dayNumber, open, miss, solve, streakNow, triesText, days, dailyText, RACE, raceNext, seeded, newSeed, raceHash, parseRace, puzzles, raceText, LEVEL, LEVELS, levelStep, levelPuzzle, levelOf, levelText, HEROES, POINTS, guesses, percent, heroText, RANKS, points, rank, MEDALS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Challenge = api;
})(this);

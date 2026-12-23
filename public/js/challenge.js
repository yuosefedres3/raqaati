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
  // كل لغز أصعب شوي من اللي قبله، ومن غير تكرار
  function raceNext(list, used, solved, random = Math.random) {
    const target = 450 + solved * 45;
    const left = list.filter((p) => !used.has(p.id)).sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target)).slice(0, 8);
    return left[Math.floor(random() * left.length)] || null;
  }
  const puzzles = (n) => (n === 0 ? 'ولا لغز' : n === 1 ? 'لغز واحد' : n === 2 ? 'لغزين' : n <= 10 ? `${n} ألغاز` : `${n} لغز`);
  const raceText = (n, url) => [`سباق الألغاز على رقعتي ⏱️`, `حلّيت ${puzzles(n)} بتلات دقايق.`, `فيك تغلبني؟ ${url}`].join('\n');

  // ---------- مكان البطل ----------
  // from: أول نقلة بينطلب تحزرها، to: وين منوقف (العدّ من الصفر)
  const HEROES = [
    { id: 'samarkand', name: 'مازن فندي', side: 'b', from: 31, to: 70, piece: 'n', about: 'أولمبياد سمرقند، 2026. الطاولة الأولى لسوريا، ومازن بالأسود.' },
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
  const points = (x) => x.lessons * 10 + x.puzzles * 3;
  function rank(x) {
    const p = points(x), at = RANKS.findLastIndex((r) => p >= r.need), next = RANKS[at + 1] || null;
    return { at, points: p, now: RANKS[at], next, left: next ? next.need - p : 0, part: next ? (p - RANKS[at].need) / (next.need - RANKS[at].need) : 1 };
  }
  const won = (x, least) => x.games.some((g) => g.result === 'win' && g.delta != null && (least ? +g.level >= least : true));
  const MEDALS = [
    { id: 'lesson', icon: 'P', name: 'أول خطوة', how: 'خلّص أول درس', got: (x) => x.lessons >= 1 },
    { id: 'lessons', icon: 'N', name: 'طالب شاطر', how: 'خلّص 15 درس', got: (x) => x.lessons >= 15 },
    { id: 'course', icon: 'Q', name: 'ختم الدروس', how: 'خلّص كل الدروس', got: (x) => x.lessons >= x.allLessons },
    { id: 'win', icon: 'R', name: 'أول ربح', how: 'اربح مباراة بدون تلميح ولا تراجع', got: (x) => won(x) },
    { id: 'club', icon: 'K', name: 'لاعب نادي', how: 'اربح على ريما أو أقوى، بدون تلميح', got: (x) => won(x, 4) },
    { id: 'brilliant', icon: '!!', name: 'بريليانت', how: 'العب نقلة بريليانت بمباراة', got: (x) => x.brilliants >= 1 },
    { id: 'puzzles', icon: 'B', name: 'صيّاد', how: 'حلّ 50 لغز', got: (x) => x.puzzles >= 50 },
    { id: 'week', icon: '7', name: 'أسبوع كامل', how: 'حلّ تحدّي اليوم 7 أيام ورا بعض', got: (x) => x.streak >= 7 },
    { id: 'race', icon: '10', name: 'سريع', how: 'حلّ 10 ألغاز بالسباق', got: (x) => x.race >= 10 },
    { id: 'hero', icon: 'k', name: 'بعقل بطل', how: 'خود 60 أو أكتر مكان البطل', got: (x) => x.hero >= 60 },
  ];

  const api = { dayNumber, open, miss, solve, streakNow, triesText, days, dailyText, RACE, raceNext, puzzles, raceText, HEROES, POINTS, guesses, percent, heroText, RANKS, points, rank, MEDALS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Challenge = api;
})(this);

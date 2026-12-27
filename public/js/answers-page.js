// صفحة «شو لعب خصمك؟»: بتختار الرقعة اللي بتشبه رقعتك، بتشوف الجواب والسبب، وبعدها بتتمرّن عليه
(function (root) {
  'use strict';
  const { h, fill, btn, san, icon, main } = root.UI;
  const { TREE, RULES, STAGE, lines, lineId, stages, review } = root.Answers;
  const lessons = root.CATEGORIES.flatMap((c) => c.lessons);
  const known = () => new Set(Store.pref('answers', []));
  const key = (side, path) => `${side}:${lineId(path)}`;
  const today = () => root.Challenge.dayNumber(new Date());
  // وين صرت بهاللون: المرحلة الحالية، واللي حان وقت مراجعته
  function standing(side) {
    const learned = known(), dates = Store.pref('answersDue', {}), all = stages(side);
    const has = (l) => learned.has(key(side, l));
    const open = all.findIndex((s) => !s.every(has));
    return { all, open, done: open < 0 ? STAGE : all[open].filter(has).length, size: open < 0 ? STAGE : all[open].length, fresh: open < 0 ? [] : all[open].filter((l) => !has(l)),
      due: all.flat().filter((l) => has(l) && (dates[key(side, l)]?.[1] ?? 0) <= today()) };
  }
  const play = (moves) => { const chess = new Chess(); let last = null; for (const m of moves) { const fen = chess.fen(); last = Object.assign({ fen }, chess.move(m)); } return { chess, last }; };
  const ends = (m) => (m ? [m.from, m.to] : []);
  const en = (name) => name && h('bdi', { class: 'en', dir: 'ltr', lang: 'en' }, name);

  // الرابط: answers-b-0-1 جواب، answers-b-0-1-next شو بعدها، answers-b-drill تمرين
  function page(id) {
    const [side, ...rest] = id.split('-');
    if (!TREE[side]) return pick(Store.pref('answersSide', 'b'), []);
    if (rest[0] === 'drill') return drill(side);
    const next = rest.at(-1) === 'next';
    const path = [];
    let options = TREE[side].options;
    for (const n of rest.filter((x) => x !== 'next')) { const o = options[+n]; if (!o) return pick(side, []); path.push(+n); options = o.kids; }
    if (!path.length || (next && options.length)) return pick(side, path);
    answer(side, path);
  }
  const nodes = (side, path) => { let options = TREE[side].options; return path.map((n) => { const o = options[n]; options = o.kids; return o; }); };
  const moves = (side, list) => TREE[side].start.concat(list.flatMap((o) => [o.move, o.answer]));
  const link = (side, path, more) => `#answers-${[side, ...path, more].filter((x) => x != null).join('-')}`;

  // ---------- اختار بالصورة ----------
  function pick(side, path) {
    const trail = nodes(side, path), before = moves(side, trail);
    const options = trail.length ? trail.at(-1).kids : TREE[side].options;
    const learned = known(), at = standing(side);
    const tab = (s, piece, text) => h('a', { class: 'tab', href: `#answers-${s}`, 'aria-current': s === side ? 'true' : null }, icon(piece), text);
    if (!path.length) Store.setPref('answersSide', side);
    fill(main, h('div', { class: 'answers narrow' },
      path.length ? h('p', { class: 'crumb' }, h('a', { href: link(side, path) }, 'رجوع')) : h('p', { class: 'crumb' }, h('a', { href: '#cat-openings' }, 'الافتتاحيات')),
      h('h1', {}, path.length ? 'وبعدين شو لعب؟' : 'شو لعب خصمك؟'),
      h('p', { class: 'muted' }, path.length ? 'اختار الرقعة اللي صارت قدّامك.' : side === 'b' ? 'اختار الرقعة اللي بتشبه رقعتك، وبقلك شو تجاوب وليش.' : ['إنت بلّش دايماً بـ ', san('e4'), '. هلأ اختار شو جاوبك.']),
      !path.length && h('div', { class: 'tabs side-tabs', role: 'group', 'aria-label': 'بأي لون بتلعب؟' }, tab('b', 'k', 'أنا الأسود'), tab('w', 'K', 'أنا الأبيض')),
      h('ul', { class: 'boards' }, options.map((o, i) => {
        const { chess, last } = play(before.concat(o.move));
        const host = h('span', { class: 'preview', 'aria-hidden': 'true', inert: true });
        root.createBoard(host, () => {}).set(chess, { flip: side === 'b', last: ends(last), arrows: [last.from + last.to] });
        const under = lines(side).filter((l) => trail.concat(o).every((x, k) => l[k] === x));
        const done = under.every((l) => learned.has(key(side, l)));
        return h('li', {}, h('a', { href: link(side, path.concat(i)) }, host,
          h('strong', {}, o.name || Coach.describe(last.fen, last.uci)), h('span', {}, san(o.move), done && h('b', { 'aria-label': 'حفظتها' }, ' ✓'))));
      })),
      h('details', { class: 'other' }, h('summary', {}, 'لعب شي تاني؟'), h('p', {}, 'عادي، ما بدك تحفظ كل شي. امشي بهالترتيب:'), h('ol', {}, RULES.map((r) => h('li', {}, r)))),
      !path.length && h('div', { class: 'practice' },
        h('div', {}, h('strong', {}, at.due.length ? 'وقت المراجعة' : at.open < 0 ? 'حفظت كل الردود' : `المرحلة ${at.open + 1} من ${at.all.length}`),
          at.due.length ? h('span', {}, at.due.length === 1 ? 'في رد لازم تتذكّره' : at.due.length === 2 ? 'في ردّين لازم تتذكّرهن' : `في ${at.due.length} ردود لازم تتذكّرهن`)
            : h('span', { class: 'pips', role: 'img', 'aria-label': `حفظت ${at.done} من ${at.size}` }, Array.from({ length: at.size }, (_, i) => h('i', { class: i < at.done ? 'on' : null })))),
        h('a', { class: 'btn primary', href: `#answers-${side}-drill` }, at.due.length ? 'راجع' : at.open < 0 || at.done ? 'كمّل' : 'تمرّن'))));
  }

  // ---------- الشاشة اللي فيها رقعة ----------
  function stage(leave, title) {
    const token = root.UI.view;
    const host = h('div', {}), panel = h('div', { class: 'panel lesson easy answering' }), bar = h('progress', { value: 0, max: 1, 'aria-label': 'التقدّم' });
    main.replaceChildren(h('div', { class: 'stage' },
      h('div', { class: 'lesson-top always' }, h('a', { class: 'leave', href: leave, 'aria-label': 'رجوع' }, '✕'), h('div', {}, h('h1', {}, title), bar)), host, panel));
    return { host, panel, bar, alive: () => root.UI.alive(token) };
  }
  const card = (last, title, text, mine) => h('div', { class: 'move-card' + (mine ? ' mine' : '') },
    h('div', { class: 'move-head' }, icon(last.piece), h('div', {}, h('strong', {}, title, ' ', san(last.san)), h('span', { class: 'plain' }, Coach.describe(last.fen, last.uci)))),
    text && h('p', {}, text));

  function answer(side, path) {
    const trail = nodes(side, path), o = trail.at(-1), prior = moves(side, trail.slice(0, -1));
    const lesson = lessons.find((l) => l.id === o.lesson);
    const s = stage(link(side, path.slice(0, -1), path.length > 1 ? 'next' : null), trail.findLast((x) => x.name).name);
    const board = root.createBoard(s.host, () => {});
    const flip = side === 'b';
    s.bar.max = path.length + (o.kids.length ? 1 : 0);
    s.bar.value = path.length;
    let timer;
    const show = (n) => {
      if (!s.alive()) return;
      const { chess, last } = play(prior.concat([o.move, o.answer].slice(0, n)));
      board.set(chess, { flip, last: ends(last), arrows: n === 2 ? [last.from + last.to] : [] });
      if (n) Sound.play(last.captured ? 'capture' : 'move');
      if (n < 2) timer = setTimeout(() => show(n + 1), n ? 1100 : 500);
      fill(s.panel,
        en(o.en),
        h('div', { class: 'say', 'aria-live': 'polite' }, n === 2 ? card(last, 'جاوبه', o.why, true) : n === 1 ? card(last, 'لعب') : null),
        n === 2 && !o.kids.length && h('div', { class: 'next-steps' },
          h('h2', {}, 'هيك بدايتك صارت منيحة. كمّل:'),
          h('ol', { class: 'rules' }, RULES.slice(1).map((r) => h('li', {}, r))),
          lesson && h('a', { class: 'step-row', href: `#lesson-${lesson.id}` }, `الدرس الكامل: ${lesson.title}`)),
        h('div', { class: 'row lesson-nav' }, n === 2
          ? [btn('عيدها', () => show(0)), h('a', { class: 'btn primary', href: o.kids.length ? link(side, path, 'next') : `#answers-${side}-drill` }, o.kids.length ? 'وبعدين شو لعب؟' : 'تمرّن')]
          : btn('ورجيني الجواب', () => { clearTimeout(timer); show(2); }, 'btn primary')));
    };
    show(0);
  }

  // ---------- التمرين: خصم مفاجئ، وإنت بتجاوب ع الرقعة ----------
  function drill(side) {
    const s = stage(`#answers-${side}`, 'فاجئني');
    const board = root.createBoard(s.host, onMove);
    let path, at, helped, misses = 0, passed = null, chess, last, state, previous = null;

    function start() {
      // المراجعة أول، وبعدها اللي ما حفظته من مرحلتك
      const now = standing(side);
      let pool = now.due.length ? now.due : now.fresh.length ? now.fresh : now.all.flat();
      if (pool.length > 1) pool = pool.filter((l) => lineId(l) !== previous);
      path = pool[Math.floor(Math.random() * pool.length)];
      previous = lineId(path);
      at = 0;
      helped = false;
      opponent();
    }
    function opponent() {
      ({ chess, last } = play(moves(side, path.slice(0, at))));
      state = 'wait';
      misses = 0;
      draw();
      setTimeout(() => {
        if (!s.alive()) return;
        ({ chess, last } = play(moves(side, path.slice(0, at)).concat(path[at].move)));
        state = 'ask';
        Sound.play(last.captured ? 'capture' : 'move');
        draw();
      }, 700);
    }
    function onMove(input) {
      const o = path[at], played = chess.find(input);
      if (!played || chess.san(played) !== o.answer) {
        // أول غلطة تلميح، وتاني غلطة السهم
        state = ++misses > 1 ? 'shown' : 'wrong';
        helped = true;
        Sound.play('tick');
        Sound.buzz('bad');
        draw();
        return board.shake();
      }
      at++;
      ({ chess, last } = play(moves(side, path.slice(0, at))));
      state = at < path.length ? 'right' : 'done';
      Sound.buzz('good');
      Sound.play(last.captured ? 'capture' : 'move');
      if (state === 'done') save();
      draw();
    }
    function save() {
      const id = key(side, path), dates = Store.pref('answersDue', {}), learned = known(), before = standing(side).open;
      const next = review(learned.has(id) ? dates[id] || [0, 0] : null, !helped, today());
      if (next) Store.setPref('answersDue', Object.assign({}, dates, { [id]: next }));
      const got = root.Progress.earn(() => { if (!helped) Store.setPref('answers', [...learned.add(id)]); root.Profile.touch(); root.Moments.check(); });
      const after = standing(side).open;
      passed = before >= 0 && after !== before ? before + 1 : null;
      if (passed || got.won.length) setTimeout(() => s.alive() && root.Progress.party(passed ? `خلّصت المرحلة ${passed}!` : 'مبروك!', passed && 'خمس ردود صاروا بجيبتك. رح نرجّعهن لعندك بعدين لتثبّتهن.', got, null), 900);
    }
    function draw() {
      const o = path[state === 'right' || state === 'done' ? at - 1 : Math.min(at, path.length - 1)];
      const asking = ['ask', 'wrong', 'shown'].includes(state);
      let arrows = [];
      if (state === 'shown') { const m = chess.find(o.answer); arrows = [Chess.squareName(m.from) + Chess.squareName(m.to)]; }
      board.set(chess, { flip: side === 'b', last: ends(last), arrows, interactive: asking, badge: state === 'right' || state === 'done' ? { square: last.to, mark: '✓', color: '#3f9d5a', label: 'صح' } : null });
      s.bar.max = path.length;
      s.bar.value = at;
      fill(s.panel,
        h('div', { class: 'say', 'aria-live': 'polite' },
          state === 'wait' ? h('p', { class: 'muted' }, 'خصمك عم يفكر…')
            : asking ? [card(last, 'خصمك لعب', state === 'wrong' || state === 'shown' ? null : 'شو بتجاوب؟ حرّك قطعتك.'),
              state === 'wrong' && h('p', {}, h('b', {}, 'مو هي اللي اتعلمناها. '), 'تلميح: ', o.why),
              state === 'shown' && h('p', {}, 'السهم ورجاك الجواب. العبه إنت.')]
              : [h('p', { class: 'good' }, state !== 'done' ? 'صح!' : helped ? 'خلصت. رح ترجع لعندك لتحفظها منيح.' : passed ? `خلّصت المرحلة ${passed}!` : 'ممتاز! حفظت هالرد.'), card(last, 'جوابك', o.why, true)]),
        h('div', { class: 'row lesson-nav' },
          state === 'shown' ? null : asking ? btn('ورجيني', () => { state = 'shown'; helped = true; draw(); })
            : state === 'right' ? btn('كمّل', opponent, 'btn primary')
              : state === 'done' && [helped && btn('عيدها', () => { at = 0; helped = false; opponent(); }), btn('كمان وحدة', start, 'btn primary')]));
    }
    start();
  }

  // بطاقة الدخول من «تعلّم» والافتتاحيات
  function invite() {
    const host = h('span', { class: 'preview', 'aria-hidden': 'true', inert: true });
    const { chess, last } = play(['e4']);
    root.createBoard(host, () => {}).set(chess, { flip: true, last: ends(last), arrows: [last.from + last.to] });
    return h('a', { class: 'invite', href: '#answers' }, host, h('span', {}, h('strong', {}, 'شو لعب خصمك؟'), h('span', {}, 'اختار نقلته من الصور، وبقلك كيف تجاوب.')));
  }
  root.AnswersPage = { page, invite };
})(this);

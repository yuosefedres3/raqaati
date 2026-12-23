// ألغاز تكتيكية: كل لغز فيه نقلة الخصم ثم حلّ فحصه المحرك (data/puzzles.json)
(function (root) {
  'use strict';
  const THEMES = { mate1: 'مات بنقلة', mate2: 'مات بنقلتين', mate3: 'مات بثلاث نقلات', fork: 'شوكة', hanging: 'قطعة بلا حماية', promotion: 'ترقية بيدق', win: 'ربح مادة' };
  const GOALS = { mate1: 'مات بنقلة وحدة.', mate2: 'في مات بنقلتين.', mate3: 'في مات بثلاث نقلات.' };
  const START = { value: 800, games: 0, streak: 0, day: '', today: 0, seen: [], current: null, spoiled: false };
  const dayOf = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let puzzles = null;

  async function page(tab) {
    const { h, fill, btn, main } = root.UI;
    const { Store, Chess, Rating, Sound, createBoard } = root;
    const token = root.UI.view;
    if (!puzzles) {
      fill(main, h('p', {}, 'عم حمّل الألغاز…'));
      try {
        const res = await fetch('data/puzzles.json');
        if (!res.ok) throw new Error(res.status);
        puzzles = await res.json();
      } catch {
        if (root.UI.alive(token)) fill(main, h('p', { class: 'bad' }, 'ما قدرت حمّل الألغاز. تأكد من الإنترنت وحدّث الصفحة.'));
        return;
      }
      if (!root.UI.alive(token)) return;
    }

    if (tab === 'mine') return mistakesPage();
    // ألغاز خطة اليوم: نفس الموضوع، وبدون تأثير على التقييم
    const daily = tab === 'plan';
    if (daily) root.Plan.puzzlesFor(puzzles);
    const stats = () => Object.assign({}, START, Store.pref('puzzles', {}));
    const save = (patch) => Store.setPref('puzzles', Object.assign(stats(), patch));
    const host = h('div', {}), panel = h('div', { class: 'panel' });
    main.replaceChildren(h('div', { class: 'stage game puzzle' }, h('div', { class: 'boardcol' }, host), panel));

    let puzzle, chess, at, side, state, message, delta, hint, last, counted, run = 0;
    const OK = { mark: '✓', color: '#1d7a3e', label: 'صح' };
    const board = createBoard(host, onMove);
    const alive = (r) => root.UI.alive(token) && r === run;
    const later = (ms, fn) => { const r = run; setTimeout(() => { if (alive(r)) fn(); }, ms); };

    // منختار لغز قريب من تقييمك، وبيضل هو لحد ما تحلّه أو تكشف الحل
    function choose() {
      if (daily) {
        const { puzzles: ids, solved } = root.Plan.today();
        const from = puzzle ? ids.indexOf(puzzle.id) + 1 : 0;
        const id = [...ids.slice(from), ...ids.slice(0, from)].find((x) => !solved.includes(x)) || ids[0];
        return puzzles.find((p) => p.id === id);
      }
      const s = stats();
      const held = puzzles.find((p) => p.id === s.current);
      if (held) return held;
      let left = puzzles.filter((p) => !s.seen.includes(p.id));
      if (!left.length) { save({ seen: [] }); left = puzzles; }
      const near = left.slice().sort((a, b) => Math.abs(a.rating - s.value) - Math.abs(b.rating - s.value)).slice(0, 8);
      const next = near[Math.floor(Math.random() * near.length)];
      save({ current: next.id, spoiled: false });
      return next;
    }

    function load() {
      run++;
      puzzle = choose();
      chess = new Chess(puzzle.fen);
      at = 0; state = 'wait'; delta = null; counted = false; hint = null; last = [];
      side = chess.turn === 'w' ? 'b' : 'w';
      message = '';
      render();
      later(700, () => { play(); state = 'solve'; render(); });
    }
    function play() {
      const m = chess.move(puzzle.moves[at++]);
      last = [m.from, m.to];
    }

    // أول غلطة (أو كشف الحل) بتنقص التقييم مرة وحدة بس
    function spoil(score) {
      if (daily) return;
      const s = stats();
      if (s.spoiled) return;
      const change = score === null ? 0 : Rating.change(s.value, puzzle.rating, score, s.games);
      delta = change;
      save({ spoiled: true, value: Math.max(100, s.value + change), games: s.games + (score === null ? 0 : 1) });
    }
    function finish(solved) {
      const s = stats();
      const patch = { seen: s.seen.includes(puzzle.id) ? s.seen : [...s.seen, puzzle.id] };
      if (!daily) patch.current = null;
      root.UI.track(solved ? 'puzzle_solved' : 'puzzle_shown', { item_id: String(puzzle.id) });
      if (daily && solved) root.Plan.update('puzzle', puzzle.id);
      if (solved) {
        const now = new Date(), today = dayOf(now);
        const yesterday = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
        patch.today = s.day === today ? s.today + 1 : 1;
        patch.streak = s.day === today ? s.streak : s.day === yesterday ? s.streak + 1 : 1;
        patch.day = today;
        if (!daily && !s.spoiled) {
          delta = Rating.change(s.value, puzzle.rating, 1, s.games);
          patch.value = s.value + delta;
          patch.games = s.games + 1;
        }
      }
      save(patch);
      state = solved ? 'solved' : 'shown';
    }

    function onMove(input) {
      if (state !== 'solve') return;
      const probe = new Chess(chess.fen());
      const m = probe.move(input);
      if (!m) return;
      // أي مات بيعتبر حلّ صح
      const mate = probe.result()?.type === 'mate';
      if (m.uci !== puzzle.moves[at] && !mate) {
        spoil(0);
        message = 'مش هاي. جرّب مرة تانية.';
        Sound.play('tick');
        render();
        board.shake();
        return;
      }
      chess.move(input);
      last = [m.from, m.to];
      at++;
      hint = null;
      if (mate || at >= puzzle.moves.length) {
        finish(true);
        message = 'صح! حلّيت اللغز.';
        render();
        later(500, () => Sound.play('win'));
        return;
      }
      message = 'صح، كمّل.';
      state = 'wait';
      render();
      later(600, () => { play(); state = 'solve'; render(); });
    }

    function solution() {
      spoil(0);
      state = 'wait';
      hint = null;
      message = 'هيك الحل:';
      const step = () => {
        play();
        render();
        if (at < puzzle.moves.length) later(900, step);
        else { finish(false); render(); }
      };
      step();
    }

    function render() {
      if (!root.UI.alive(token)) return;
      const s = stats();
      const done = state === 'solved' || state === 'shown';
      board.set(chess, { flip: side === 'b', last, arrows: hint ? [hint] : [], interactive: state === 'solve',
        badge: last.length && (state === 'solved' || (state === 'wait' && message.startsWith('صح'))) ? Object.assign({ square: last[1] }, OK) : null });
      const stat = (value, label) => h('div', { class: 'stat' }, h('b', {}, value), h('span', {}, label));
      const score = h('bdi', {}, s.value);
      if (delta && !counted) { counted = true; root.UI.count(score, s.value - delta, s.value); }
      const plan = daily && root.Plan.today();
      const ready = plan && plan.solved.length >= root.Plan.PUZZLES;
      const playedToday = s.day === dayOf(new Date()) ? s.today : 0;
      fill(panel,
        h('h1', {}, daily ? 'ألغاز خطتك' : 'ألغاز'),
        daily ? h('p', { class: 'muted' }, `حلّيت ${plan.solved.length} من ${root.Plan.PUZZLES}. ${plan.kind ? root.Plan.KINDS[plan.kind].tip : ''}`) : tabs(false),
        !daily && h('div', { class: 'stats three' }, stat(score, 'تقييمك بالألغاز'), stat(s.streak, 'أيام ورا بعض'), stat(playedToday, 'حلّيت اليوم')),
        h('p', { class: 'turnline' }, `إنت ${side === 'w' ? 'الأبيض' : 'الأسود'}. ${GOALS[puzzle.theme] || 'لاقي النقلة اللي بتربح.'}`),
        h('p', { class: 'status' + (state === 'solved' ? ' good' : message.startsWith('مش') ? ' bad' : ''), 'aria-live': 'polite' }, message || (state === 'solve' ? 'دورك.' : '…')),
        h('div', { class: 'row' },
          done && ready ? h('a', { class: 'btn primary big wide', href: '#plan' }, 'رجوع لخطة اليوم') : done ? btn('اللغز التالي', load, 'btn primary big wide') : [
            btn('تلميح', () => { spoil(null); hint = puzzle.moves[at].slice(0, 2).repeat(2); render(); }, 'btn', { disabled: state !== 'solve' }),
            btn('ورجيني الحل', solution, 'btn', { disabled: state !== 'solve' }),
          ]),
        delta ? h('p', {}, 'تقييمك ', h('bdi', { dir: 'ltr', class: delta > 0 ? 'good' : 'bad' }, delta > 0 ? `+${delta}` : delta)) : null,
        done ? h('p', { class: 'muted' }, `${THEMES[puzzle.theme]}، صعوبة ${puzzle.rating}`) : null);
    }
    load();
  }

  function tabs(mine) {
    const { h } = root.UI;
    const waiting = root.Mistakes.due(root.Store.pref('mistakes', []), Date.now()).length;
    const tab = (href, label, on) => h('a', { href, 'aria-current': on ? 'page' : null }, label);
    return h('nav', { class: 'kinds', 'aria-label': 'نوع الألغاز' }, tab('#puzzles', 'عامة', !mine), tab('#puzzles-mine', waiting ? `من أغلاطك (${waiting})` : 'من أغلاطك', mine));
  }

  function mistakesPage() {
    const { h, fill, btn, main } = root.UI;
    const { Store, Chess, Mistakes, Sound, createBoard } = root;
    const token = root.UI.view;
    const all = () => Store.pref('mistakes', []);
    if (!Mistakes.due(all(), Date.now()).length) {
      const later = all().length;
      fill(main, h('h1', {}, 'ألغاز'), tabs(true),
        h('p', {}, later ? `خلّصت ألغازك لليوم. في ${later} رح يرجعولك بعدين.` : 'ما في أغلاط محفوظة لسا. العب مباراة وكبوس «حلّل المباراة»، وأغلاطك بتصير ألغاز هون.'),
        h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#plan' }, 'خطة اليوم'), h('a', { class: 'btn', href: '#play' }, 'العب مباراة')));
      return;
    }
    const host = h('div', {}), panel = h('div', { class: 'panel' });
    main.replaceChildren(h('div', { class: 'stage game puzzle' }, h('div', { class: 'boardcol' }, host), panel));
    let item, chess, state, message, last, clean, hint;
    const board = createBoard(host, onMove);

    function load() {
      item = Mistakes.due(all(), Date.now())[0];
      if (!item) return page('mine');
      chess = new Chess(item.fen);
      state = 'solve'; message = ''; last = []; clean = true; hint = null;
      render();
    }
    function close(text) {
      Store.setPref('mistakes', Mistakes.answer(all(), item.id, clean, Date.now()));
      root.Plan.update('mistakes');
      state = 'done'; message = text; hint = null;
      render();
    }
    function onMove(input) {
      if (state !== 'solve') return;
      const probe = new Chess(item.fen);
      const m = probe.move(input);
      if (!m) return;
      if (m.uci !== item.best && probe.result()?.type !== 'mate') {
        clean = false;
        message = m.uci === item.played ? 'هاي نفس الغلطة اللي لعبتها. دوّر على أحسن منها.' : 'في أحسن منها. جرّب مرة تانية.';
        Sound.play('tick');
        render();
        return board.shake();
      }
      chess.move(input);
      last = [m.from, m.to];
      close(clean ? 'صح! هيك كان لازم تلعب.' : 'صح. رح يرجعلك بكرا لتثبّتها.');
      Sound.play('win');
    }
    function reveal() {
      clean = false;
      chess = new Chess(item.fen);
      const m = chess.move({ from: item.best.slice(0, 2), to: item.best.slice(2, 4), promotion: item.best[4] });
      last = m ? [m.from, m.to] : [];
      close('هاي أحسن نقلة.');
    }
    function render() {
      if (!root.UI.alive(token)) return;
      const side = item.fen.split(' ')[1];
      board.set(chess, { flip: side === 'b', last, arrows: hint ? [hint] : [], interactive: state === 'solve' });
      fill(panel,
        h('h1', {}, 'ألغاز'),
        tabs(true),
        h('p', { class: 'turnline' }, `من مباراتك: إنت ${side === 'w' ? 'الأبيض' : 'الأسود'} وهون غلطت. لاقي النقلة الأحسن.`),
        h('p', { class: 'status' + (state === 'done' ? ' good' : message ? ' bad' : ''), 'aria-live': 'polite' }, message || 'دورك.'),
        h('div', { class: 'row' }, state === 'done' ? btn('التالي', load, 'btn primary big wide') : [
          btn('تلميح', () => { clean = false; hint = item.best.slice(0, 2).repeat(2); render(); }),
          btn('ورجيني الحل', reveal),
        ]));
    }
    load();
  }

  // وضعية اليوم على الرئيسية: نفس اللغز لكل الناس طول اليوم، وما بيأثر على التقييم
  async function daily(host, title, status) {
    const { UI, Chess, Sound, createBoard } = root;
    const token = UI.view;
    let list = puzzles;
    try {
      if (!list) list = puzzles = await (await fetch('data/puzzles.json')).json();
    } catch {
      status.textContent = 'ما قدرت حمّل وضعية اليوم. حدّث الصفحة.';
      return;
    }
    if (!UI.alive(token)) return;
    const easy = list.filter((p) => p.rating <= 1200);
    const now = new Date();
    const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
    const puzzle = easy[(day * 37) % easy.length];
    const chess = new Chess(puzzle.fen);
    const side = chess.turn === 'w' ? 'b' : 'w';
    let at = 0, last = [], solving = false;
    const board = createBoard(host, onMove);
    const show = () => board.set(chess, { flip: side === 'b', last, interactive: solving });
    const say = (text, kind = '') => { status.textContent = text; status.className = 'status ' + kind; };
    const reply = () => {
      const m = chess.move(puzzle.moves[at++]);
      last = [m.from, m.to];
      solving = true;
      show();
    };
    function onMove(input) {
      const probe = new Chess(chess.fen());
      const m = probe.move(input);
      if (!m) return;
      const mate = probe.result()?.type === 'mate';
      if (m.uci !== puzzle.moves[at] && !mate) { Sound.play('tick'); board.shake(); return say('مش هاي. جرّب مرة تانية.', 'bad'); }
      chess.move(input);
      last = [m.from, m.to];
      at++;
      solving = false;
      show();
      if (mate || at >= puzzle.moves.length) {
        say('صح! حلّيت وضعية اليوم. بكرا في وحدة جديدة.', 'good');
        host.closest('.hero')?.classList.add('won');
        return Sound.play('win');
      }
      say('صح، كمّل.', 'good');
      setTimeout(() => { if (UI.alive(token)) reply(); }, 600);
    }
    const color = side === 'w' ? 'الأبيض' : 'الأسود';
    title.textContent = puzzle.theme.startsWith('mate') ? `${color} بيلعب، وبيموّت` : `${color} بيلعب، وبيربح`;
    say(`وضعية اليوم. ${GOALS[puzzle.theme] || 'لاقي النقلة.'}`);
    show();
    setTimeout(() => { if (UI.alive(token)) reply(); }, 700);
  }

  page.daily = daily;
  root.Puzzles = page;
})(this);

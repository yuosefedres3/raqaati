// ألغاز تكتيكية: كل لغز فيه نقلة الخصم ثم حلّ فحصه المحرك (data/puzzles.json)
(function (root) {
  'use strict';
  const THEMES = { mate1: 'مات بنقلة', mate2: 'مات بنقلتين', mate3: 'مات بثلاث نقلات', fork: 'شوكة', hanging: 'قطعة بلا حماية', promotion: 'ترقية بيدق', win: 'ربح مادة' };
  const GOALS = { mate1: 'مات بنقلة وحدة.', mate2: 'في مات بنقلتين.', mate3: 'في مات بثلاث نقلات.' };
  const START = { value: 800, games: 0, streak: 0, day: '', today: 0, seen: [], current: null, spoiled: false };
  const dayOf = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  let puzzles = null;

  async function page() {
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

    const stats = () => Object.assign({}, START, Store.pref('puzzles', {}));
    const save = (patch) => Store.setPref('puzzles', Object.assign(stats(), patch));
    const host = h('div', {}), panel = h('div', { class: 'panel' });
    main.replaceChildren(h('div', { class: 'stage game puzzle' }, h('div', { class: 'boardcol' }, host), panel));

    let puzzle, chess, at, side, state, message, delta, hint, last, run = 0;
    const board = createBoard(host, onMove);
    const alive = (r) => root.UI.alive(token) && r === run;
    const later = (ms, fn) => { const r = run; setTimeout(() => { if (alive(r)) fn(); }, ms); };

    // منختار لغز قريب من تقييمك، وبيضل هو لحد ما تحلّه أو تكشف الحل
    function choose() {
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
      at = 0; state = 'wait'; delta = null; hint = null; last = [];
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
      const s = stats();
      if (s.spoiled) return;
      const change = score === null ? 0 : Rating.change(s.value, puzzle.rating, score, s.games);
      delta = change;
      save({ spoiled: true, value: Math.max(100, s.value + change), games: s.games + (score === null ? 0 : 1) });
    }
    function finish(solved) {
      const s = stats();
      const patch = { current: null, seen: [...s.seen, puzzle.id] };
      if (solved) {
        const now = new Date(), today = dayOf(now);
        const yesterday = dayOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
        patch.today = s.day === today ? s.today + 1 : 1;
        patch.streak = s.day === today ? s.streak : s.day === yesterday ? s.streak + 1 : 1;
        patch.day = today;
        if (!s.spoiled) {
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
      board.set(chess, { flip: side === 'b', last, arrows: hint ? [hint] : [], interactive: state === 'solve' });
      const stat = (value, label) => h('div', { class: 'stat' }, h('b', {}, value), h('span', {}, label));
      const playedToday = s.day === dayOf(new Date()) ? s.today : 0;
      fill(panel,
        h('h1', {}, 'ألغاز'),
        h('div', { class: 'stats three' }, stat(s.value, 'تقييمك بالألغاز'), stat(s.streak, 'أيام ورا بعض'), stat(playedToday, 'حلّيت اليوم')),
        h('p', { class: 'turnline' }, `إنت ${side === 'w' ? 'الأبيض' : 'الأسود'}. ${GOALS[puzzle.theme] || 'لاقي النقلة اللي بتربح.'}`),
        h('p', { class: 'status' + (state === 'solved' ? ' good' : message.startsWith('مش') ? ' bad' : ''), 'aria-live': 'polite' }, message || (state === 'solve' ? 'دورك.' : '…')),
        h('div', { class: 'row' },
          done ? btn('اللغز التالي', load, 'btn primary big wide') : [
            btn('تلميح', () => { spoil(null); hint = puzzle.moves[at].slice(0, 2).repeat(2); render(); }, 'btn', { disabled: state !== 'solve' }),
            btn('ورجيني الحل', solution, 'btn', { disabled: state !== 'solve' }),
          ]),
        delta ? h('p', {}, 'تقييمك ', h('bdi', { dir: 'ltr', class: delta > 0 ? 'good' : 'bad' }, delta > 0 ? `+${delta}` : delta)) : null,
        done ? h('p', { class: 'muted' }, `${THEMES[puzzle.theme]}، صعوبة ${puzzle.rating}`) : null);
    }
    load();
  }

  root.Puzzles = page;
})(this);

// «شو مستواك؟»: ست وضعيات بتصعب أو بتسهل حسب جوابك، وبعدها منقول من وين تبلّش
(function (root) {
  'use strict';
  const { UI, Store, Challenge, Chess, Plan, Rating, Sound, createBoard } = root;
  const { h, fill, btn } = UI;

  async function page() {
    const token = UI.view, alive = () => UI.alive(token);
    const list = await root.Puzzles.list(token);
    if (!list || !alive()) return;
    const saved = Store.pref('placed', null);
    const host = h('div', {}), panel = h('div', { class: 'panel' });
    UI.main.replaceChildren(h('div', { class: 'stage game puzzle' }, h('div', { class: 'boardcol' }, host), panel));
    let state = 'ready', value, step, used, answers, puzzle, at, chess = new Chess(), side = 'w', last = [], badge = null, run = 0, result = null;
    const board = createBoard(host, onMove);
    const later = (ms, fn) => { const r = run; setTimeout(() => { if (alive() && r === run) fn(); }, ms); };

    function begin() {
      value = Challenge.LEVEL.start; step = 0; used = new Set(); answers = [];
      next();
    }
    function next() {
      if (step >= Challenge.LEVEL.steps.length) return finish();
      run++;
      puzzle = Challenge.levelPuzzle(list, used, value);
      used.add(puzzle.id);
      chess = new Chess(puzzle.fen);
      side = chess.turn === 'w' ? 'b' : 'w';
      at = 0; last = []; badge = null; state = 'wait';
      render();
      later(600, reply);
    }
    function reply() {
      const m = chess.move(puzzle.moves[at++]);
      last = [m.from, m.to]; state = 'solve';
      render();
    }
    function answer(right) {
      value = Challenge.levelStep(value, step, right);
      answers.push(right);
      step++;
      state = 'wait';
      render();
      later(900, next);
    }
    function onMove(input) {
      if (state !== 'solve') return;
      const wanted = puzzle.moves[at], m = chess.move(input);
      if (!m) return;
      last = [m.from, m.to]; at++;
      const mate = chess.result()?.type === 'mate', right = m.uci === wanted || mate;
      badge = { square: m.to, mark: right ? '✓' : '✕', color: right ? '#1d7a3e' : '#d3362d', label: right ? 'صح' : 'غلط' };
      if (!right) { Sound.play('tick'); return answer(false); }
      if (mate || at >= puzzle.moves.length) return answer(true);
      state = 'wait';
      render();
      later(450, () => { badge = null; reply(); });
    }
    const save = (r, v) => {
      result = r;
      Store.setPref('placed', { id: r.id, value: v });
      Store.setPref('start', r.lesson);
      if (!Store.games.length) Store.setPref('level', r.bot);
      const puzzles = Store.pref('puzzles', {});
      if (v && !puzzles.games) Store.setPref('puzzles', Object.assign({}, puzzles, { value: v }));
      // خطة اليوم اللي لسا ما بلّشت فيها بتنعمل من جديد على مستواك
      const plan = Store.pref('plan', null);
      if (plan && !plan.lessonDone && !plan.solved?.length && !plan.third?.done) Store.setPref('plan', null);
      UI.track('level_test', { level: r.id });
      state = 'over';
      render();
      // على الشاشات الضيّقة النتيجة بتطلع تحت الرقعة
      panel.scrollIntoView({ block: 'nearest' });
    };
    function finish() {
      run++;
      Sound.play('win');
      save(Challenge.levelOf(value), value);
    }

    function render() {
      if (!alive()) return;
      board.set(chess, { flip: side === 'b', last, interactive: state === 'solve', badge });
      const total = Challenge.LEVEL.steps.length, live = state === 'solve' || state === 'wait';
      const lesson = result && root.CATEGORIES.flatMap((c) => c.lessons).find((l) => l.id === result.lesson);
      const bot = result && Rating.BOTS.find((b) => b.id === result.bot);
      fill(panel, h('h1', {}, 'شو مستواك؟'),
        state === 'ready' && [
          h('p', {}, 'ست وضعيات، كل وحدة بمحاولة. إذا حلّيتها بتصعب، وإذا لأ بتسهل. وبالآخر منقلك من وين تبلّش.'),
          saved && h('p', { class: 'muted' }, `آخر مرة طلعت: ${Challenge.LEVELS.find((l) => l.id === saved.id)?.name || ''}.`),
          btn('يلا نبلّش', begin, 'btn primary big wide'),
          btn('ما بعرف كيف بتمشي الأحجار', () => save(Challenge.LEVELS[0], null), 'btn wide')],
        live && [
          h('div', { class: 'level-dots', role: 'img', 'aria-label': `وضعية ${Math.min(step + 1, total)} من ${total}` }, Array.from({ length: total }, (_, i) => h('i', { class: i < answers.length ? (answers[i] ? 'right' : 'wrong') : i === step ? 'now' : '' }))),
          h('p', { class: 'turnline' }, `إنت ${side === 'w' ? 'الأبيض' : 'الأسود'}. ${puzzle.theme.startsWith('mate') ? 'في مات، لاقيه.' : 'لاقي النقلة اللي بتربح.'}`),
          btn('ما بعرف', () => { if (state === 'solve') answer(false); }, 'btn', { disabled: state !== 'solve' })],
        state === 'over' && [
          h('p', { class: 'level-name', role: 'status' }, result.name),
          h('p', {}, result.about),
          answers?.length > 0 && h('p', { class: 'muted' }, `حلّيت ${answers.filter(Boolean).length} من ${total}. هاد تقدير سريع، وبيتعدّل لحاله وإنت عم تحل ألغاز.`),
          h('a', { class: 'btn primary big wide', href: `#lesson-${lesson.id}` }, `ابدأ من درس: ${lesson.title}`),
          h('a', { class: 'btn wide', href: '#play', onclick: () => Store.setPref('level', bot.id) }, `أو العب ضد ${bot.name} (${bot.elo})`),
          answers?.length > 0 && root.Moments.shareRow(Challenge.levelText(result, root.Moments.link('#level')), 'level')]);
    }
    render();
  }
  root.Level = page;
})(this);

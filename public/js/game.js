// صفحة اللعب والتحليل مع المدرب
(function (root) {
  'use strict';
  const { h, fill, btn, san } = UI;
  const LEVELS = [
    { id: '1', name: 'مبتدئ جداً', skill: 0, depth: 1, random: 0.5 },
    { id: '2', name: 'مبتدئ', skill: 0, depth: 2, random: 0.2 },
    { id: '3', name: 'هاوي', skill: 3, depth: 4, random: 0 },
    { id: '4', name: 'متوسط', skill: 8, depth: 8, random: 0 },
    { id: '5', name: 'قوي', skill: 14, movetime: 800, random: 0 },
    { id: '6', name: 'أقصى قوة', skill: 20, movetime: 2000, random: 0 },
  ];
  const cache = new Map(); // تحليل الوضعيات
  let bookKeys = null;

  const positionKey = (fen) => fen.split(' ').slice(0, 2).join(' ');
  function book() {
    if (bookKeys) return bookKeys;
    bookKeys = new Set();
    for (const lesson of CATEGORIES.find((c) => c.id === 'openings').lessons) {
      const chess = new Chess(lesson.fen);
      for (const [move] of lesson.steps) if (move && chess.move(move)) bookKeys.add(positionKey(chess.fen()));
    }
    return bookKeys;
  }

  // تقييم الوضعية من وجهة نظر الأبيض
  async function analyse(fen) {
    if (cache.has(fen)) return cache.get(fen);
    const chess = new Chess(fen);
    const end = chess.result();
    let out;
    if (end) out = { cp: end.type === 'mate' ? (end.winner === 'w' ? 10000 : -10000) : 0, mate: null, best: null, second: null };
    else {
      const r = await UI.engine.search(fen, { depth: 13, multipv: 2 });
      const sign = chess.turn === 'w' ? 1 : -1;
      const white = (s) => (s.mate != null ? { mate: s.mate * sign, cp: Math.sign(s.mate * sign) * 10000 } : { mate: null, cp: s.cp * sign });
      out = Object.assign(white(r), { best: r.best, second: r.second && white(r.second) });
    }
    cache.set(fen, out);
    return out;
  }

  const scoreText = (s) => (s.mate != null ? `M${Math.abs(s.mate)}` : Math.abs(s.cp) === 10000 ? '#' : (s.cp / 100).toFixed(1));

  const PATHS = { first: 'M5 5h2v14H5zM19 5v14L8 12z', prev: 'M17 5v14L6 12z', next: 'M7 5v14l11-7z', last: 'M17 5h2v14h-2zM5 5l11 7-11 7z' };
  function arrowIcon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', PATHS[name]);
    svg.append(path);
    return svg;
  }

  function evalBar() {
    const fillEl = h('div', { class: 'evalfill' });
    const text = h('span', {}, '0.0');
    const el = h('div', { class: 'evalwrap', title: 'تقييم المحرك: كل ما طلع الأبيض كل ما وضع الأبيض أحسن' }, h('div', { class: 'eval' }, fillEl), text);
    return {
      el,
      set(score, flip) {
        fillEl.style.setProperty('--level', score ? `${Math.round(Coach.winChance(score.cp) * 100)}%` : '50%');
        el.classList.toggle('flip', !!flip);
        text.textContent = score ? scoreText(score) : '0.0';
      },
    };
  }

  function gradeCard(move, review) {
    const g = Coach.GRADES[review.grade];
    return h('div', { class: 'coach', style: `--grade:${g.color}` },
      h('p', { class: 'grade' }, h('b', {}, g.mark), ' ', san(move.san), ` ${g.label}`),
      h('p', { class: 'muted' }, Coach.describe(move.fen, move.uci)),
      review.lines.map((line) => h('p', {}, line)));
  }

  /*
    options: { mode: 'play' | 'analysis', title, fen, moves: [san], color, level }
  */
  function game(options) {
    const token = UI.view;
    const analysis = options.mode === 'analysis';
    const startFen = options.fen || Chess.START;
    const custom = !!options.fen;
    let level = options.level || Store.pref('level', '2');
    let color = options.color || Store.pref('color', 'w');
    let coach = Store.pref('coach', true);
    let moves = [], cursor = 0, over = null, thinking = false, grading = false, hint = null, flip = color === 'b', run = 0, reviewing = null, error = null, saved = false;

    const host = h('div', {});
    const panel = h('div', { class: 'panel' });
    const bar = evalBar();
    UI.main.replaceChildren(h('div', { class: 'stage with-eval' }, bar.el, host, panel));
    const board = createBoard(host, onUserMove);
    const alive = (r) => UI.alive(token) && r === run;
    const fenAt = (n) => (n === 0 ? startFen : moves[n - 1].after);
    const positionAt = (n) => {
      const chess = new Chess(startFen);
      for (const m of moves.slice(0, n)) chess.move(m.uci);
      return chess;
    };

    const failed = () => { if (!UI.alive(token)) return; thinking = grading = false; reviewing = null; error = 'المحرك ما اشتغل على هالمتصفح. حدّث الصفحة وجرّب مرة تانية.'; render(); };

    function push(input) {
      const chess = positionAt(cursor);
      const fen = chess.fen();
      const m = chess.move(input);
      if (!m) return null;
      moves.length = cursor;
      moves.push({ fen, after: chess.fen(), san: m.san, uci: m.uci, from: m.from, to: m.to, by: fen.split(' ')[1], review: null });
      cursor = moves.length;
      hint = null;
      if (!analysis) {
        const result = chess.result();
        if (result) finish(result);
      }
      return moves[cursor - 1];
    }

    async function grade(m) {
      if (m.review) return m.review;
      const before = await analyse(m.fen);
      const after = await analyse(m.after);
      const g = Coach.classify({ fen: m.fen, uci: m.uci, before, after, book: !custom && book().has(positionKey(m.after)) });
      const side = m.by === 'w' ? 1 : -1;
      m.review = {
        grade: g,
        lines: Coach.explain({ fen: m.fen, uci: m.uci, grade: g, before, after }),
        drop: Math.max(0, Coach.winChance(side * before.cp) - Coach.winChance(side * after.cp)),
        best: before.best,
      };
      return m.review;
    }

    async function onUserMove(input) {
      const m = push(input);
      if (!m) return;
      const r = ++run;
      error = null;
      try {
        if (coach || analysis) {
          grading = true; render();
          await grade(m);
          if (!alive(r)) return;
          grading = false;
        }
        render();
        if (!analysis) await reply(r);
      } catch { failed(); }
    }

    function finish(result) {
      over = result.type === 'draw' ? { key: 'draw', text: `تعادل: ${result.reason}` }
        : result.winner === color ? { key: 'win', text: 'كش مات. ربحت!' } : { key: 'loss', text: result.resigned ? 'استسلمت.' : 'كش مات. خسرت.' };
      if (!custom && !saved && moves.length) {
        saved = true;
        Store.saveGame({ level, color, result: over.key, moves: moves.map((x) => x.san).join(' ') });
      }
    }

    async function reply(r) {
      if (over || positionAt(moves.length).turn === color) return render();
      const cfg = LEVELS.find((l) => l.id === level);
      thinking = true; render();
      const fen = fenAt(moves.length);
      const [result] = await Promise.all([UI.engine.search(fen, cfg), new Promise((done) => setTimeout(done, 450))]);
      if (!alive(r)) return;
      let choice = result.best;
      if (Math.random() < cfg.random) {
        const all = new Chess(fen).legal();
        const m = all[Math.floor(Math.random() * all.length)];
        choice = Chess.squareName(m.from) + Chess.squareName(m.to) + (m.promotion || '');
      }
      thinking = false;
      cursor = moves.length;
      const m = push(choice);
      render();
      // تقييم مسبق لوضعيتك حتى يطلع تقييم نقلتك الجاية أسرع
      if (coach && m && !over) { await analyse(m.after); if (alive(r)) render(); }
    }

    function start() {
      const r = ++run;
      moves = []; cursor = 0; over = null; thinking = grading = false; hint = null; reviewing = null; error = null; saved = false;
      for (const s of options.moves || []) if (!push(s)) break;
      render();
      if (!analysis) reply(r).catch(failed);
    }

    function undo() {
      const r = ++run;
      thinking = grading = false; over = null; hint = null; reviewing = null;
      do { moves.pop(); } while (moves.length && positionAt(moves.length).turn !== color);
      cursor = moves.length;
      render();
      if (!analysis) reply(r).catch(failed);
    }

    async function showHint() {
      const fen = fenAt(cursor), r = run;
      thinking = true; render();
      try {
        const result = await analyse(fen);
        if (!alive(r)) return;
        hint = result.best;
        thinking = false; render();
      } catch { failed(); }
    }

    async function review() {
      const r = ++run;
      reviewing = 0; thinking = grading = false; render();
      try {
        for (let k = 0; k < moves.length; k++) {
          await grade(moves[k]);
          if (!alive(r)) return;
          reviewing = (k + 1) / moves.length;
          const progress = panel.querySelector('progress');
          if (progress) progress.value = reviewing;
        }
        reviewing = null;
        cursor = Math.min(cursor, moves.length);
        render();
      } catch { failed(); }
    }

    const go = (n) => { cursor = Math.max(0, Math.min(moves.length, n)); hint = null; render(); };
    const onKey = (e) => {
      if (!UI.alive(token)) return document.removeEventListener('keydown', onKey);
      if (e.target.closest('input, select, textarea')) return;
      // بالعربي السهم اليمين بيرجع لورا، بس سجل النقلات من اليسار لليمين متل الرقعة
      if (e.key === 'ArrowLeft') go(cursor - 1);
      if (e.key === 'ArrowRight') go(cursor + 1);
    };
    document.addEventListener('keydown', onKey);

    function summary() {
      if (!moves.length || moves.some((m) => !m.review)) return null;
      const by = (c) => moves.filter((m) => m.by === c);
      const acc = (c) => Coach.accuracy(by(c).map((m) => m.review.drop)) ?? '-';
      const rows = Object.entries(Coach.GRADES).map(([key, g]) => {
        const w = by('w').filter((m) => m.review.grade === key).length, b = by('b').filter((m) => m.review.grade === key).length;
        return w + b ? h('tr', { style: `--grade:${g.color}` }, h('td', {}, w), h('th', { scope: 'row' }, h('b', {}, g.mark), ` ${g.label}`), h('td', {}, b)) : null;
      });
      const points = [0.5].concat(moves.map((m) => { const s = cache.get(m.after); return s ? Coach.winChance(s.cp) : 0.5; }));
      const graph = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      graph.setAttribute('viewBox', `0 0 ${points.length - 1} 1`);
      graph.setAttribute('preserveAspectRatio', 'none');
      graph.setAttribute('class', 'graph');
      const area = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
      area.setAttribute('points', `0,1 ${points.map((p, i) => `${i},${1 - p}`).join(' ')} ${points.length - 1},1`);
      graph.append(area);
      graph.addEventListener('click', (e) => {
        const box = graph.getBoundingClientRect();
        go(Math.round(((e.clientX - box.left) / box.width) * moves.length));
      });
      return h('div', { class: 'summary' }, graph,
        h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'أبيض'), h('th', {}, 'الدقة'), h('th', {}, 'أسود'))),
          h('tbody', {}, h('tr', { class: 'acc' }, h('td', {}, acc('w')), h('th', { scope: 'row' }, 'من 100'), h('td', {}, acc('b'))), rows)));
    }

    function render() {
      if (!UI.alive(token)) return;
      const position = positionAt(cursor);
      const current = moves[cursor - 1];
      const rv = current?.review;
      const atEnd = cursor === moves.length;
      const arrows = hint ? [hint] : [];
      const myTurn = !thinking && !grading && reviewing === null && (analysis ? !position.result() : !over && atEnd && position.turn === color);
      board.set(position, {
        flip,
        last: current ? [current.from, current.to] : [],
        arrows: arrows.map((a) => a.slice(0, 4)),
        interactive: myTurn,
        badge: rv ? Object.assign({ square: current.to }, Coach.GRADES[rv.grade]) : null,
      });
      const known = cache.get(fenAt(cursor));
      if (known || cursor === 0) bar.set(known, flip);

      // آخر تقييم لنقلتك، حتى بعد ما يرد الكمبيوتر
      let shown = current, shownReview = rv;
      let replyNote = null;
      if (!analysis && coach && atEnd && current && current.by !== color) {
        replyNote = h('p', { class: 'reply' }, 'رد الكمبيوتر: ', san(current.san), '. ', Coach.ideas(current.fen, current.uci).join(' ') || Coach.describe(current.fen, current.uci) + '.');
        shown = moves[cursor - 2];
        shownReview = shown?.review;
      }

      const select = (label, value, list, onchange) => h('label', {}, label, h('select', { onchange }, list.map(([v, t]) => h('option', { value: v, selected: v === value }, t))));
      const status = error ? error : over ? over.text : reviewing !== null ? 'عم حلّل المباراة…' : grading ? 'المدرب عم يقيّم نقلتك…' : thinking ? 'المحرك عم يفكر…'
        : analysis ? (position.result() ? 'انتهت الوضعية.' : `دور ${position.turn === 'w' ? 'الأبيض' : 'الأسود'}. حرّك اللي بدك ياه.`)
          : !atEnd ? 'عم تتفرج على نقلة سابقة.' : position.turn === color ? 'دورك.' : '';

      fill(panel,
        h('h1', {}, options.title || (analysis ? 'لوحة التحليل' : 'العب ضد الكمبيوتر')),
        !analysis && h('div', { class: 'row' },
          select('المستوى', level, LEVELS.map((l) => [l.id, l.name]), (e) => { level = e.target.value; Store.setPref('level', level); }),
          !custom && select('لونك', color, [['w', 'أبيض'], ['b', 'أسود']], (e) => { color = e.target.value; Store.setPref('color', color); flip = color === 'b'; options.moves = []; start(); })),
        !analysis && h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: coach, onchange: (e) => { coach = e.target.checked; Store.setPref('coach', coach); render(); } }), ' المدرب: قيّم كل نقلة واشرحها'),
        h('p', { class: 'status' + (over?.key === 'loss' || error ? ' bad' : over ? ' good' : ''), 'aria-live': 'polite' }, status),
        reviewing !== null && h('progress', { value: reviewing, max: 1, 'aria-label': 'تقدّم التحليل' }),
        replyNote,
        shownReview && (analysis || coach || !atEnd) && gradeCard(shown, shownReview),
        h('div', { class: 'row' },
          h('div', { class: 'stepper', dir: 'ltr' },
            btn(arrowIcon('first'), () => go(0), 'btn', { 'aria-label': 'أول المباراة', disabled: cursor === 0 }),
            btn(arrowIcon('prev'), () => go(cursor - 1), 'btn', { 'aria-label': 'النقلة السابقة', disabled: cursor === 0 }),
            btn(arrowIcon('next'), () => go(cursor + 1), 'btn', { 'aria-label': 'النقلة التالية', disabled: atEnd }),
            btn(arrowIcon('last'), () => go(moves.length), 'btn', { 'aria-label': 'آخر نقلة', disabled: atEnd })),
          btn('اقلب', () => { flip = !flip; render(); }),
          btn('تلميح', showHint, 'btn', { disabled: !myTurn })),
        h('div', { class: 'row' },
          analysis ? btn('من الأول', () => { options.moves = []; start(); }) : btn('مباراة جديدة', () => { options.moves = []; start(); }, over ? 'btn primary' : 'btn'),
          !analysis && btn('تراجع', undo, 'btn', { disabled: !moves.some((m) => m.by === color) || reviewing !== null }),
          !analysis && !over && moves.length > 1 && btn('استسلم', () => { run++; thinking = grading = false; finish({ type: 'mate', winner: color === 'w' ? 'b' : 'w', resigned: true }); render(); }),
          (analysis || over) && moves.length > 0 && reviewing === null && moves.some((m) => !m.review) && btn('حلّل المباراة', review, 'btn primary')),
        summary(),
        h('p', { class: 'moves', dir: 'ltr' }, moves.map((m, k) => {
          const g = m.review && Coach.GRADES[m.review.grade];
          return [
            k % 2 === 0 ? h('span', { class: 'num' }, `${k / 2 + 1}.`) : null,
            h('button', { type: 'button', class: 'chip' + (cursor === k + 1 ? ' on' : ''), style: g ? `--grade:${g.color}` : null, onclick: () => go(k + 1) },
              m.san, g ? h('b', {}, g.mark) : null),
          ];
        })),
      );
    }

    root.claude?.hot?.snapshot(() => (UI.alive(token) ? { page: location.hash, moves: moves.map((m) => m.san), color, level } : {}));
    start();
  }

  root.Game = { game, analyse, evalBar, LEVELS };
})(this);

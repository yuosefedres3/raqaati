// رتّب الرقعة: حط الأحجار متل ما بدك، والمحرك بيلعب أفضل لعب للطرفين
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Chess = node ? require('./chess.js') : root.Chess;
  const BARE = '4k3/8/8/8/8/8/8/4K3 w - - 0 1';
  const NAMES = { w: 'الأبيض', b: 'الأسود' };

  // التبييت مسموح بس إذا الملك والقلعة ببيوتهم
  function rights(board) {
    let out = '';
    if (board[60] === 'K') out += (board[63] === 'R' ? 'K' : '') + (board[56] === 'R' ? 'Q' : '');
    if (board[4] === 'k') out += (board[7] === 'r' ? 'k' : '') + (board[0] === 'r' ? 'q' : '');
    return out;
  }

  // بترجع الوضعية، أو ليش ما بتزبط. المحرك ممكن يعلق على وضعية مستحيلة، فما منبعتها
  function check(board, turn, castle = true) {
    const chess = new Chess(BARE);
    Object.assign(chess, { board: board.slice(), turn, castling: castle ? rights(board) : '', ep: -1 });
    const fen = chess.fen();
    const count = (p) => board.filter((x) => x === p).length;
    let error = null;
    if (count('K') !== 1 || count('k') !== 1) error = 'لازم يكون في ملك أبيض واحد وملك أسود واحد.';
    else if (board.some((p, i) => p && p.toLowerCase() === 'p' && (i < 8 || i > 55))) error = 'البيدق ما بيوقف على أول صف ولا على آخر صف.';
    for (const side of ['w', 'b']) {
      if (error) break;
      const n = (t) => count(side === 'w' ? t.toUpperCase() : t);
      const extra = Math.max(0, n('q') - 1) + Math.max(0, n('r') - 2) + Math.max(0, n('b') - 2) + Math.max(0, n('n') - 2);
      if (n('p') > 8) error = `${NAMES[side]} معه أكتر من 8 بيادق.`;
      else if (extra > 8 - n('p')) error = `أحجار ${NAMES[side]} أكتر من المسموح. كل قطعة زيادة بدها بيدق مترقّي.`;
    }
    const waiting = turn === 'w' ? 'b' : 'w';
    if (!error && chess.inCheck(waiting)) error = `ملك ${NAMES[waiting]} بكش والدور مش إله. غيّر الدور أو حرّك قطعة.`;
    return { fen, error };
  }

  if (node) { module.exports = { check, rights, BARE }; return; }

  const { h, fill, btn, san } = UI;
  const KINDS = { q: 'وزير', r: 'قلعة', b: 'فيل', n: 'حصان', p: 'بيدق' };
  const isKing = (p) => !!p && p.toLowerCase() === 'k';
  // المحرك بيقيّم من جهة صاحب الدور، ونحنا منعرض من جهة الأبيض
  const toWhite = (r, turn) => {
    const sign = turn === 'w' ? 1 : -1;
    return r.mate != null ? { mate: r.mate * sign, cp: Math.sign(r.mate * sign) * 10000 } : { mate: null, cp: r.cp * sign };
  };
  function words(score) {
    const side = NAMES[score.cp > 0 ? 'w' : 'b'], n = Math.abs(score.mate);
    if (score.mate != null) return `${side} بيموّت ${n === 1 ? 'بنقلة وحدة' : n === 2 ? 'بنقلتين' : n < 11 ? `بـ ${n} نقلات` : `بـ ${n} نقلة`}`;
    return Math.abs(score.cp) < 50 ? 'الوضعية متعادلة تقريباً' : `${side} أحسن بـ ${(Math.abs(score.cp) / 100).toFixed(1)}`;
  }
  function ending(result) {
    return result.type === 'mate' ? `كش مات. ${NAMES[result.winner]} ربح.` : `تعادل: ${result.reason}.`;
  }

  const saved = () => {
    const s = Store.pref('setup', null);
    try { if (new Chess(s.fen).board.length === 64) return s; } catch { /* أول مرة */ }
    return { fen: BARE, castle: true };
  };

  function page() {
    const token = UI.view;
    const start = saved(), first = new Chess(start.fen);
    let squares = first.board.slice(), turn = first.turn, castle = start.castle !== false, flip = turn === 'b';
    let brush = null, picked = null; // قطعة مختارة من الصف، أو قطعة عالرقعة ناطرة مربعها الجديد
    let line = [], scores = [], cursor = 0, run = 0, busy = false, failed = false, end = null, timer = 0;

    const bar = Game.evalBar();
    const host = h('div', {}), wrap = h('div', { class: 'boardwrap' }, host);
    const top = h('div', { class: 'tray' }), bottom = h('div', { class: 'tray' });
    const col = h('div', { class: 'boardcol' }, top, wrap, bottom);
    const panel = h('div', { class: 'panel' });
    const board = root.createBoard(host, () => {});
    UI.main.replaceChildren(h('div', { class: 'stage game with-eval setup' }, bar.el, col, panel));

    const at = (square) => Chess.squareIndex(square);
    const alive = (id) => id === run && UI.alive(token);

    function changed() {
      run++;
      clearTimeout(timer);
      line = []; scores = []; cursor = 0; busy = false; failed = false; end = null; picked = null;
      const { fen, error } = check(squares, turn, castle);
      Store.setPref('setup', { fen, castle });
      render();
      // العداد بيلحق كل تغيير
      if (!error && !new Chess(fen).result()) timer = setTimeout(() => evaluate(fen), 300);
    }
    async function evaluate(fen) {
      const id = run;
      try {
        const r = await UI.engine.search(fen, { movetime: 400 });
        if (!alive(id)) return;
        scores[0] = toWhite(r, turn);
      } catch { if (!alive(id)) return; failed = true; }
      render();
    }
    // المحرك بيلعب عن الطرفين، نقلة ورا نقلة، والسطر بيطول قدامك
    async function calculate(more) {
      const { fen, error } = check(squares, turn, castle);
      if (error) return;
      clearTimeout(timer);
      const id = ++run;
      if (!more) { line = []; cursor = 0; end = null; }
      busy = true; failed = false; picked = null;
      render();
      const chess = new Chess(fen);
      for (const m of line) chess.move(m.uci);
      try {
        for (let k = 0; k < 20 && !(end = chess.result()); k++) {
          const before = chess.fen(), by = chess.turn;
          const r = await UI.engine.search(before, { movetime: line.length ? 500 : 1500 });
          if (!alive(id)) return;
          scores[line.length] = toWhite(r, by);
          const m = r.best && chess.move(r.best);
          if (!m) break;
          line.push({ san: m.san, uci: m.uci, from: m.from, to: m.to, fen: before, after: chess.fen() });
          render();
        }
      } catch { if (!alive(id)) return; failed = true; }
      busy = false;
      render();
    }
    const go = (n) => { cursor = Math.max(0, Math.min(line.length, n)); picked = null; render(); };

    // ---------- ترتيب الأحجار ----------
    function put(square, piece) {
      const i = at(square);
      if (isKing(squares[i])) return;
      squares[i] = squares[i] === piece ? null : piece;
      Sound.play('move');
      changed();
    }
    function shift(from, to) {
      const a = at(from), b = at(to);
      if (a === b || isKing(squares[b])) return render();
      squares[b] = squares[a];
      squares[a] = null;
      Sound.play('move');
      changed();
    }
    function remove(square) {
      if (isKing(squares[at(square)]) || !squares[at(square)]) return render();
      squares[at(square)] = null;
      Sound.play('capture');
      changed();
    }
    function tapSquare(square) {
      const piece = squares[at(square)];
      if (brush === 'x') return remove(square);
      if (picked) { const from = picked; picked = null; return shift(from, square); }
      if (isKing(piece) || (piece && !brush)) { picked = square; return render(); }
      if (brush) put(square, brush);
    }
    const tapTray = (piece) => { brush = brush === piece ? null : piece; picked = null; render(); };

    let drag = null;
    const drop = () => { drag?.ghost?.remove(); drag?.source?.classList.remove('lifted'); drag = null; };
    col.addEventListener('pointerdown', (e) => {
      if (cursor || e.button > 0 || drag) return;
      const sq = e.target.closest('.sq'), slot = e.target.closest('[data-piece]');
      if (!sq && !slot) return;
      const piece = sq ? squares[at(sq.dataset.square)] : slot.dataset.piece;
      drag = { id: e.pointerId, square: sq?.dataset.square, slot: slot?.dataset.piece, piece: piece === 'x' ? null : piece, from: sq || slot, x: e.clientX, y: e.clientY };
      col.setPointerCapture(e.pointerId);
    });
    col.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || !drag.piece) return;
      if (!drag.ghost) {
        if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
        const size = host.clientWidth / 8;
        drag.ghost = h('div', { class: 'ghost', style: `width:${size}px;height:${size}px` }, root.pieceIcon(drag.piece));
        document.body.append(drag.ghost);
        if (drag.square) { drag.source = drag.from; drag.source.classList.add('lifted'); }
      }
      drag.ghost.style.translate = `${e.clientX}px ${e.clientY}px`;
    });
    col.addEventListener('pointercancel', drop);
    col.addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const { ghost, square, slot, piece } = drag;
      drop();
      if (!ghost) return square ? tapSquare(square) : tapTray(slot);
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
      const to = target && host.contains(target) ? target.dataset.square : null;
      if (square) return to ? shift(square, to) : remove(square);
      if (to && squares[at(to)] !== piece) put(to, piece);
    });
    // لوحة المفاتيح وقارئ الشاشة
    col.addEventListener('click', (e) => {
      if (e.detail !== 0 || cursor) return;
      const sq = e.target.closest('.sq'), slot = e.target.closest('[data-piece]');
      if (sq) tapSquare(sq.dataset.square);
      else if (slot) tapTray(slot.dataset.piece);
    });

    // ---------- الرسم ----------
    function tray(el, side) {
      const slot = (piece, label, content) => btn(content, null, 'slot', { 'data-piece': piece, 'aria-label': label, title: label, 'aria-pressed': String(brush === piece), disabled: cursor > 0 });
      fill(el, Object.entries(KINDS).map(([t, name]) => {
        const piece = side === 'w' ? t.toUpperCase() : t;
        return slot(piece, `${name} ${side === 'w' ? 'أبيض' : 'أسود'}`, root.pieceIcon(piece));
      }), el === bottom && slot('x', 'امسح قطعة', 'امسح'));
    }
    function sheet() {
      if (!line.length) return null;
      const offset = turn === 'b' ? 1 : 0, rows = [];
      const cell = (k) => (line[k] ? btn(line[k].san, () => go(k + 1), 'ply' + (cursor === k + 1 ? ' on' : '')) : h('span', {}, k < 0 ? '…' : ''));
      for (let k = -offset; k < line.length; k += 2) rows.push(h('li', {}, h('span', { class: 'num' }, `${(k + offset) / 2 + 1}.`), cell(k), cell(k + 1)));
      return h('ol', { class: 'sheet', dir: 'ltr' }, rows);
    }
    function render() {
      if (!UI.alive(token)) return;
      const { fen, error } = check(squares, turn, castle);
      const shown = new Chess(cursor ? line[cursor - 1].after : fen);
      const last = line[cursor - 1], next = line[cursor];
      board.set(shown, { flip, last: last ? [last.from, last.to] : [], arrows: next ? [next.uci.slice(0, 4)] : [] });
      const cells = [...host.querySelectorAll('.sq')];
      cells.forEach((c) => c.classList.toggle('selected', c.dataset.square === picked));
      if (!cursor) (cells.find((c) => c === document.activeElement) || cells[flip ? 11 : 52]).tabIndex = 0;
      const score = error ? null : scores[cursor] || (cursor ? scores[cursor - 1] : null);
      bar.set(score, flip);
      tray(top, flip ? 'w' : 'b');
      tray(bottom, flip ? 'b' : 'w');
      host.classList.toggle('arrange', !cursor);

      const result = error ? null : shown.result();
      const best = next && { move: next, text: Coach.ideas(next.fen, next.uci).join(' ') || Coach.describe(next.fen, next.uci) + '.' };
      const status = error || (failed ? 'المحرك ما اشتغل. جرّب مرة تانية.' : result ? ending(result)
        : busy && !line.length ? 'Stockfish عم يحسب…'
          : cursor ? 'لتعدّل الأحجار، ارجع لأول اللعبة.'
            : brush === 'x' ? 'اكبس على القطعة اللي بدك تمسحها.' : brush ? 'اكبس على المربعات لتحط القطعة.' : picked ? 'اكبس على المربع الجديد.' : line.length ? null : 'اختار قطعة وحطها عالرقعة، أو اسحبها. لتشيل قطعة، اسحبها لبرّا.');
      const canPlay = !error && !new Chess(fen).result();
      const keep = panel.querySelector('.sheet')?.scrollTop || 0;
      const choose = (c) => { if (turn !== c) { turn = c; changed(); } };
      fill(panel,
        h('div', { class: 'panel-head' }, h('h1', {}, 'رتّب الرقعة')),
        h('div', { class: 'feed' },
          h('div', { class: 'field' }, h('span', {}, 'دور مين؟'), h('div', { class: 'seg two', role: 'group', 'aria-label': 'دور مين' },
            ['w', 'b'].map((c) => btn(NAMES[c], () => choose(c), '', { 'aria-pressed': String(turn === c) })))),
          btn(busy ? 'عم يحسب…' : `احسب أفضل لعب ${turn === 'w' ? 'للأبيض' : 'للأسود'}`, () => calculate(false), 'btn primary wide', { disabled: !canPlay || busy }),
          h('p', { class: 'status' + (error || failed ? ' bad' : ''), 'aria-live': 'polite' }, status),
          best && h('div', { class: 'best' }, h('p', { class: 'best-move' }, h('small', {}, `أفضل نقلة ${shown.turn === 'w' ? 'للأبيض' : 'للأسود'}`), san(best.move.san)),
            score && h('strong', {}, words(score)), h('p', {}, best.text)),
          !best && score && !result && h('p', { class: 'muted' }, words(score) + '.'),
          sheet(),
          line.length > 0 && !busy && !end && btn('كمّل اللعبة', () => calculate(true), 'btn wide'),
          canPlay && h('a', { class: 'btn wide', href: '#analysis-setup' }, 'حرّك إنت، والعداد بيقلك إذا غلطت'),
          rights(squares) && h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: castle, onchange: (e) => { castle = e.target.checked; changed(); } }), h('span', {}, 'التبييت لسا مسموح'))),
        h('div', { class: 'dock' },
          h('div', { class: 'stepper', dir: 'ltr' }, Game.stepper(cursor, line.length, go)),
          h('div', { class: 'tools' },
            Game.tool('undo', 'أول اللعبة', () => { squares = new Chess().board.slice(); turn = 'w'; castle = true; changed(); }),
            Game.tool('plus', 'فضّي الرقعة', () => { squares = new Chess(BARE).board.slice(); changed(); }),
            Game.tool('flip', 'اقلب', () => { flip = !flip; render(); }))));
      const list = panel.querySelector('.sheet'), on = list?.querySelector('.ply.on');
      if (list) list.scrollTop = keep;
      if (on) list.scrollTop += on.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2;
    }
    changed();
  }

  // نفس الوضعية بلوحة التحليل: كل نقلة بتتقيّم
  function play() {
    const { fen, castle } = saved(), chess = new Chess(fen);
    const now = check(chess.board, chess.turn, castle !== false);
    if (now.error) { location.replace('#setup'); return; }
    Game.game({ mode: 'analysis', fen: now.fen, color: chess.turn, title: 'حرّك وشوف التقييم', setup: true });
  }
  root.Setup = { page, play };
})(this);

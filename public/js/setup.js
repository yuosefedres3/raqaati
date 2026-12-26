// رتّب الرقعة: أكتر من رقعة، بترتّب أحجارها أو بتلعب عليها، والمحرك بيقيّم كل شي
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

  // وضعيات جاهزة للتجربة
  const READY = [
    ['وزير ضد ملك', '4k3/8/8/8/8/8/8/3QK3 w'], ['قلعة ضد ملك', '4k3/8/8/8/8/8/8/4K2R w'],
    ['فيلين ضد ملك', '4k3/8/8/8/8/8/8/2B1KB2 w'], ['ملك وبيدق', '4k3/8/8/8/8/8/4P3/4K3 w'],
    ['جسر لوسينا', '1K1k4/1P6/8/8/8/8/r7/2R5 w'], ['دفاع فيليدور', '4k3/7R/1r6/3KP3/8/8/8/8 w'],
  ];

  // سطر FEN من برّا: منقبله بس إذا الوضعية بتزبط
  function parse(text) {
    const [placement = '', turn = 'w', castling = '-'] = String(text).trim().split(/\s+/);
    const rows = placement.split('/');
    const wide = (row) => [...row].reduce((n, c) => n + (/[1-8]/.test(c) ? +c : /[kqrbnp]/i.test(c) ? 1 : 99), 0);
    if (rows.length !== 8 || rows.some((r) => wide(r) !== 8) || !/^[wb]$/.test(turn)) return { error: 'هالسطر مش FEN صحيح. انسخه كامل وجرّب مرة تانية.' };
    const castle = castling !== '-';
    return Object.assign(check(new Chess(placement + ' ' + turn).board, turn, castle), { castle });
  }

  if (node) { module.exports = { check, rights, parse, READY, BARE }; return; }

  const { h, fill, btn, san } = UI;
  const KINDS = { q: 'وزير', r: 'قلعة', b: 'فيل', n: 'حصان', p: 'بيدق' };
  const MAX = 12;
  const isKing = (p) => !!p && p.toLowerCase() === 'k';
  const toWhite = (r, turn) => {
    const sign = turn === 'w' ? 1 : -1;
    return r.mate != null ? { mate: r.mate * sign, cp: Math.sign(r.mate * sign) * 10000 } : { mate: null, cp: r.cp * sign };
  };
  function words(score) {
    const side = NAMES[score.cp > 0 ? 'w' : 'b'], n = Math.abs(score.mate);
    if (score.mate != null) return `${side} بيموّت ${n === 1 ? 'بنقلة وحدة' : n === 2 ? 'بنقلتين' : n < 11 ? `بـ ${n} نقلات` : `بـ ${n} نقلة`}`;
    return Math.abs(score.cp) < 50 ? 'الوضعية متعادلة تقريباً' : `${side} أحسن بـ ${(Math.abs(score.cp) / 100).toFixed(1)}`;
  }
  const ending = (r) => (r.type === 'mate' ? `كش مات. ${NAMES[r.winner]} ربح.` : `تعادل: ${r.reason}.`);
  const tell = (fen, uci) => Coach.ideas(fen, uci).join(' ') || Coach.describe(fen, uci) + '.';

  // ---------- الرقع المحفوظة ----------
  const make = (name, from) => Object.assign({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, fen: Chess.START, castle: true, moves: [], cursor: 0, flip: false, view: Chess.START }, from);
  function load() {
    const ok = (b) => { try { const p = new Chess(b.fen).board; return p.length === 64 && p.includes('K') && p.includes('k') && new Chess(b.view).board.length === 64 && Array.isArray(b.moves); } catch { return false; } };
    const saved = Store.pref('boards', null);
    const list = (Array.isArray(saved?.list) ? saved.list : []).filter(ok).slice(0, MAX);
    if (!list.length) {
      // الوضعية الوحيدة من النسخة القديمة
      const old = Store.pref('setup', null), first = old && make('رقعة 1', { fen: old.fen, view: old.fen, castle: old.castle !== false });
      list.push(first && ok(first) && old.fen !== BARE ? first : make('رقعة 1'));
    }
    return { list, active: list.some((b) => b.id === saved?.active) ? saved.active : list[0].id };
  }

  const SVG = 'http://www.w3.org/2000/svg';
  function thumb(fen, flip) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 320 320');
    svg.setAttribute('aria-hidden', 'true');
    new Chess(fen).board.forEach((p, i) => {
      if (!p) return;
      const v = flip ? 63 - i : i, use = document.createElementNS(SVG, 'use');
      use.setAttribute('href', '#' + (p === p.toUpperCase() ? 'w' : 'b') + p.toLowerCase());
      for (const [k, n] of [['x', (v % 8) * 40], ['y', Math.floor(v / 8) * 40], ['width', 40], ['height', 40]]) use.setAttribute(k, n);
      svg.append(use);
    });
    return svg;
  }

  function page() {
    const token = UI.view;
    const { list, active } = load();
    let cur = list.find((b) => b.id === active);
    let mode = Store.pref('setup-mode', 'arrange'), tips = Store.pref('setup-tips', true);
    let brush = null, picked = null; // قطعة مختارة من الصف، أو قطعة عالرقعة ناطرة مربعها الجديد
    let shown, steps = [], run = 0, busy = false, follow = false, failed = false, timer = 0, sure = false, note = null, fresh = false;
    const pasts = new Map(), scores = new Map(), reviews = new Map();
    const past = () => { if (!pasts.has(cur.id)) pasts.set(cur.id, { back: [], next: [] }); return pasts.get(cur.id); };

    const bar = Game.evalBar();
    const host = h('div', {}), wrap = h('div', { class: 'boardwrap' }, host);
    const top = h('div', {}), bottom = h('div', {});
    const col = h('div', { class: 'boardcol' }, top, wrap, bottom);
    const name = h('input', { class: 'board-name', type: 'text', maxlength: 24, 'aria-label': 'اسم الرقعة', oninput: () => { cur.name = name.value.trim() || 'رقعة'; save(); drawStrip(); }, onkeydown: (e) => { if (e.key === 'Enter') name.blur(); } });
    const actions = h('div', { class: 'board-actions' }), strip = h('div', { class: 'strip', role: 'group', 'aria-label': 'رقعك' });
    const fenText = h('input', { type: 'text', dir: 'ltr', 'aria-label': 'سطر FEN', spellcheck: 'false', autocomplete: 'off' });
    const fenNote = h('p', { class: 'muted', 'aria-live': 'polite' });
    const more = h('details', { class: 'fen' }, h('summary', {}, 'انقل وضعية من موقع تاني'),
      h('p', { class: 'muted' }, 'كل مواقع الشطرنج بتعطيك سطر اسمه FEN بيوصف الرقعة. الصقه هون، أو انسخ سطر رقعتك.'), fenText,
      h('div', { class: 'row' }, btn('حطّها عالرقعة', pasteFen, 'btn'), btn('انسخ رقعتي', copyFen, 'btn')), fenNote);
    const modes = h('div', {}), feed = h('div', { class: 'feed' }), dock = h('div', { class: 'dock' });
    const panel = h('div', { class: 'panel' }, h('div', { class: 'panel-head' }, h('h1', { class: 'sr' }, 'رتّب الرقعة'), name, actions), strip, modes, feed, dock);
    const board = root.createBoard(host, (m) => userMove(m));
    UI.main.replaceChildren(h('div', { class: 'stage game with-eval setup' }, bar.el, col, panel));

    const at = (square) => Chess.squareIndex(square);
    const alive = (id) => id === run && UI.alive(token);
    const save = () => { cur.view = shown.fen(); Store.setPref('boards', { active: cur.id, list }); };
    const problem = () => check(shown.board, shown.turn, cur.castle).error;

    // النقلات المحفوظة أسماء بس. هون بترجع نقلات كاملة، والوضعية عند المؤشر
    function replay() {
      const chess = new Chess(cur.fen);
      steps = []; shown = null;
      if (!cur.cursor) shown = new Chess(cur.fen);
      for (const saved of cur.moves) {
        const fen = chess.fen(), by = chess.turn;
        let m = null;
        try { m = chess.move(saved.u); } catch { /* نقلة مخربة */ }
        if (!m) break;
        steps.push({ fen, by, after: chess.fen(), san: m.san, uci: m.uci, from: m.from, to: m.to, auto: !!saved.a });
        if (steps.length === cur.cursor) shown = Object.assign(new Chess(chess.fen()), { keys: chess.keys.slice() });
      }
      cur.moves.length = steps.length;
      if (!shown) { cur.cursor = steps.length; shown = chess; }
    }

    // كل تغيير بينحفظ، و«تراجع» بيرجّعه
    const snap = () => ({ fen: cur.fen, castle: cur.castle, moves: cur.moves.slice(), cursor: cur.cursor });
    function commit(next) {
      const p = past();
      p.back.push(snap());
      if (p.back.length > 200) p.back.shift();
      p.next = [];
      Object.assign(cur, next);
      settle();
    }
    function travel(from, to) {
      if (!from.length) return;
      to.push(snap());
      Object.assign(cur, from.pop());
      Sound.play('move');
      settle();
    }
    const undo = () => travel(past().back, past().next);
    const redo = () => travel(past().next, past().back);
    function settle() {
      run++;
      busy = follow = failed = sure = false; picked = note = null;
      replay(); save(); render(); evaluate();
    }
    function go(n) {
      follow = false; picked = null;
      cur.cursor = Math.max(0, Math.min(steps.length, n));
      replay(); save(); render();
      if (!busy) { run++; evaluate(); }
    }

    // ---------- المحرك ----------
    function evaluate() {
      clearTimeout(timer);
      if (problem()) return;
      const id = run, step = steps[cur.cursor - 1], fen = shown.fen(), key = step && step.fen + step.uci;
      const brandNew = fresh;
      fresh = false;
      if (scores.get(fen)?.best !== undefined && (!step || step.auto || reviews.has(key))) return;
      timer = setTimeout(async () => {
        try {
          const after = await Game.analyse(fen);
          if (!alive(id)) return;
          scores.set(fen, after);
          render();
          if (!step || step.auto || reviews.has(key)) return;
          const before = await Game.analyse(step.fen);
          const grade = Coach.classify({ fen: step.fen, uci: step.uci, before, after, book: false });
          reviews.set(key, { grade, lines: Coach.explain({ fen: step.fen, uci: step.uci, grade, before, after }) });
          if (!alive(id)) return;
          if (brandNew && grade === 'brilliant') root.Moments.celebrate(host, step.to, cur.flip);
        } catch { if (!alive(id)) return; failed = true; }
        render();
      }, 200);
    }
    // المحرك بيلعب عن الطرفين من هالوضعية، نقلة ورا نقلة قدامك
    async function autoplay() {
      if (problem() || shown.result()) return;
      commit({ moves: cur.moves.slice(0, cur.cursor) });
      clearTimeout(timer);
      const id = ++run, chess = new Chess(shown.fen());
      chess.keys = shown.keys.slice();
      busy = follow = true;
      render();
      try {
        for (let k = 0; k < 20 && !chess.result(); k++) {
          const before = chess.fen(), by = chess.turn;
          const r = await UI.engine.search(before, { movetime: k ? 700 : 1200 });
          if (!alive(id)) return;
          if (!scores.has(before)) scores.set(before, Object.assign(toWhite(r, by), { best: r.best }));
          const m = r.best && chess.move(r.best);
          if (!m) break;
          cur.moves.push({ u: m.uci, a: 1 });
          if (follow) cur.cursor = cur.moves.length;
          replay(); save(); render();
        }
      } catch { if (!alive(id)) return; failed = true; }
      busy = follow = false;
      render(); evaluate();
    }
    const stop = () => { run++; busy = follow = false; render(); evaluate(); };

    function userMove(input) {
      const m = new Chess(shown.fen()).move(input);
      if (!m) return;
      fresh = true;
      // نفس النقلة الجاية: منمشي لقدام بلا ما نمسح شي
      if (steps[cur.cursor]?.uci === m.uci) return go(cur.cursor + 1);
      commit({ moves: cur.moves.slice(0, cur.cursor).concat({ u: m.uci }), cursor: cur.cursor + 1 });
    }

    // ---------- ترتيب الأحجار ----------
    // التعديل بيبلّش من الوضعية اللي قدامك، ولو كانت بنص اللعبة
    function edit(change, { turn = shown.turn, castle = cur.cursor ? !!shown.castling : cur.castle } = {}) {
      const squares = shown.board.slice(), had = steps.length > 0;
      change?.(squares);
      commit({ fen: check(squares, turn, castle).fen, castle, moves: [], cursor: 0 });
      if (had) { note = 'بلّشت وضعية جديدة من هون. «تراجع» بيرجّع النقلات.'; render(); }
    }
    function put(square, piece) {
      const i = at(square), now = shown.board[i];
      if (isKing(now)) return;
      Sound.play('move');
      edit((s) => { s[i] = now === piece ? null : piece; });
    }
    function shift(from, to) {
      const a = at(from), b = at(to);
      if (a === b || isKing(shown.board[b])) return render();
      Sound.play('move');
      edit((s) => { s[b] = s[a]; s[a] = null; });
    }
    function remove(square) {
      const i = at(square);
      if (isKing(shown.board[i]) || !shown.board[i]) return render();
      Sound.play('capture');
      edit((s) => { s[i] = null; });
    }
    function place(fen, castle = true) {
      const p = new Chess(fen);
      commit({ fen: check(p.board, p.turn, castle).fen, castle, moves: [], cursor: 0 });
    }
    function pasteFen() {
      const p = parse(fenText.value);
      fenNote.textContent = p.error || 'انحطّت عالرقعة.';
      fenNote.className = p.error ? 'bad' : 'good';
      if (!p.error) commit({ fen: p.fen, castle: p.castle, moves: [], cursor: 0 });
    }
    async function copyFen() {
      fenText.value = shown.fen();
      fenNote.className = 'good';
      try { await navigator.clipboard.writeText(fenText.value); fenNote.textContent = 'انتسخ السطر.'; }
      catch { fenText.select(); fenNote.textContent = 'السطر جاهز، انسخه من الخانة.'; }
    }
    function tapSquare(square) {
      const piece = shown.board[at(square)];
      if (brush === 'x') return remove(square);
      if (picked) { const from = picked; picked = null; return shift(from, square); }
      if (isKing(piece) || (piece && !brush)) { picked = square; return render(); }
      if (brush) put(square, brush);
    }
    const tapTray = (piece) => { brush = brush === piece ? null : piece; picked = null; render(); };
    const arranging = () => mode === 'arrange' && !busy;

    let drag = null;
    const drop = () => { drag?.ghost?.remove(); drag?.source?.classList.remove('lifted'); drag = null; };
    col.addEventListener('pointerdown', (e) => {
      if (!arranging() || e.button > 0 || drag) return;
      const sq = e.target.closest('.sq'), slot = e.target.closest('[data-piece]');
      if (!sq && !slot) return;
      const piece = sq ? shown.board[at(sq.dataset.square)] : slot.dataset.piece;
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
      if (to && shown.board[at(to)] !== piece) put(to, piece);
    });
    // لوحة المفاتيح وقارئ الشاشة
    col.addEventListener('click', (e) => {
      if (e.detail !== 0 || !arranging()) return;
      const sq = e.target.closest('.sq'), slot = e.target.closest('[data-piece]');
      if (sq) tapSquare(sq.dataset.square);
      else if (slot) tapTray(slot.dataset.piece);
    });
    function onKey(e) {
      if (!UI.alive(token)) return document.removeEventListener('keydown', onKey);
      if (e.target.closest?.('input, select, textarea, dialog')) return;
      const key = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
      const act = ctrl && (key === 'y' || (key === 'z' && e.shiftKey)) ? redo : ctrl && key === 'z' ? undo
        : ctrl || e.altKey ? null : key === 'arrowleft' ? () => go(cur.cursor - 1) : key === 'arrowright' ? () => go(cur.cursor + 1) : null;
      if (act) { e.preventDefault(); act(); }
    }
    document.addEventListener('keydown', onKey);

    // ---------- الرقع ----------
    function open(b) {
      cur = b; brush = null; name.value = b.name;
      settle();
      strip.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    function add(from) {
      if (list.length >= MAX) return;
      let n = list.length + 1;
      while (list.some((b) => b.name === `رقعة ${n}`)) n++;
      const b = make(`رقعة ${n}`, from);
      list.push(b);
      open(b);
    }
    function discard() {
      if (!sure) {
        sure = true; render();
        setTimeout(() => { if (sure && UI.alive(token)) { sure = false; render(); } }, 3000);
        return;
      }
      const i = list.indexOf(cur);
      list.splice(i, 1);
      if (!list.length) list.push(make('رقعة 1'));
      open(list[Math.min(i, list.length - 1)]);
    }
    function drawStrip() {
      fill(strip, list.map((b) => btn([h('span', { class: 'thumb' }, thumb(b.view, b.flip)), h('span', {}, b.name)], () => { if (b !== cur) open(b); }, 'mini', { 'aria-pressed': String(b === cur) })),
        list.length < MAX && btn([h('span', { class: 'thumb new', 'aria-hidden': 'true' }, '+'), h('span', {}, 'رقعة جديدة')], () => add(), 'mini'));
    }

    // ---------- الرسم ----------
    function tray(el, side) {
      el.className = 'tray';
      const slot = (piece, label, content) => btn(content, null, 'slot', { 'data-piece': piece, 'aria-label': label, title: label, 'aria-pressed': String(brush === piece), disabled: busy });
      fill(el, Object.entries(KINDS).map(([t, kind]) => {
        const piece = side === 'w' ? t.toUpperCase() : t;
        return slot(piece, `${kind} ${side === 'w' ? 'أبيض' : 'أسود'}`, root.pieceIcon(piece));
      }), el === bottom && slot('x', 'امسح قطعة', 'امسح'));
    }
    function sideRow(el, side, over) {
      const turn = !over && shown.turn === side;
      el.className = 'player' + (turn ? ' turn' : '');
      fill(el, h('span', { class: 'avatar ' + side, 'aria-hidden': 'true' }, root.pieceIcon(side === 'w' ? 'K' : 'k')), h('span', { class: 'who' }, h('strong', {}, NAMES[side]), turn && h('small', {}, 'دوره')));
    }
    function sheet() {
      if (!steps.length) return null;
      const offset = steps[0].by === 'b' ? 1 : 0, rows = [];
      const cell = (k) => {
        const m = steps[k];
        if (!m) return h('span', {}, k < 0 ? '…' : '');
        const r = reviews.get(m.fen + m.uci), g = r && !m.auto && Coach.GRADES[r.grade];
        return btn([m.san, g && h('b', {}, g.mark)].filter(Boolean), () => go(k + 1), 'ply' + (cur.cursor === k + 1 ? ' on' : ''), { style: g ? '--grade:' + g.color : null });
      };
      for (let k = -offset; k < steps.length; k += 2) rows.push(h('li', {}, h('span', { class: 'num' }, `${(k + offset) / 2 + 1}.`), cell(k), cell(k + 1)));
      return h('ol', { class: 'sheet', dir: 'ltr' }, rows);
    }
    const setMode = (m) => { if (mode === m) return; mode = m; brush = picked = note = null; Store.setPref('setup-mode', m); render(); };

    function render() {
      if (!UI.alive(token)) return;
      const error = problem(), over = error ? null : shown.result(), playing = mode === 'play';
      const step = steps[cur.cursor - 1], fen = shown.fen();
      const score = error ? null : scores.get(fen);
      const review = step && !step.auto ? reviews.get(step.fen + step.uci) : null;
      const best = !error && !over && score?.best && shown.find(score.best);
      const bestUci = best && score.best;
      board.set(shown, {
        flip: cur.flip, last: step ? [step.from, step.to] : [], interactive: playing && !error && !over && !busy,
        arrows: playing && tips && bestUci && !busy ? [bestUci.slice(0, 4)] : [],
        badge: playing && review ? Object.assign({ square: step.to }, Coach.GRADES[review.grade]) : null,
      });
      host.classList.toggle('arrange', !playing);
      if (!playing) {
        const cells = [...host.querySelectorAll('.sq')];
        cells.forEach((c) => c.classList.toggle('selected', c.dataset.square === picked));
        (cells.find((c) => c === document.activeElement) || cells[cur.flip ? 11 : 52]).tabIndex = 0;
      }
      bar.set(score || (step && scores.get(step.fen)), cur.flip);
      const up = cur.flip ? 'w' : 'b', down = cur.flip ? 'b' : 'w';
      if (playing) { sideRow(top, up, over); sideRow(bottom, down, over); } else { tray(top, up); tray(bottom, down); }

      drawStrip();
      fill(actions, list.length < MAX && btn('نسخة', () => add({ fen: cur.fen, castle: cur.castle, moves: cur.moves.slice(), cursor: cur.cursor, flip: cur.flip }), 'btn', { title: 'رقعة تانية بنفس الوضعية' }),
        btn(sure ? 'أكيد؟' : 'احذف', discard, 'btn' + (sure ? ' danger' : '')));
      fill(modes, h('div', { class: 'seg two modes', role: 'group', 'aria-label': 'شو بدك تعمل' },
        [['arrange', 'رتّب الأحجار'], ['play', 'العب عليها']].map(([id, label]) => btn(label, () => setMode(id), '', { 'aria-pressed': String(mode === id) }))));

      const status = error || (failed ? 'المحرك ما اشتغل. جرّب مرة تانية.' : over ? ending(over) : busy ? 'Stockfish عم يلعب عن الطرفين…' : note ? note
        : playing ? (steps.length ? null : 'حرّك أي قطعة، والمدرب بيقلك إذا النقلة منيحة.')
          : brush === 'x' ? 'اكبس على القطعة اللي بدك تمسحها.' : brush ? 'اكبس على المربعات لتحط القطعة.' : picked ? 'اكبس على المربع الجديد.' : 'اختار قطعة وحطها عالرقعة، أو اسحبها. لتشيل قطعة، اسحبها لبرّا.');
      const keep = feed.scrollTop, keepSheet = feed.querySelector('.sheet')?.scrollTop || 0;
      const g = review && Coach.GRADES[review.grade];
      const ready = !error && !over;
      fill(feed,
        status && h('p', { class: 'status' + (error || failed ? ' bad' : ''), 'aria-live': 'polite' }, status),
        !playing && h('div', { class: 'field' }, h('span', {}, 'دور مين؟'), h('div', { class: 'seg two', role: 'group', 'aria-label': 'دور مين' },
          ['w', 'b'].map((c) => btn(NAMES[c], () => { if (shown.turn !== c) edit(null, { turn: c }); }, '', { 'aria-pressed': String(shown.turn === c), disabled: busy })))),
        playing && step && (g ? h('div', { class: 'coach', style: '--grade:' + g.color }, h('p', { class: 'grade' }, h('b', {}, g.mark), ' ', san(step.san), ` ${g.label} (${g.en})`), h('p', { class: 'muted' }, Coach.describe(step.fen, step.uci)), review.lines.map((l) => h('p', {}, l)))
          : h('p', { class: 'reply' }, step.auto ? 'المحرك لعب ' : 'لعبت ', san(step.san), '. ', tell(step.fen, step.uci))),
        playing && sheet(),
        ready && score && h('p', { class: 'verdict' }, words(score)),
        playing && tips && ready && bestUci && !busy && h('div', { class: 'best' }, h('p', { class: 'best-move' }, h('small', {}, `أحسن نقلة ${shown.turn === 'w' ? 'للأبيض' : 'للأسود'}`), san(shown.san(best))), h('p', {}, tell(fen, bestUci))),
        busy ? btn('وقّف', stop, 'btn wide') : ready && btn('خلّي المحرك يكمّل اللعبة', () => { setMode('play'); autoplay(); }, 'btn primary wide'),
        !playing && sheet(),
        !playing && h('div', { class: 'field' }, h('span', {}, 'ابدأ من وضعية جاهزة'), h('div', { class: 'ready' },
          btn('أول اللعبة', () => place(Chess.START)), btn('فاضية', () => place(BARE)), READY.map(([label, f]) => btn(label, () => place(f))))),
        !playing && rights(shown.board) && h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: cur.cursor ? !!shown.castling : cur.castle, onchange: (e) => edit(null, { castle: e.target.checked }) }), h('span', {}, 'التبييت لسا مسموح')),
        !playing && more);
      const p = past();
      fill(dock,
        h('div', { class: 'stepper', dir: 'ltr' }, Game.stepper(cur.cursor, steps.length, go)),
        h('div', { class: 'tools' },
          Game.tool('undo', 'تراجع', undo, { disabled: !p.back.length }),
          Game.tool('redo', 'إعادة', redo, { disabled: !p.next.length }),
          Game.tool('flip', 'اقلب', () => { cur.flip = !cur.flip; save(); render(); }),
          Game.tool('hint', 'أحسن نقلة', () => { tips = !tips; Store.setPref('setup-tips', tips); render(); }, { 'aria-pressed': String(tips), disabled: !playing })));
      feed.scrollTop = keep;
      const rows = feed.querySelector('.sheet'), on = rows?.querySelector('.ply.on');
      if (rows) rows.scrollTop = keepSheet;
      if (on) rows.scrollTop += on.getBoundingClientRect().top - rows.getBoundingClientRect().top - rows.clientHeight / 2;
    }
    open(cur);
  }

  // الرابط القديم للعب على الوضعية
  function play() {
    Store.setPref('setup-mode', 'play');
    location.replace('#setup');
  }
  root.Setup = { page, play };
})(this);

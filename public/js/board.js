// رسم الرقعة: اضغط أو اسحب، مع أسهم للشرح.
(function (root) {
  'use strict';
  // القطع من ملف assets/pieces.svg (مجموعة Staunty)
  function pieceIcon(piece) {
    const color = piece === piece.toUpperCase() ? 'w' : 'b';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 40 40');
    svg.setAttribute('class', 'piece ' + color);
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + color + piece.toLowerCase());
    svg.append(use);
    return svg;
  }
  root.pieceIcon = pieceIcon;
  const NAMES = { k: 'ملك', q: 'وزير', r: 'قلعة', b: 'فيل', n: 'حصان', p: 'بيدق' };
  const SVG = 'http://www.w3.org/2000/svg';

  function createBoard(host, onMove) {
    const state = { chess: null, flip: false, selected: null, last: [], arrows: [], interactive: false, badge: null };
    host.classList.add('board');
    host.dir = 'ltr';
    const grid = document.createElement('div');
    grid.className = 'squares';
    const overlay = document.createElementNS(SVG, 'svg');
    overlay.setAttribute('viewBox', '0 0 8 8');
    overlay.setAttribute('class', 'arrows');
    overlay.setAttribute('aria-hidden', 'true');
    const picker = document.createElement('div');
    picker.className = 'picker';
    picker.hidden = true;
    host.replaceChildren(grid, overlay, picker);

    let cursorSquare = null; // خانة لوحة المفاتيح
    const view = (i) => (state.flip ? 63 - i : i);
    const squares = [];
    for (let v = 0; v < 64; v++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sq ' + ((Math.floor(v / 8) + v) % 2 ? 'dark' : 'light');
      grid.append(b);
      squares.push(b);
    }

    let fell = null; // وقت وقوع الملك المات
    let dragFrom = null, ghost = null, dropped = false, shown = null, pieces = 0, pawns = 0;
    const calm = () => root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const release = () => {
      if (ghost) { ghost.el.style.transform = ''; ghost.el.classList.remove('dragging'); ghost = null; }
    };
    document.addEventListener('pointermove', (e) => {
      if (!ghost) return;
      const dx = e.clientX - ghost.x, dy = e.clientY - ghost.y;
      if (!ghost.moved && Math.hypot(dx, dy) < 5) return;
      ghost.moved = true;
      ghost.el.classList.add('dragging');
      ghost.el.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
    });
    document.addEventListener('pointercancel', () => { dragFrom = null; release(); });
    grid.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('.sq');
      if (!b || !state.interactive) return;
      const sq = b.dataset.square;
      if (state.selected && tryMove(state.selected, sq)) return;
      const p = state.chess.piece(sq);
      const mine = p && (p === p.toUpperCase()) === (state.chess.turn === 'w');
      state.selected = mine && state.selected !== sq ? sq : null;
      dragFrom = state.selected;
      if (b.hasPointerCapture && b.hasPointerCapture(e.pointerId)) b.releasePointerCapture(e.pointerId);
      draw();
      const piece = dragFrom && b.querySelector('.piece');
      ghost = piece ? { el: piece, x: e.clientX, y: e.clientY, moved: false } : null;
    });
    document.addEventListener('pointerup', (e) => {
      const moved = ghost?.moved;
      release();
      if (!dragFrom) return;
      const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.sq');
      if (b && grid.contains(b) && b.dataset.square !== dragFrom) {
        dropped = !!moved;
        if (!tryMove(dragFrom, b.dataset.square)) dropped = false;
      }
      dragFrom = null;
    });
    // لوحة المفاتيح
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('.sq');
      if (!b || e.detail !== 0 || !state.interactive) return;
      if (state.selected && tryMove(state.selected, b.dataset.square)) return;
      state.selected = state.chess.movesFrom(b.dataset.square).length ? b.dataset.square : null;
      draw();
    });

    grid.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
      const v = squares.indexOf(e.target);
      if (!step || v < 0 || !e.target.matches(':focus-visible')) return;
      e.preventDefault();
      e.stopPropagation(); // حتى ما ترجّع نقلة بنفس الوقت
      const next = v + step;
      if (next < 0 || next > 63 || (Math.abs(step) === 1 && Math.floor(next / 8) !== Math.floor(v / 8))) return;
      cursorSquare = squares[next].dataset.square;
      squares.forEach((b) => { b.tabIndex = -1; });
      squares[next].tabIndex = 0;
      squares[next].focus();
    });

    function tryMove(from, to) {
      const options = state.chess.movesFrom(from).filter((m) => m.to === to);
      if (!options.length) return false;
      dragFrom = null;
      state.selected = null;
      if (options[0].promotion) { askPromotion(from, to); draw(); }
      else onMove({ from, to });
      return true;
    }

    function askPromotion(from, to) {
      const white = state.chess.turn === 'w';
      picker.replaceChildren(...['q', 'r', 'b', 'n'].map((t) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.append(pieceIcon(white ? t.toUpperCase() : t));
        b.setAttribute('aria-label', NAMES[t]);
        b.onclick = () => { picker.hidden = true; onMove({ from, to, promotion: t }); };
        return b;
      }));
      picker.hidden = false;
      picker.firstChild.focus();
    }

    function center(square) {
      const v = view(root.Chess.squareIndex(square));
      return [(v % 8) + 0.5, Math.floor(v / 8) + 0.5];
    }

    function drawArrows() {
      overlay.replaceChildren();
      for (const arrow of state.arrows) {
        const from = arrow.slice(0, 2), to = arrow.slice(2, 4);
        const [x1, y1] = center(from), [x2, y2] = center(to);
        if (from === to) {
          const ring = document.createElementNS(SVG, 'circle');
          ring.setAttribute('cx', x1); ring.setAttribute('cy', y1); ring.setAttribute('r', 0.44);
          ring.setAttribute('class', 'ring');
          overlay.append(ring);
          continue;
        }
        const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        const hx = x2 - ux * 0.38, hy = y2 - uy * 0.38;
        const line = document.createElementNS(SVG, 'line');
        line.setAttribute('x1', x1 + ux * 0.3); line.setAttribute('y1', y1 + uy * 0.3);
        line.setAttribute('x2', hx); line.setAttribute('y2', hy);
        const head = document.createElementNS(SVG, 'polygon');
        head.setAttribute('points', `${x2},${y2} ${hx - uy * 0.22},${hy + ux * 0.22} ${hx + uy * 0.22},${hy - ux * 0.22}`);
        overlay.append(line, head);
      }
    }

    // القطعة بتنزلق من مربعها القديم للجديد
    function slide() {
      const [from, to] = state.last;
      const position = state.chess.fen();
      const changed = shown !== null && shown !== position;
      const placed = position.split(' ')[0];
      const count = placed.replace(/[^a-z]/gi, '').length, pawnCount = placed.replace(/[^p]/gi, '').length;
      const taken = count < pieces, promoted = !taken && pawnCount < pawns;
      shown = position;
      pieces = count;
      pawns = pawnCount;
      if (!changed) return;
      if (from) {
        const king = state.chess.board[root.Chess.squareIndex(to)]?.toLowerCase() === 'k';
        const castled = king && Math.abs(from.charCodeAt(0) - to.charCodeAt(0)) === 2;
        root.Sound.play(state.chess.inCheck() ? 'check' : promoted ? 'promote' : taken ? 'capture' : castled ? 'castle' : 'move');
      }
      const skip = dropped;
      dropped = false;
      if (skip || !from || calm()) return;
      const piece = squares[view(root.Chess.squareIndex(to))].querySelector('.piece');
      if (!piece?.animate) return;
      const a = view(root.Chess.squareIndex(from)), b = view(root.Chess.squareIndex(to));
      const dx = ((a % 8) - (b % 8)) / 0.94 * 100, dy = (Math.floor(a / 8) - Math.floor(b / 8)) / 0.94 * 100;
      piece.style.zIndex = 2;
      piece.animate([{ transform: `translate(${dx}%, ${dy}%)` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }

    function draw() {
      const { chess } = state;
      const targets = new Map(state.selected ? chess.movesFrom(state.selected).map((m) => [m.to, m.capture]) : []);
      const checked = chess.inCheck() ? chess.board.indexOf(chess.turn === 'w' ? 'K' : 'k') : -1;
      const mated = checked >= 0 && chess.result()?.type === 'mate';
      const fen = chess.fen();
      if (!mated) fell = null;
      else if (fell?.fen !== fen) fell = { fen, at: shown && shown !== fen ? Date.now() + 220 : 0 };
      for (let i = 0; i < 64; i++) {
        const b = squares[view(i)], name = root.Chess.squareName(i), p = chess.board[i];
        b.dataset.square = name;
        b.classList.toggle('last', state.last.includes(name));
        b.classList.toggle('selected', state.selected === name);
        b.classList.toggle('target', targets.has(name) && !targets.get(name));
        b.classList.toggle('capture', targets.get(name) === true);
        b.classList.toggle('check', i === checked);
        b.tabIndex = state.interactive && name === (cursorSquare || (chess.turn === 'w' ? 'e2' : 'e7')) ? 0 : -1;
        b.setAttribute('aria-label', p ? `${name} ${NAMES[p.toLowerCase()]} ${p === p.toUpperCase() ? 'أبيض' : 'أسود'}` : name);
        b.replaceChildren();
        const v = view(i);
        if (v % 8 === 0) b.append(label('rank', name[1]));
        if (v >= 56) b.append(label('file', name[0]));
        if (p) b.append(pieceIcon(p));
        if (mated && i === checked) {
          // إعادة الرسم بتكمّل الوقعة من مكانها بدل ما تعيدها
          const king = b.querySelector('.piece');
          king.classList.add('fallen');
          king.style.animationDelay = `${fell.at - Date.now()}ms`;
        }
        if (state.badge && state.badge.square === name) {
          const badge = label('badge', state.badge.mark);
          badge.style.background = state.badge.color;
          badge.title = state.badge.label;
          b.append(badge);
        }
      }
      drawArrows();
      slide();
    }

    function label(cls, text) {
      const s = document.createElement('small');
      s.className = cls;
      s.textContent = text;
      return s;
    }

    return {
      // هزّة خفيفة للنقلة الغلط
      shake() {
        if (!calm()) host.animate?.([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320, easing: 'ease-out' });
      },
      set(chess, { flip = state.flip, last = [], arrows = [], interactive = false, badge = null } = {}) {
        if (!state.chess || state.chess !== chess || !interactive) state.selected = null;
        Object.assign(state, { chess, flip, last, arrows, interactive, badge });
        picker.hidden = true;
        draw();
      },
    };
  }

  root.createBoard = createBoard;
})(this);

// قوانين الشطرنج كاملة. المربع 0 = a8 والمربع 63 = h1.
(function (root) {
  'use strict';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const FILES = 'abcdefgh';
  const name = (i) => FILES[i % 8] + (8 - Math.floor(i / 8));
  const index = (s) => FILES.indexOf(s[0]) + (8 - Number(s[1])) * 8;
  const colorOf = (p) => (p === p.toUpperCase() ? 'w' : 'b');
  const other = (c) => (c === 'w' ? 'b' : 'w');
  const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
  const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const KING = DIAG.concat(ORTHO);
  const offset = (i, dx, dy) => {
    const x = (i % 8) + dx, y = Math.floor(i / 8) + dy;
    return x < 0 || x > 7 || y < 0 || y > 7 ? -1 : y * 8 + x;
  };

  class Chess {
    constructor(fen) { this.load(fen || START); }

    load(fen) {
      const [placement, turn, castling = '-', ep = '-', half = '0', full = '1'] = fen.split(/\s+/);
      this.board = [];
      for (const ch of placement.replace(/\//g, '')) {
        if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) this.board.push(null);
        else this.board.push(ch);
      }
      this.turn = turn;
      this.castling = castling === '-' ? '' : castling;
      this.ep = ep === '-' ? -1 : index(ep);
      this.half = +half;
      this.full = +full;
      this.keys = [this.key()];
    }

    placement() {
      let out = '';
      for (let r = 0; r < 8; r++) {
        let gap = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 8 + f];
          if (!p) { gap++; continue; }
          if (gap) out += gap;
          gap = 0;
          out += p;
        }
        if (gap) out += gap;
        if (r < 7) out += '/';
      }
      return out;
    }

    key() {
      return [this.placement(), this.turn, this.castling || '-', this.ep < 0 ? '-' : name(this.ep)].join(' ');
    }

    fen() { return `${this.key()} ${this.half} ${this.full}`; }

    piece(square) { return this.board[index(square)]; }

    attacked(i, by) {
      const b = this.board;
      const is = (j, type) => j >= 0 && b[j] && colorOf(b[j]) === by && b[j].toLowerCase() === type;
      const dy = by === 'w' ? 1 : -1;
      if (is(offset(i, -1, dy), 'p') || is(offset(i, 1, dy), 'p')) return true;
      if (KNIGHT.some(([x, y]) => is(offset(i, x, y), 'n'))) return true;
      if (KING.some(([x, y]) => is(offset(i, x, y), 'k'))) return true;
      for (const [dirs, type] of [[DIAG, 'b'], [ORTHO, 'r']]) {
        for (const [x, y] of dirs) {
          let j = offset(i, x, y);
          while (j >= 0 && !b[j]) j = offset(j, x, y);
          if (is(j, type) || is(j, 'q')) return true;
        }
      }
      return false;
    }

    inCheck(color = this.turn) {
      const k = this.board.indexOf(color === 'w' ? 'K' : 'k');
      return k >= 0 && this.attacked(k, other(color));
    }

    pseudo() {
      const b = this.board, us = this.turn, out = [];
      const add = (from, to, extra) => out.push(Object.assign({ from, to, piece: b[from], captured: b[to] }, extra));
      const dir = us === 'w' ? -1 : 1;
      for (let i = 0; i < 64; i++) {
        const p = b[i];
        if (!p || colorOf(p) !== us) continue;
        const t = p.toLowerCase();
        if (t === 'p') {
          const lastRank = us === 'w' ? 0 : 7;
          const pawn = (to, extra) => {
            if (Math.floor(to / 8) === lastRank) for (const promotion of ['q', 'r', 'b', 'n']) add(i, to, Object.assign({ promotion }, extra));
            else add(i, to, extra);
          };
          const one = offset(i, 0, dir);
          if (one >= 0 && !b[one]) {
            pawn(one);
            const two = offset(i, 0, 2 * dir);
            if (Math.floor(i / 8) === (us === 'w' ? 6 : 1) && !b[two]) add(i, two, { double: true });
          }
          for (const dx of [-1, 1]) {
            const to = offset(i, dx, dir);
            if (to < 0) continue;
            if (b[to] && colorOf(b[to]) !== us) pawn(to);
            else if (to === this.ep) add(i, to, { enPassant: true, captured: us === 'w' ? 'p' : 'P' });
          }
        } else if (t === 'n' || t === 'k') {
          for (const [x, y] of t === 'n' ? KNIGHT : KING) {
            const to = offset(i, x, y);
            if (to >= 0 && (!b[to] || colorOf(b[to]) !== us)) add(i, to);
          }
        } else {
          for (const [x, y] of t === 'b' ? DIAG : t === 'r' ? ORTHO : KING) {
            let to = offset(i, x, y);
            while (to >= 0) {
              if (!b[to]) add(i, to);
              else { if (colorOf(b[to]) !== us) add(i, to); break; }
              to = offset(to, x, y);
            }
          }
        }
      }
      // التبييت
      const home = us === 'w' ? 60 : 4, them = other(us);
      const rook = us === 'w' ? 'R' : 'r';
      if (b[home] === (us === 'w' ? 'K' : 'k') && !this.attacked(home, them)) {
        const short = us === 'w' ? 'K' : 'k', long = us === 'w' ? 'Q' : 'q';
        if (this.castling.includes(short) && b[home + 3] === rook && !b[home + 1] && !b[home + 2] &&
            !this.attacked(home + 1, them) && !this.attacked(home + 2, them)) add(home, home + 2, { castle: 'k' });
        if (this.castling.includes(long) && b[home - 4] === rook && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
            !this.attacked(home - 1, them) && !this.attacked(home - 2, them)) add(home, home - 2, { castle: 'q' });
      }
      return out;
    }

    apply(m) {
      const undo = { board: this.board.slice(), turn: this.turn, castling: this.castling, ep: this.ep, half: this.half, full: this.full };
      const b = this.board, us = this.turn;
      b[m.to] = m.promotion ? (us === 'w' ? m.promotion.toUpperCase() : m.promotion) : b[m.from];
      b[m.from] = null;
      if (m.enPassant) b[m.to + (us === 'w' ? 8 : -8)] = null;
      if (m.castle === 'k') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
      if (m.castle === 'q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
      const lost = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };
      for (const sq of [m.from, m.to]) if (lost[sq]) this.castling = [...this.castling].filter((c) => !lost[sq].includes(c)).join('');
      this.ep = -1;
      if (m.double) {
        const enemy = us === 'w' ? 'p' : 'P';
        if ([-1, 1].some((dx) => { const j = offset(m.to, dx, 0); return j >= 0 && b[j] === enemy; })) this.ep = (m.from + m.to) / 2;
      }
      this.half = m.piece.toLowerCase() === 'p' || m.captured ? 0 : this.half + 1;
      if (us === 'b') this.full++;
      this.turn = other(us);
      return undo;
    }

    restore(u) { Object.assign(this, u); }

    legal() {
      const us = this.turn;
      return this.pseudo().filter((m) => {
        const u = this.apply(m);
        const ok = !this.inCheck(us);
        this.restore(u);
        return ok;
      });
    }

    san(m, legal = this.legal()) {
      let s;
      if (m.castle) s = m.castle === 'k' ? 'O-O' : 'O-O-O';
      else {
        const t = m.piece.toUpperCase(), to = name(m.to);
        if (t === 'P') s = (m.captured ? name(m.from)[0] + 'x' : '') + to + (m.promotion ? '=' + m.promotion.toUpperCase() : '');
        else {
          const twins = legal.filter((o) => o.to === m.to && o.from !== m.from && o.piece === m.piece);
          let d = '';
          if (twins.length) {
            if (!twins.some((o) => o.from % 8 === m.from % 8)) d = name(m.from)[0];
            else if (!twins.some((o) => Math.floor(o.from / 8) === Math.floor(m.from / 8))) d = name(m.from)[1];
            else d = name(m.from);
          }
          s = t + d + (m.captured ? 'x' : '') + to;
        }
      }
      const u = this.apply(m);
      if (this.inCheck()) s += this.legal().length ? '+' : '#';
      this.restore(u);
      return s;
    }

    // يقبل 'Nf3' أو 'g1f3' أو {from:'g1', to:'f3', promotion:'q'}
    find(input) {
      const legal = this.legal();
      if (typeof input === 'object') {
        return legal.find((m) => name(m.from) === input.from && name(m.to) === input.to &&
          (!m.promotion || m.promotion === (input.promotion || 'q'))) || null;
      }
      const uci = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(input);
      if (uci) return this.find({ from: uci[1], to: uci[2], promotion: uci[3] });
      const clean = (s) => s.replace(/[+#!?]/g, '');
      return legal.find((m) => clean(this.san(m, legal)) === clean(input)) || null;
    }

    move(input) {
      const m = this.find(input);
      if (!m) return null;
      const san = this.san(m);
      this.apply(m);
      this.keys.push(this.key());
      return Object.assign({}, m, { san, from: name(m.from), to: name(m.to), uci: name(m.from) + name(m.to) + (m.promotion || '') });
    }

    movesFrom(square) {
      const i = index(square);
      return this.legal().filter((m) => m.from === i).map((m) => ({ to: name(m.to), capture: !!m.captured, promotion: !!m.promotion }));
    }

    result() {
      if (!this.legal().length) return this.inCheck() ? { type: 'mate', winner: other(this.turn) } : { type: 'draw', reason: 'خنق الملك (Stalemate)' };
      if (this.half >= 100) return { type: 'draw', reason: 'قاعدة الخمسين نقلة' };
      const last = this.keys[this.keys.length - 1];
      if (this.keys.filter((k) => k === last).length >= 3) return { type: 'draw', reason: 'تكرار الوضعية ثلاث مرات' };
      const rest = this.board.filter((p) => p && p.toLowerCase() !== 'k').map((p) => p.toLowerCase());
      if (!rest.length || (rest.length === 1 && 'bn'.includes(rest[0]))) return { type: 'draw', reason: 'القطع ما بتكفي للمات' };
      return null;
    }

    perft(depth) {
      if (!depth) return 1;
      let n = 0;
      for (const m of this.legal()) {
        const u = this.apply(m);
        n += this.perft(depth - 1);
        this.restore(u);
      }
      return n;
    }
  }

  Chess.START = START;
  Chess.squareName = name;
  Chess.squareIndex = index;
  if (typeof module !== 'undefined') module.exports = Chess;
  else root.Chess = Chess;
})(this);

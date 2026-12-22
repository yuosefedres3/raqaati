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

  const ICONS = {
    hint: 'M9 21h6v-1H9zm3-19a7 7 0 0 0-4 12.700V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.300A7 7 0 0 0 12 2z',
    undo: 'M12 5V1L6 6.500 12 12V8a5 5 0 1 1-5 5H4a8 8 0 1 0 8-8z',
    flip: 'M7 3 3 8h3v9h2V8h3zm10 18 4-5h-3V7h-2v9h-3z',
    sound: 'M4 9v6h4l5 5V4L8 9zm12.500 3a4.500 4.500 0 0 0-2.500-4v8a4.500 4.500 0 0 0 2.500-4z',
    mute: 'M4 9v6h4l5 5V4L8 9zm11 .400 1.400-1.400 2.600 2.600L21.600 8 23 9.400 20.400 12 23 14.600 21.600 16 19 13.400 16.400 16 15 14.600l2.600-2.600z',
    plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z',
    flag: 'M5 3h2v18H5zm3 1h11l-2.500 4L19 12H8z',
  };
  function svgIcon(d) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }
  const tool = (icon, label, onclick, attrs) => btn([svgIcon(ICONS[icon]), h('span', {}, label)], onclick, 'tool', attrs);

  // القطع المأكولة وفرق المادة
  const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  function material(position) {
    const count = { w: {}, b: {} };
    for (const p of position.board) if (p) {
      const side = p === p.toUpperCase() ? 'w' : 'b';
      count[side][p.toLowerCase()] = (count[side][p.toLowerCase()] || 0) + 1;
    }
    const total = (side) => Object.entries(VALUES).reduce((sum, [t, v]) => sum + v * (count[side][t] || 0), 0);
    return { count, diff: total('w') - total('b') };
  }
  const FULL = { p: 8, n: 2, b: 2, r: 2, q: 1 };

  /*
    options: { mode: 'play' | 'analysis' | 'online', title, fen, moves: [san], color, level, online: {code, side} }
  */
  function game(options) {
    const token = UI.view;
    const analysis = options.mode === 'analysis';
    const online = options.online;
    const bot = !analysis && !online;
    const startFen = options.fen || Chess.START;
    const custom = !!options.fen;
    let level = options.level || Store.pref('level', '2');
    let choice = options.color || Store.pref('color', 'w');
    const pickColor = () => (choice === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : choice);
    let color = online ? online.side : options.color && options.color !== 'r' ? options.color : pickColor();
    let room = null, linked = false, joined = false, seen = 0, copied = false;
    let coach = Store.pref('coach', true);
    let moves = [], cursor = 0, over = null, thinking = false, grading = false, hint = null, flip = color === 'b', run = 0, reviewing = null, error = null, saved = false, loading = false, closed = false, resignArmed = false;

    const host = h('div', {});
    const panel = h('div', { class: 'panel' });
    const bar = evalBar();
    const topBar = h('div', { class: 'player' }), bottomBar = h('div', { class: 'player' });
    const result = h('div', { class: 'gameover', hidden: true, role: 'status' });
    UI.main.replaceChildren(h('div', { class: 'stage with-eval game' }, bar.el,
      h('div', { class: 'boardcol' }, topBar, h('div', { class: 'boardwrap' }, host, result), bottomBar), panel));
    if (online) { bar.el.hidden = true; bar.el.parentNode.classList.add('no-eval'); }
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
      const ended = chess.result();
      if (!loading && ended) Sound.play('end');
      if (!analysis && ended) finish(ended);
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
      if (online) { publish(); return render(); }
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
      closed = false;
      over = result.type === 'draw' ? { key: 'draw', text: `تعادل: ${result.reason}` }
        : result.winner === color ? { key: 'win', text: 'كش مات. ربحت!' } : { key: 'loss', resigned: !!result.resigned, text: result.resigned ? 'استسلمت.' : 'كش مات. خسرت.' };
      if (!custom && !saved && moves.length) {
        saved = true;
        Store.saveGame({ level: online ? 'online' : level, color, result: over.key, moves: moves.map((x) => x.san).join(' ') });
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
      if (bot && !custom) { color = pickColor(); flip = color === 'b'; }
      closed = false;
      moves = []; cursor = 0; over = null; thinking = grading = false; hint = null; reviewing = null; error = null; saved = false;
      loading = true;
      for (const s of options.moves || []) if (!push(s)) break;
      loading = false;
      render();
      if (online) join();
      else if (bot) reply(r).catch(failed);
    }

    // ---- أونلاين ----
    const publish = () => room.send(color, { moves: moves.map((m) => m.uci), resigned: !!over?.resigned, at: Date.now() });
    const opponentHere = () => Date.now() - seen < 25000;
    function receive(side, state, live) {
      if (!UI.alive(token) || !Array.isArray(state?.moves)) return;
      const theirs = side !== color;
      let changed = false;
      // الرسالة المحفوظة بتقول إنه دخل، بس مش إنه لسا هون
      if (theirs) { changed = !joined || (live && !opponentHere()); joined = true; if (live) seen = Date.now(); }
      // النقلات الجديدة بس إذا بتكمّل على اللي عندي
      if (state.moves.length > moves.length && moves.every((m, k) => m.uci === state.moves[k])) {
        loading = state.moves.length > moves.length + 1;
        cursor = moves.length;
        for (const uci of state.moves.slice(moves.length)) if (!push(uci)) break;
        loading = false;
        changed = true;
      }
      if (state.resigned && !over) {
        finish({ type: 'mate', winner: theirs ? color : color === 'w' ? 'b' : 'w', resigned: !theirs });
        if (theirs) over = { key: 'win', text: 'صاحبك استسلم. ربحت!' };
        Sound.play('end');
        changed = true;
      }
      if (changed) render();
    }
    function join() {
      room = Online.connect(online.code, { message: receive, status: (on) => { if (!UI.alive(token)) return; linked = on; render(); } });
      let beats = 0;
      const timer = setInterval(() => {
        if (!UI.alive(token)) { clearInterval(timer); return room.close(); }
        // منستنى أول رد قبل ما ننشر، حتى ما نمسح حالتنا المحفوظة
        if (beats++ % 8 === 1) publish();
        const away = !opponentHere();
        if (away !== wasAway) { wasAway = away; render(); }
      }, 1000);
      let wasAway = true;
    }
    function invite() {
      const url = `${location.href.split('#')[0]}#online-${online.code}-${color === 'w' ? 'b' : 'w'}`;
      const copy = () => navigator.clipboard?.writeText(url).then(() => { copied = true; render(); });
      const share = () => (navigator.share ? navigator.share({ title: 'تعال العب شطرنج', url }).catch(() => {}) : copy());
      return h('div', { class: 'invite card-over' },
        h('strong', {}, 'ابعت هالرابط لصاحبك'),
        h('input', { type: 'text', readonly: true, dir: 'ltr', value: url, 'aria-label': 'رابط الدعوة', onfocus: (e) => e.target.select() }),
        h('div', { class: 'row' }, btn(copied ? 'انتسخ ✓' : 'انسخ الرابط', copy, 'btn primary'), navigator.share && btn('شارك', share)));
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
      // النقلات اللي بتستاهل ترجع تشوفها
      const KEY = ['brilliant', 'great', 'miss', 'mistake', 'blunder'];
      const moments = moves.map((m, k) => ({ m, k })).filter(({ m }) => KEY.includes(m.review.grade));
      const keyList = h('div', { class: 'moments' }, h('h2', {}, 'أهم اللحظات'),
        moments.length ? moments.map(({ m, k }) => {
          const g = Coach.GRADES[m.review.grade];
          return h('button', { type: 'button', class: 'moment' + (cursor === k + 1 ? ' on' : ''), style: `--grade:${g.color}`, onclick: () => go(k + 1) },
            h('b', {}, g.mark), h('bdi', { dir: 'ltr' }, `${Math.floor(k / 2) + 1}${k % 2 ? '...' : '.'} ${m.san}`), h('span', {}, `${g.label}، ${m.by === 'w' ? 'الأبيض' : 'الأسود'}`));
        }) : h('p', {}, 'ما في أغلاط كبيرة ولا نقلات مذهلة بهالمباراة.'));
      return h('div', { class: 'summary' }, graph,
        h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'أبيض'), h('th', {}, 'الدقة'), h('th', {}, 'أسود'))),
          h('tbody', {}, h('tr', { class: 'acc' }, h('td', {}, acc('w')), h('th', { scope: 'row' }, 'من 100'), h('td', {}, acc('b'))), rows)),
        keyList);
    }

    const restart = () => { options.moves = []; start(); };
    const resign = () => {
      if (!resignArmed) {
        resignArmed = true; render();
        setTimeout(() => { resignArmed = false; if (UI.alive(token)) render(); }, 3000);
        return;
      }
      resignArmed = false; run++; thinking = grading = false;
      finish({ type: 'mate', winner: color === 'w' ? 'b' : 'w', resigned: true });
      if (online) publish();
      Sound.play('end');
      render();
    };

    function player(el, side, position) {
      const { count, diff } = material(position);
      const other = side === 'w' ? 'b' : 'w';
      const mine = !analysis && side === color;
      const name = analysis ? (side === 'w' ? 'الأبيض' : 'الأسود') : mine ? 'إنت' : online ? 'صاحبك' : 'المحرك';
      const level_ = online && !mine ? (opponentHere() ? 'متصل' : 'مش متصل') : bot && !mine ? LEVELS.find((l) => l.id === level).name : '';
      const taken = Object.keys(FULL).flatMap((t) => Array(Math.max(0, FULL[t] - (count[other][t] || 0))).fill(other === 'w' ? t.toUpperCase() : t));
      const lead = side === 'w' ? diff : -diff;
      const turn = !over && !position.result() && position.turn === side;
      el.className = 'player' + (turn ? ' turn' : '');
      fill(el,
        h('span', { class: 'avatar ' + side, 'aria-hidden': 'true' }, root.pieceIcon(side === 'w' ? 'K' : 'k')),
        h('span', { class: 'who' }, h('strong', {}, name), level_ ? h('small', {}, level_) : null),
        h('span', { class: 'taken', dir: 'ltr', 'aria-label': lead > 0 ? `متقدّم بـ ${lead}` : null }, taken.map((p) => root.pieceIcon(p)), lead > 0 ? h('b', {}, `+${lead}`) : null),
        turn && thinking && !mine && !analysis ? h('span', { class: 'dots', 'aria-label': 'عم يفكر' }, h('i', {}), h('i', {}), h('i', {})) : null);
    }

    function gameOver() {
      const show = !analysis && over && !closed && cursor === moves.length && reviewing === null && moves.some((m) => !m.review);
      // بانتظار الخصم: الرابط فوق الرقعة حتى يبين على كل الشاشات
      const waiting = !!online && !joined && !over;
      result.hidden = !show && !waiting;
      if (waiting) {
        if (!result.querySelector('.invite')) fill(result, invite());
        else result.querySelector('.invite .btn').textContent = copied ? 'انتسخ ✓' : 'انسخ الرابط';
        return;
      }
      if (!show) return;
      const title = { win: 'ربحت!', loss: 'خسرت', draw: 'تعادل' }[over.key];
      fill(result, h('div', { class: 'card-over ' + over.key },
        h('h2', {}, title), h('p', {}, over.text),
        h('div', { class: 'row' }, btn('حلّل المباراة', review, 'btn primary'), btn('مباراة جديدة', online ? () => { location.hash = '#online'; } : restart)),
        btn('شوف الرقعة', () => { closed = true; render(); }, 'link')));
    }

    const segment = (label, value, list, onpick) => h('div', { class: 'field' }, h('span', {}, label),
      h('div', { class: 'seg', role: 'group', 'aria-label': label }, list.map(([v, t]) => btn(t, () => onpick(v), '', { 'aria-pressed': String(v === value) }))));

    function setup() {
      if (!bot) return null;
      const fresh = !moves.some((m) => m.by === color);
      const levels = segment('المستوى', level, LEVELS.map((l) => [l.id, l.name]), (v) => { level = v; Store.setPref('level', v); render(); });
      levels.classList.add('levels');
      if (!fresh) return h('details', { class: 'setup', open: openSetup, ontoggle: (e) => { openSetup = e.target.open; } }, h('summary', {}, `المستوى: ${LEVELS.find((l) => l.id === level).name}`), levels, coachSwitch());
      return h('div', { class: 'setup' }, levels,
        !custom && segment('العب بـ', choice, [['w', 'الأبيض'], ['r', 'عشوائي'], ['b', 'الأسود']], (v) => { choice = v; Store.setPref('color', v); restart(); }),
        coachSwitch());
    }
    let openSetup = false;
    const coachSwitch = () => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: coach, onchange: (e) => { coach = e.target.checked; Store.setPref('coach', coach); render(); } }), h('span', {}, 'المدرب بيقيّم كل نقلة'));

    function moveList() {
      if (!moves.length) return null;
      const cell = (k) => {
        const m = moves[k];
        if (!m) return h('span', {});
        const grade_ = m.review && Coach.GRADES[m.review.grade];
        return h('button', { type: 'button', class: 'ply' + (cursor === k + 1 ? ' on' : ''), style: grade_ ? `--grade:${grade_.color}` : null, onclick: () => go(k + 1) }, m.san, grade_ ? h('b', {}, grade_.mark) : null);
      };
      const offset = startFen.split(' ')[1] === 'b' ? 1 : 0;
      const rows = [];
      for (let k = -offset; k < moves.length; k += 2) rows.push(h('li', {}, h('span', { class: 'num' }, `${(k + offset) / 2 + 1}.`), cell(k), cell(k + 1)));
      return h('ol', { class: 'sheet', dir: 'ltr' }, rows);
    }

    function render() {
      if (!UI.alive(token)) return;
      const position = positionAt(cursor);
      const current = moves[cursor - 1];
      const rv = current?.review;
      const atEnd = cursor === moves.length;
      const arrows = hint ? [hint] : [];
      const myTurn = !thinking && !grading && reviewing === null && (analysis ? !position.result() : !over && atEnd && position.turn === color && (!online || (linked && joined)));
      board.set(position, {
        flip,
        last: current ? [current.from, current.to] : [],
        arrows: arrows.map((a) => a.slice(0, 4)),
        interactive: myTurn,
        badge: rv ? Object.assign({ square: current.to }, Coach.GRADES[rv.grade]) : null,
      });
      const known = cache.get(fenAt(cursor));
      if (!online && (known || cursor === 0)) bar.set(known, flip);
      player(topBar, flip ? 'w' : 'b', position);
      player(bottomBar, flip ? 'b' : 'w', position);
      gameOver();

      // آخر تقييم لنقلتك، حتى بعد ما يرد الكمبيوتر
      let shown = current, shownReview = rv;
      let replyNote = null;
      if (bot && coach && atEnd && current && current.by !== color) {
        replyNote = h('p', { class: 'reply' }, 'رد المحرك: ', san(current.san), '. ', Coach.ideas(current.fen, current.uci).join(' ') || Coach.describe(current.fen, current.uci) + '.');
        shown = moves[cursor - 2];
        shownReview = shown?.review;
      }

      const status = error ? error : over ? over.text : reviewing !== null ? 'عم حلّل المباراة…' : grading ? 'المدرب عم يقيّم نقلتك…' : thinking ? 'المحرك عم يفكر…'
        : analysis ? (position.result() ? 'انتهت الوضعية.' : `دور ${position.turn === 'w' ? 'الأبيض' : 'الأسود'}. حرّك اللي بدك ياه.`)
          : !atEnd ? 'عم تتفرج على نقلة سابقة.' : online && !linked ? 'عم اتصل… تأكد من الإنترنت.' : online && !joined ? 'بانتظار صاحبك يفتح الرابط.' : position.turn === color ? 'دورك.' : online ? (opponentHere() ? 'دور صاحبك.' : 'صاحبك مش متصل هلأ. بتكمّل المباراة لما يرجع.') : '';

      const scroller = panel.querySelector('.feed');
      const keep = scroller ? scroller.scrollTop : 0;
      fill(panel,
        h('h1', {}, options.title || (analysis ? 'لوحة التحليل' : 'العب ضد المحرك')),
        h('div', { class: 'feed' },
          setup(),
          h('p', { class: 'status' + (over?.key === 'loss' || error ? ' bad' : over ? ' good' : ''), 'aria-live': 'polite' }, status),
          reviewing !== null && h('progress', { value: reviewing, max: 1, 'aria-label': 'تقدّم التحليل' }),
          replyNote,
          shownReview && (analysis || online || coach || !atEnd) && gradeCard(shown, shownReview),
          (analysis || over) && moves.length > 0 && reviewing === null && moves.some((m) => !m.review) && btn('حلّل المباراة', review, 'btn primary wide'),
          summary(),
          moveList()),
        h('div', { class: 'dock' },
          h('div', { class: 'stepper', dir: 'ltr' },
            btn(arrowIcon('first'), () => go(0), 'btn', { 'aria-label': 'أول المباراة', disabled: cursor === 0 }),
            btn(arrowIcon('prev'), () => go(cursor - 1), 'btn', { 'aria-label': 'النقلة السابقة', disabled: cursor === 0 }),
            btn(arrowIcon('next'), () => go(cursor + 1), 'btn', { 'aria-label': 'النقلة التالية', disabled: atEnd }),
            btn(arrowIcon('last'), () => go(moves.length), 'btn', { 'aria-label': 'آخر نقلة', disabled: atEnd })),
          h('div', { class: 'tools' },
            (!online || over) && tool('hint', 'تلميح', showHint, { disabled: !myTurn }),
            bot && tool('undo', 'تراجع', undo, { disabled: !moves.some((m) => m.by === color) || reviewing !== null }),
            tool('flip', 'اقلب', () => { flip = !flip; render(); }),
            tool(Sound.on() ? 'sound' : 'mute', 'الصوت', () => { Sound.toggle(); Sound.play('move'); render(); }, { 'aria-pressed': String(Sound.on()) }),
            !analysis && !over && moves.length > 1 && tool('flag', resignArmed ? 'أكيد؟' : 'استسلم', resign),
            tool('plus', analysis ? 'من الأول' : 'جديدة', online ? () => { location.hash = '#online'; } : restart))),
      );
      // سجل النقلات بيلحق النقلة الحالية بدون ما تتحرك الصفحة
      const feed = panel.querySelector('.feed');
      feed.scrollTop = keep;
      const sheet = panel.querySelector('.sheet');
      const on = sheet?.querySelector('.ply.on');
      if (on) sheet.scrollTop += on.getBoundingClientRect().top - sheet.getBoundingClientRect().top - sheet.clientHeight / 2;
    }

    root.claude?.hot?.snapshot(() => (UI.alive(token) ? { page: location.hash, moves: moves.map((m) => m.san), color, level } : {}));
    start();
  }

  root.Game = { game, analyse, evalBar, LEVELS };
})(this);

// صفحة اللعب والتحليل مع المدرب
(function (root) {
  'use strict';
  const { h, fill, btn, san } = UI;
  const LEVELS = Rating.BOTS;
  const cache = new Map(); // تحليل الوضعيات
  let bookKeys = null;

  const positionKey = (fen) => fen.split(' ').slice(0, 2).join(' ');
  function book() {
    if (bookKeys) return bookKeys;
    bookKeys = new Set();
    for (const lesson of CATEGORIES.find((c) => c.id === 'openings').lessons) {
      for (const steps of [lesson.steps, ...(lesson.branches || []).map((b) => lesson.steps.slice(0, b.from).concat(b.steps))]) {
        const chess = new Chess(lesson.fen);
        for (const [move] of steps) if (move && chess.move(move)) bookKeys.add(positionKey(chess.fen()));
      }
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
      // بالنهايات القطع قليلة، فالحساب الأعمق سريع وبيلاقي الترقية والمات
      const r = await UI.engine.search(fen, { depth: chess.board.filter(Boolean).length <= 7 ? 22 : 13, multipv: 2 });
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
      h('p', { class: 'grade' }, h('b', {}, g.mark), ' ', san(move.san), ` ${g.label} (${g.en})`),
      h('p', { class: 'muted' }, Coach.describe(move.fen, move.uci)),
      review.lines.map((line) => h('p', {}, line)));
  }

  const ICONS = {
    hint: 'M9 21h6v-1H9zm3-19a7 7 0 0 0-4 12.700V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.300A7 7 0 0 0 12 2z',
    undo: 'M12 5V1L6 6.500 12 12V8a5 5 0 1 1-5 5H4a8 8 0 1 0 8-8z',
    redo: 'M12 5V1l6 5.500L12 12V8a5 5 0 1 0 5 5h3a8 8 0 1 1-8-8z',
    flip: 'M7 3 3 8h3v9h2V8h3zm10 18 4-5h-3V7h-2v9h-3z',
    sound: 'M4 9v6h4l5 5V4L8 9zm12.500 3a4.500 4.500 0 0 0-2.500-4v8a4.500 4.500 0 0 0 2.500-4z',
    mute: 'M4 9v6h4l5 5V4L8 9zm11 .400 1.400-1.400 2.600 2.600L21.600 8 23 9.400 20.400 12 23 14.600 21.600 16 19 13.400 16.400 16 15 14.600l2.600-2.600z',
    plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z',
    flag: 'M5 3h2v18H5zm3 1h11l-2.500 4L19 12H8z',
    draw: 'M5 8h14v3H5zm0 5h14v3H5z',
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

  const stepper = (cursor, end, go) => [
    btn(arrowIcon('first'), () => go(0), 'btn', { 'aria-label': 'أول المباراة', disabled: cursor === 0 }),
    btn(arrowIcon('prev'), () => go(cursor - 1), 'btn', { 'aria-label': 'النقلة السابقة', disabled: cursor === 0 }),
    btn(arrowIcon('next'), () => go(cursor + 1), 'btn', { 'aria-label': 'النقلة التالية', disabled: cursor === end }),
    btn(arrowIcon('last'), () => go(end), 'btn', { 'aria-label': 'آخر نقلة', disabled: cursor === end })];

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
    // تقييم الخصم واسمه ودعواته (أونلاين)
    let rival = { name: '', rating: 800 }, drawOffer = null, theirDraw = null, rematch = false, theirRematch = false;
    // الساعة: كل نقلة بتحفظ الوقت الباقي لصاحبها
    let timeId = analysis || custom ? 'none' : online ? online.time : Store.pref('time', '10_0');
    let tc = Rating.parseTime(timeId), turnAt = Date.now(), ticked = -1;
    let assisted = false, delta = null;
    const clocks = { w: h('span', { class: 'clock', dir: 'ltr', role: 'timer' }), b: h('span', { class: 'clock', dir: 'ltr', role: 'timer' }) };
    // المباراة ضد الروبوت بتنحفظ، حتى إذا طلعت من الصفحة ترجع تكمّلها
    const keeps = bot && !custom;
    let resumed = false, retry = null;
    const keep = () => {
      if (!keeps || loading) return;
      const mine = moves.some((m) => m.by === color);
      Store.setPref('current', !over && mine ? { level, color, timeId, assisted, moves: moves.map((m) => m.san), left: moves.map((m) => m.left) } : null);
    };
    const turnNow = () => (moves.length ? moves[moves.length - 1].after : startFen).split(' ')[1];
    const running = () => !!tc && !over && !grading && moves.length > 0 && !loading;
    function remaining(side) {
      for (let k = moves.length - 1; k >= 0; k--) if (moves[k].by === side) return moves[k].left ?? tc.base;
      return tc.base;
    }
    const live = (side) => remaining(side) - (running() && turnNow() === side ? Date.now() - turnAt : 0);
    function drawClocks() {
      for (const side of ['w', 'b']) {
        const el = clocks[side];
        el.hidden = !tc;
        if (!tc) continue;
        const left = live(side);
        el.textContent = Rating.clockText(left);
        el.classList.toggle('on', running() && turnNow() === side);
        el.classList.toggle('low', left < Math.min(20000, tc.base / 6));
      }
    }
    let coach = Store.pref('coach', true);
    let moves = [], cursor = 0, over = null, thinking = false, grading = false, hint = null, flip = color === 'b', run = 0, reviewing = null, error = null, saved = false, loading = false, closed = false, resignArmed = false, showAt = 0, counted = false;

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
      const by = fen.split(' ')[1];
      const left = tc && cursor === moves.length ? (moves.length ? Math.max(0, live(by)) + tc.inc : tc.base) : null;
      moves.length = cursor;
      moves.push({ fen, after: chess.fen(), san: m.san, uci: m.uci, from: m.from, to: m.to, by, review: null, left });
      cursor = moves.length;
      hint = null;
      turnAt = Date.now();
      if (online && !loading) Store.setPref('turn', { code: online.code, ply: moves.length, at: turnAt });
      const ended = chess.result();
      if (!analysis && ended) finish(ended);
      keep();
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
      if (g === 'brilliant' && !analysis && !custom && m.by === color) Store.setPref('brilliants', Store.pref('brilliants', 0) + 1);
      // غلطتك إنت (مش الخصم ولا تجارب التحليل) بتصير لغز
      if (!custom && (m.real || (!analysis && m.by === color))) Mistakes.record({ fen: m.fen, played: m.uci, best: before.best, grade: g });
      return m.review;
    }

    function tryAgain(input) {
      const chess = positionAt(retry.at);
      const m = chess.move(input);
      if (!m) return;
      if (m.uci === retry.best) retry = Object.assign(retry, { done: chess, last: [m.from, m.to], message: 'صح! هاي أحسن نقلة.' });
      else retry.message = 'مش هاي. جرّب كمان مرة.';
      render();
    }
    function startRetry() {
      const k = cursor - 1;
      retry = { at: k, best: moves[k].review.best, message: 'لاقي نقلة أحسن من اللي لعبتها.' };
      cursor = k; hint = null;
      render();
    }
    function stopRetry() { cursor = retry.at + 1; retry = null; render(); }

    async function onUserMove(input) {
      if (retry) return tryAgain(input);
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
          if (m.review.grade === 'brilliant') root.Moments.celebrate(host, m.to, flip);
          turnAt = Date.now(); // وقت التقييم ما بينحسب على حدا
        }
        render();
        if (!analysis) await reply(r);
      } catch { failed(); }
    }

    function finish(result) {
      if (over) return;
      closed = false;
      const won = result.winner === color;
      over = result.type === 'draw' ? { key: 'draw', text: `تعادل: ${result.reason}` }
        : { key: won ? 'win' : 'loss', resigned: !won && !!result.resigned,
          text: result.resigned ? (won ? 'خصمك استسلم.' : 'استسلمت.') : result.timeout ? (won ? 'خلص وقت خصمك.' : 'خلص وقتك.') : won ? 'كش مات. ربحت!' : 'كش مات. خسرت.' };
      if (!analysis) Sound.play(over.key);
      // منخلّي الملك يوقع قبل ما تطلع النتيجة
      if (!loading && result.type === 'mate' && !result.resigned && !result.timeout) {
        showAt = Date.now() + 1300;
        setTimeout(() => { if (UI.alive(token)) render(); }, 1320);
      }
      if (custom || saved || !moves.length) return;
      saved = true;
      if (!loading) Plan.update('game');
      // مباراة الأونلاين ما بتنحسب مرتين إذا تحدّثت الصفحة
      if (!loading) UI.track('game_' + over.key, { opponent: online ? 'online' : `level_${level}`, moves: moves.length });
      if (online) {
        if (Store.pref('counted', '') === online.code) return;
        Store.setPref('counted', online.code);
      }
      const opponent = online ? rival.rating : LEVELS.find((l) => l.id === level).elo;
      if (!assisted && moves.length > 1) delta = Rating.record(opponent, over.key);
      Store.saveGame({ level: online ? 'online' : level, color, result: over.key, delta, rival: online ? { name: rival.name, rating: rival.rating } : undefined, moves: moves.map((x) => x.san).join(' ') });
      root.Moments.check();
    }

    // خلص الوقت: تعادل إذا الرابح ما ضل عنده غير الملك
    function timeout(side) {
      const winner = side === 'w' ? 'b' : 'w';
      const bare = !positionAt(moves.length).board.some((p) => p && p.toLowerCase() !== 'k' && (p === p.toUpperCase()) === (winner === 'w'));
      finish(bare ? { type: 'draw', reason: 'خلص الوقت وما في قطع تعطي مات' } : { type: 'mate', winner, timeout: true });
    }
    function tick() {
      if (!UI.alive(token)) return clearInterval(clockTimer);
      drawClocks();
      if (!running()) return;
      const side = turnNow(), left = live(side);
      if (side === color && left > 0 && left <= Math.min(10000, tc.base / 6) && ticked < 0) { ticked = 0; Sound.play('tick'); }
      // الخصم الأونلاين بيعلن انتهاء وقته بنفسه، ومنعطيه مهلة إذا رسالته تأخرت
      if (left > (online && side !== color ? -5000 : 0)) return;
      run++; thinking = grading = false;
      timeout(side);
      if (online) publish(side);
      keep();
      render();
    }
    const clockTimer = setInterval(tick, 200);

    async function reply(r) {
      if (over || positionAt(moves.length).turn === color) return render();
      let cfg = LEVELS.find((l) => l.id === level);
      // بالوقت القصير الروبوت ما بيطوّل
      if (tc && cfg.movetime) cfg = Object.assign({}, cfg, { movetime: Math.min(cfg.movetime, Math.max(100, remaining(turnNow()) / 30)) });
      thinking = true; render();
      const fen = fenAt(moves.length);
      const [result] = await Promise.all([UI.engine.search(fen, cfg), new Promise((done) => setTimeout(done, 450))]);
      if (!alive(r) || over) return;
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
      closed = false; showAt = 0; counted = false;
      moves = []; cursor = 0; over = null; thinking = grading = false; hint = null; reviewing = null; error = null; saved = false;
      assisted = !!options.moves?.length; delta = null; ticked = -1; retry = null; resumed = false;
      const stored = keeps && !options.moves?.length ? Store.pref('current', null) : null;
      if (stored && LEVELS.some((l) => l.id === stored.level)) {
        ({ level, color, timeId, assisted } = stored);
        tc = Rating.parseTime(timeId);
        flip = color === 'b';
        resumed = true;
      }
      loading = true;
      for (const s of (resumed ? stored.moves : options.moves) || []) {
        if (!push(s)) break;
        if (options.mine && moves[moves.length - 1].by === color) moves[moves.length - 1].real = true;
        if (resumed) moves[moves.length - 1].left = stored.left[moves.length - 1];
      }
      loading = false;
      turnAt = Date.now();
      if (!analysis && !online && !resumed) Sound.play('start');
      render();
      if (online) join();
      else if (bot) reply(r).catch(failed);
      else if (custom) analyse(startFen).then(() => { if (alive(r)) render(); }).catch(() => {}); // العداد بيبلّش من تقييم الوضعية نفسها
    }

    // ---- أونلاين ----
    let flagged = null;
    const publish = (flag) => {
      if (flag === 'w' || flag === 'b') flagged = flag;
      room.send(color, { moves: moves.map((m) => m.uci), times: moves.map((m) => m.left), resigned: !!over?.resigned, flagged,
        draw: drawOffer, rematch, name: Store.pref('name', ''), rating: Rating.mine().value, avatar: root.Profile.myAvatar(), at: Date.now() });
    };
    const opponentHere = () => Date.now() - seen < 25000;
    function receive(side, state, live) {
      if (!UI.alive(token) || !Array.isArray(state?.moves)) return;
      const theirs = side !== color;
      let changed = false;
      // الرسالة المحفوظة بتقول إنه دخل، بس مش إنه لسا هون
      if (theirs) { changed = !joined || (live && !opponentHere()); joined = true; if (live) seen = Date.now(); }
      if (theirs) {
        const name = typeof state.name === 'string' ? state.name.slice(0, 16) : '';
        const rating = Number.isFinite(state.rating) ? Math.min(3500, Math.max(100, Math.round(state.rating))) : 800;
        const avatar = root.Profile.avatarOf(state.avatar);
        if (name !== rival.name || rating !== rival.rating || avatar?.piece !== rival.avatar?.piece || avatar?.tone !== rival.avatar?.tone) { rival = { name, rating, avatar }; changed = true; }
        const offer = Number.isInteger(state.draw) ? state.draw : null;
        if (offer !== theirDraw) { theirDraw = offer; changed = true; }
        if (!!state.rematch !== theirRematch) { theirRematch = !!state.rematch; changed = true; }
      }
      // النقلات الجديدة بس إذا بتكمّل على اللي عندي
      if (state.moves.length > moves.length && moves.every((m, k) => m.uci === state.moves[k])) {
        loading = state.moves.length > moves.length + 1;
        cursor = moves.length;
        for (const uci of state.moves.slice(moves.length)) {
          if (!push(uci)) break;
          const left = state.times?.[moves.length - 1];
          if (Number.isFinite(left)) moves[moves.length - 1].left = left;
        }
        loading = false;
        // بعد تحديث الصفحة منكمّل الساعة من وين ما كانت
        const turn = Store.pref('turn', null);
        turnAt = turn?.code === online.code && turn.ply === moves.length ? turn.at : Date.now();
        changed = true;
      }
      const otherSide = color === 'w' ? 'b' : 'w';
      if (state.resigned && !over) {
        finish({ type: 'mate', winner: theirs ? color : otherSide, resigned: true });
        changed = true;
      }
      if ((state.flagged === 'w' || state.flagged === 'b') && !over) {
        timeout(state.flagged);
        changed = true;
      }
      if (!over && drawOffer === moves.length && theirDraw === moves.length) {
        finish({ type: 'draw', reason: 'بالاتفاق' });
        changed = true;
      }
      if (rematch && theirRematch) return nextRoom();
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
    // المباراة التانية: غرفة جديدة متفق عليها وتبديل ألوان
    function nextRoom() { location.hash = `#online-${Online.nextCode(online.code)}-${color === 'w' ? 'b' : 'w'}-${timeId}`; }
    function offerRematch() {
      rematch = true;
      publish();
      if (theirRematch) return nextRoom();
      render();
    }
    function offerDraw() {
      drawOffer = moves.length;
      publish();
      if (theirDraw === moves.length) finish({ type: 'draw', reason: 'بالاتفاق' });
      render();
    }
    function invite() {
      const url = `${location.href.split('#')[0]}#online-${online.code}-${color === 'w' ? 'b' : 'w'}-${timeId}`;
      const label = Rating.TIMES.find(([id]) => id === timeId)?.[1];
      const whatsapp = `https://wa.me/?text=${encodeURIComponent('تعال العب شطرنج: ' + url)}`;
      const copy = () => navigator.clipboard?.writeText(url).then(() => { copied = true; render(); });
      const share = () => (navigator.share ? navigator.share({ title: 'تعال العب شطرنج', url }).catch(() => {}) : copy());
      return h('div', { class: 'invite card-over' },
        h('strong', {}, 'ابعت هالرابط لصاحبك'),
        h('small', {}, `إنت ${color === 'w' ? 'أبيض' : 'أسود'}، الوقت: ${label}`),
        h('input', { type: 'text', readonly: true, dir: 'ltr', value: url, 'aria-label': 'رابط الدعوة', onfocus: (e) => e.target.select() }),
        h('div', { class: 'row' }, btn(copied ? 'انتسخ ✓' : 'انسخ الرابط', copy, 'btn primary'), h('a', { class: 'btn', href: whatsapp, target: '_blank', rel: 'noopener' }, 'واتساب'), navigator.share && btn('شارك', share)));
    }

    function undo() {
      const r = ++run;
      assisted = true; turnAt = Date.now();
      thinking = grading = false; over = null; hint = null; reviewing = null;
      do { moves.pop(); } while (moves.length && positionAt(moves.length).turn !== color);
      cursor = moves.length;
      keep();
      render();
      if (!analysis) reply(r).catch(failed);
    }

    async function showHint() {
      const fen = fenAt(cursor), r = run;
      assisted = true;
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
      reviewing = 0; thinking = grading = false; retry = null; render();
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

    const go = (n) => { retry = null; cursor = Math.max(0, Math.min(moves.length, n)); hint = null; render(); };
    const onKey = (e) => {
      if (!UI.alive(token)) return document.removeEventListener('keydown', onKey);
      if (e.target.closest('input, select, textarea')) return;
      // بالعربي السهم اليمين بيرجع لورا، بس سجل النقلات من اليسار لليمين متل الرقعة
      if (e.key === 'ArrowLeft') go(cursor - 1);
      if (e.key === 'ArrowRight') go(cursor + 1);
    };
    document.addEventListener('keydown', onKey);

    // تقرير المباراة: دقة كل لاعب، منحنى التقييم، توزيع النقلات، وأهم اللحظات
    function summary() {
      if (!moves.length || moves.some((m) => !m.review)) return null;
      const SVG = 'http://www.w3.org/2000/svg';
      const by = (c) => moves.filter((m) => m.by === c);
      const nameOf = (c) => {
        if (analysis) return c === 'w' ? 'الأبيض' : 'الأسود';
        if (c === color) return Store.pref('name', '') || 'إنت';
        return online ? rival.name || 'صاحبك' : LEVELS.find((l) => l.id === level).name;
      };
      // الانتقال لنقلة، وعلى الموبايل منطلع للرقعة حتى تشوفها
      const show = (k) => {
        go(k + 1);
        if (root.innerWidth <= 600) host.scrollIntoView({ behavior: 'smooth', block: 'center' });
      };
      const score = (c) => {
        const acc = Coach.accuracy(by(c).map((m) => m.review.drop));
        const tone = acc == null ? 'var(--muted)' : acc >= 85 ? '#4caf50' : acc >= 65 ? '#f0b52e' : '#e0662f';
        return h('div', { class: 'score' },
          h('div', { class: 'ring', style: `--p:${acc ?? 0};--tone:${tone}` }, h('b', {}, acc ?? '-')),
          h('strong', {}, h('i', { class: 'side-dot ' + c, 'aria-hidden': 'true' }), nameOf(c)),
          h('small', {}, 'الدقة من 100'));
      };

      const first = custom && cache.get(startFen);
      const points = [first ? Coach.winChance(first.cp) : 0.5].concat(moves.map((m) => { const s = cache.get(m.after); return s ? Coach.winChance(s.cp) : 0.5; }));
      const n = moves.length;
      const graph = document.createElementNS(SVG, 'svg');
      graph.setAttribute('viewBox', `0 0 ${n} 1`);
      graph.setAttribute('preserveAspectRatio', 'none');
      const area = document.createElementNS(SVG, 'polygon');
      area.setAttribute('points', `0,1 ${points.map((p, k) => `${k},${1 - p}`).join(' ')} ${n},1`);
      graph.append(area);
      graph.addEventListener('click', (e) => {
        const box = graph.getBoundingClientRect();
        go(Math.round(((e.clientX - box.left) / box.width) * n));
      });
      const KEY = ['brilliant', 'great', 'miss', 'mistake', 'blunder'];
      const moments = moves.map((m, k) => ({ m, k })).filter(({ m }) => KEY.includes(m.review.grade));
      const title = (m, k) => `${Math.floor(k / 2) + 1}${k % 2 ? '...' : '.'} ${m.san}`;
      const chart = h('div', { class: 'chart', dir: 'ltr' }, graph,
        h('i', { class: 'now', style: `left:${(cursor / n) * 100}%` }),
        moments.map(({ m, k }) => h('button', {
          type: 'button', class: 'dot', 'aria-label': `${title(m, k)}، ${Coach.GRADES[m.review.grade].label}`,
          style: `--grade:${Coach.GRADES[m.review.grade].color};left:${((k + 1) / n) * 100}%;top:${(1 - points[k + 1]) * 100}%`, onclick: () => show(k),
        })));

      // كبسة على العدد بتاخدك على النقلة الجاية من هالنوع
      const count = (c, key) => {
        const list = moves.map((m, k) => ({ m, k })).filter(({ m }) => m.by === c && m.review.grade === key);
        const next = list.find(({ k }) => k >= cursor) || list[0];
        return h('button', { type: 'button', class: 'count', disabled: !list.length, onclick: () => show(next.k) }, list.length);
      };
      const breakdown = h('div', { class: 'breakdown' }, Object.entries(Coach.GRADES)
        .filter(([key]) => moves.some((m) => m.review.grade === key))
        .map(([key, g]) => h('div', { class: 'kind', style: `--grade:${g.color}` },
          count('w', key), h('span', {}, h('b', { class: 'mark' }, g.mark), g.label), count('b', key))));

      const better = (m) => {
        if (!['miss', 'mistake', 'blunder'].includes(m.review.grade) || !m.review.best) return null;
        const chess = new Chess(m.fen), found = chess.find(m.review.best);
        return found ? h('small', {}, 'الأحسن: ', san(chess.san(found))) : null;
      };
      return h('div', { class: 'summary' },
        h('div', { class: 'scores' }, score('w'), score('b')),
        chart,
        breakdown,
        h('div', { class: 'moments' }, h('h2', {}, 'أهم اللحظات'),
          moments.length ? moments.map(({ m, k }) => {
            const g = Coach.GRADES[m.review.grade];
            return h('button', { type: 'button', class: 'moment' + (cursor === k + 1 ? ' on' : ''), style: `--grade:${g.color}`, onclick: () => show(k) },
              h('b', { class: 'mark' }, g.mark),
              h('span', { class: 'what' }, h('bdi', { dir: 'ltr' }, title(m, k)), h('small', {}, `${g.label}، ${nameOf(m.by)}`)),
              better(m));
          }) : h('p', {}, 'ما في أغلاط كبيرة ولا نقلات مذهلة بهالمباراة.')));
    }

    const restart = () => { options.moves = []; Store.setPref('current', null); start(); };
    const resign = () => {
      if (!resignArmed) {
        resignArmed = true; render();
        setTimeout(() => { resignArmed = false; if (UI.alive(token)) render(); }, 3000);
        return;
      }
      resignArmed = false; run++; thinking = grading = false; retry = null;
      finish({ type: 'mate', winner: color === 'w' ? 'b' : 'w', resigned: true });
      if (online) publish();
      keep();
      render();
    };

    function player(el, side, position) {
      const { count, diff } = material(position);
      const other = side === 'w' ? 'b' : 'w';
      const mine = !analysis && side === color;
      const robot = bot && !mine ? LEVELS.find((l) => l.id === level) : null;
      const name = analysis ? (side === 'w' ? 'الأبيض' : 'الأسود') : mine ? Store.pref('name', '') || 'إنت' : online ? rival.name || 'صاحبك' : robot.name;
      const rating = analysis ? null : mine ? Rating.mine().value : online ? (joined ? rival.rating : null) : robot.elo;
      const note = online && !mine ? (opponentHere() ? 'متصل' : 'مش متصل') : '';
      const taken = Object.keys(FULL).flatMap((t) => Array(Math.max(0, FULL[t] - (count[other][t] || 0))).fill(other === 'w' ? t.toUpperCase() : t));
      const lead = side === 'w' ? diff : -diff;
      const turn = !over && !position.result() && position.turn === side;
      const face = mine ? root.Profile.myAvatar() : online && !analysis ? rival.avatar : null;
      el.className = 'player' + (turn ? ' turn' : '');
      fill(el,
        face ? root.Profile.avatar(face) : h('span', { class: 'avatar ' + side, 'data-bot': robot?.id, 'aria-hidden': 'true' }, root.pieceIcon(robot ? robot.piece : side === 'w' ? 'K' : 'k')),
        h('span', { class: 'who' }, h('strong', {}, name, rating != null ? h('em', {}, rating) : null), note ? h('small', {}, note) : null),
        h('span', { class: 'taken', dir: 'ltr', 'aria-label': lead > 0 ? `متقدّم بـ ${lead}` : null }, taken.map((p) => root.pieceIcon(p)), lead > 0 ? h('b', {}, `+${lead}`) : null),
        turn && thinking && !mine && !analysis ? h('span', { class: 'dots', 'aria-label': 'عم يفكر' }, h('i', {}), h('i', {}), h('i', {})) : null,
        analysis ? null : clocks[side]);
    }

    function gameOver() {
      const show = !analysis && over && !closed && Date.now() >= showAt && cursor === moves.length && reviewing === null && moves.some((m) => !m.review);
      // بانتظار الخصم: الرابط فوق الرقعة حتى يبين على كل الشاشات
      const waiting = !!online && !joined && !over;
      result.hidden = !show && !waiting;
      if (waiting) {
        if (!result.querySelector('.invite')) fill(result, invite());
        else result.querySelector('.invite .btn').textContent = copied ? 'انتسخ ✓' : 'انسخ الرابط';
        return;
      }
      if (!show) return;
      const score = h('b', {}, Rating.mine().value);
      if (delta && !counted) { counted = true; UI.count(score, Rating.mine().value - delta, Rating.mine().value); }
      const title = { win: 'ربحت!', loss: 'خسرت', draw: 'تعادل' }[over.key];
      // مين لعب مع مين، والنتيجة بينكم
      const robot = bot ? LEVELS.find((l) => l.id === level) : null;
      const who = (side, name, piece, id, face) => h('div', { class: 'who-end' }, h('span', { class: 'face', 'data-bot': id, 'data-tone': face?.tone, 'aria-hidden': 'true' }, root.pieceIcon(face ? face.piece : id || side === 'w' ? piece : piece.toLowerCase())), h('span', {}, name));
      const points = { win: ['1', '0'], loss: ['0', '1'], draw: ['½', '½'] }[over.key];
      const versus = h('div', { class: 'versus' },
        who(color, Store.pref('name', '') || 'إنت', 'K', null, root.Profile.myAvatar()),
        h('b', { dir: 'ltr', 'aria-label': title }, `${points[1]} - ${points[0]}`),
        who(color === 'w' ? 'b' : 'w', online ? rival.name || 'صاحبك' : robot.name, robot?.piece || 'K', robot?.id, online ? rival.avatar : null));
      fill(result, h('div', { class: 'card-over ' + over.key },
        h('h2', {}, title), h('p', {}, over.text), versus,
        delta != null && h('p', { class: 'rating-change' }, 'تقييمك ', score, ' ', h('bdi', { dir: 'ltr', class: delta >= 0 ? 'good' : 'bad' }, delta >= 0 ? `+${delta}` : delta)),
        delta == null && assisted && h('p', {}, 'استعملت تلميح أو تراجع، فالتقييم ما تغيّر.'),
        online && theirRematch && !rematch && h('p', { class: 'good' }, 'خصمك بدّو مباراة تانية.'),
        btn('حلّل المباراة', review, 'btn primary big wide'),
        h('div', { class: 'row' },
          online ? btn(rematch ? 'بانتظاره…' : 'مباراة تانية', offerRematch, 'btn', { disabled: rematch }) : btn('مباراة جديدة', restart)),
        h('div', { class: 'end-links' }, bot && !custom && h('a', { class: 'link', href: '#play' }, 'غيّر الخصم'),
          btn('شوف الرقعة', () => { closed = true; render(); }, 'link'))));
    }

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
      const position = retry?.done || positionAt(cursor);
      const current = retry ? null : moves[cursor - 1];
      const rv = current?.review;
      const atEnd = cursor === moves.length;
      const arrows = hint ? [hint] : [];
      const myTurn = retry ? !retry.done : !thinking && !grading && reviewing === null && (analysis ? !position.result() : !over && atEnd && position.turn === color && (!online || (linked && joined)));
      board.set(position, {
        flip,
        last: retry ? retry.last || [] : current ? [current.from, current.to] : [],
        arrows: arrows.map((a) => a.slice(0, 4)),
        interactive: myTurn,
        badge: rv ? Object.assign({ square: current.to }, Coach.GRADES[rv.grade]) : null,
      });
      const known = cache.get(fenAt(cursor));
      if (!online && (known || cursor === 0)) bar.set(known, flip);
      player(topBar, flip ? 'w' : 'b', position);
      player(bottomBar, flip ? 'b' : 'w', position);
      drawClocks();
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
        h('div', { class: 'panel-head' }, h('h1', {}, options.title || (analysis ? 'لوحة التحليل' : `ضد ${LEVELS.find((l) => l.id === level).name}`)),
          bot && !custom && h('a', { class: 'btn', href: '#play' }, 'غيّر الخصم')),
        h('div', { class: 'feed' },
          retry && h('div', { class: 'offer retry', role: 'status' }, h('p', { class: retry.done ? 'good' : '' }, retry.message),
            h('div', { class: 'row' }, !retry.done && btn('ورجيني', () => { hint = retry.best; render(); }), btn(retry.done ? 'رجوع للمباراة' : 'إلغاء', stopRetry))),
          resumed && !over && h('p', { class: 'muted' }, 'كمّلنا مباراتك من وين ما وقفت.'),
          !retry && shownReview && (analysis || over) && shown === current && reviewing === null && shownReview.best && ['inaccuracy', 'miss', 'mistake', 'blunder'].includes(shownReview.grade)
            && btn('جرّب لاقي النقلة الأحسن', startRetry, 'btn primary wide'),
          online && !over && theirDraw === moves.length && drawOffer !== moves.length && h('div', { class: 'offer' }, h('p', {}, 'خصمك عرض تعادل.'), btn('اقبل التعادل', offerDraw, 'btn primary')),
          h('p', { class: 'status' + (over?.key === 'loss' || error ? ' bad' : over ? ' good' : ''), 'aria-live': 'polite' }, status),
          reviewing !== null && h('progress', { value: reviewing, max: 1, 'aria-label': 'تقدّم التحليل' }),
          replyNote,
          !retry && shownReview && (analysis || online || coach || !atEnd) && gradeCard(shown, shownReview),
          !retry && shownReview?.grade === 'brilliant' && (analysis || shown.by === color) && btn('اعمل بطاقة لهالنقلة', () => root.Moments.card(shown), 'btn primary wide'),
          (analysis || over) && moves.length > 0 && reviewing === null && moves.some((m) => !m.review) && btn('حلّل المباراة', review, 'btn primary wide'),
          summary(),
          moveList(),
          analysis && !moves.length && h('a', { class: 'btn wide', href: '#setup' }, 'رتّب الأحجار على كيفك')),
        h('div', { class: 'dock' },
          h('div', { class: 'stepper', dir: 'ltr' },
            stepper(cursor, moves.length, go)),
          h('div', { class: 'tools' },
            (!online || over) && tool('hint', 'تلميح', showHint, { disabled: !myTurn }),
            bot && tool('undo', 'تراجع', undo, { disabled: !moves.some((m) => m.by === color) || reviewing !== null }),
            tool('flip', 'اقلب', () => { flip = !flip; render(); }),
            online && !over && moves.length > 1 && tool('draw', drawOffer === moves.length ? 'انعرض' : 'تعادل', offerDraw, { disabled: drawOffer === moves.length || !joined }),
            tool(Sound.on() ? 'sound' : 'mute', 'الصوت', () => { Sound.toggle(); Sound.play('move'); render(); }, { 'aria-pressed': String(Sound.on()) }),
            !analysis && !over && moves.length > 1 && tool('flag', resignArmed ? 'أكيد؟' : 'استسلم', resign),
            tool('plus', analysis ? 'من الأول' : 'جديدة', online ? () => { location.hash = '#online'; } : bot && !custom ? () => { location.hash = '#play'; } : restart))),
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

  // شاشة الاختيار: الخصم والوقت واللون، وبعدها بتفوت على المباراة
  function pick() {
    let level = Store.pref('level', '2'), timeId = Store.pref('time', '10_0'), choice = Store.pref('color', 'w');
    const host = h('div', { class: 'pickpage' });
    const nameOf = (id) => (LEVELS.find((l) => l.id === id) || LEVELS[1]).name;
    const segment = (label, value, list, onpick) => h('div', { class: 'field' }, h('span', {}, label),
      h('div', { class: 'seg', role: 'group', 'aria-label': label }, list.map(([v, t]) => btn(t, () => onpick(v), '', { 'aria-pressed': String(v === value) }))));
    function render(entering) {
      const saved = Store.pref('current', null);
      const bot = LEVELS.find((l) => l.id === level) || LEVELS[1];
      host.dataset.bot = bot.id;
      fill(host,
        h('section', { class: 'arena' + (entering ? ' enter' : '') },
          saved && h('div', { class: 'resume' }, h('p', {}, `عندك مباراة ما خلصت ضد ${nameOf(saved.level)}.`), h('a', { class: 'btn primary', href: '#play-game' }, 'كمّلها')),
          h('h1', { class: 'arena-title' }, 'اختار خصمك'),
          h('div', { class: 'rival', 'aria-live': 'polite' },
            h('span', { class: 'rival-piece', 'aria-hidden': 'true' }, root.pieceIcon(bot.piece)),
            h('div', { class: 'rival-text' }, h('h2', {}, bot.name), h('p', {}, bot.about),
              h('p', { class: 'rival-elo' }, 'التقييم ', h('b', {}, bot.elo), ` تقريباً، وإنت ${Rating.mine().value}`))),
          h('div', { class: 'lineup', role: 'group', 'aria-label': 'الخصم' }, LEVELS.map((l) =>
            btn([h('span', { class: 'stand', 'aria-hidden': 'true' }, root.pieceIcon(l.piece)), h('strong', {}, l.name), h('small', {}, l.elo)],
              () => { if (level === l.id) return; level = l.id; Store.setPref('level', level); render(true); }, 'contender', { 'aria-pressed': String(l.id === level) })))),
        h('section', { class: 'options' },
          h('div', { class: 'choices' },
            segment('العب بـ', choice, [['w', 'الأبيض'], ['r', 'عشوائي'], ['b', 'الأسود']], (v) => { choice = v; Store.setPref('color', v); render(); }),
            h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: Store.pref('coach', true), onchange: (e) => Store.setPref('coach', e.target.checked) }), h('span', {}, 'المدرب بيقيّم كل نقلة'))),
          h('div', { class: 'startbar' },
            segment('الوقت', timeId, Rating.TIMES, (v) => { timeId = v; Store.setPref('time', v); render(); }),
            btn(`ابدأ ضد ${bot.name}`, () => { Store.setPref('current', null); location.hash = '#play-game'; }, 'btn primary big wide'))));
    }
    UI.main.replaceChildren(host);
    render();
  }

  root.Game = { game, pick, analyse, evalBar, stepper, tool, LEVELS };
})(this);

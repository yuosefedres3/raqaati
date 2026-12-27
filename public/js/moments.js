// اللحظات الحلوة: المشاركة، الاحتفال بالنقلة، بطاقتها للستوري، الأوسمة، والسباق ومكان البطل
(function (root) {
  'use strict';
  const { UI, Store, Challenge, Chess, Coach, Sound, createBoard } = root;
  const { h, fill, btn, san } = UI;
  const calm = () => root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const link = (hash) => (UI.pageUrl('') || 'https://raqaati.pages.dev/') + hash;

  // زر واتساب مباشر، وزر المشاركة العادي للباقي. words: نص، أو دالة بترجّع نص وقت الكبسة
  function shareRow(words, item) {
    const get = typeof words === 'function' ? words : () => words;
    const track = () => UI.track('share', { item_id: item });
    const other = btn(navigator.share ? 'شاركها بمكان تاني' : 'انسخ النتيجة', async () => {
      track();
      const text = get();
      try {
        if (navigator.share) return await navigator.share({ text });
        await navigator.clipboard.writeText(text);
        other.textContent = 'انتسخت ✓';
      } catch (e) { if (e.name !== 'AbortError') prompt('انسخ النتيجة:', text); }
    });
    return h('div', { class: 'row share-row' },
      h('a', { class: 'btn whatsapp', href: 'https://wa.me/?text=' + encodeURIComponent(get()), target: '_blank', rel: 'noopener', onclick: (e) => { track(); e.currentTarget.href = 'https://wa.me/?text=' + encodeURIComponent(get()); } }, 'ابعتها على واتساب'), other);
  }

  // ---------- المستوى والأوسمة ----------
  function facts() {
    const puzzles = Store.pref('puzzles', {});
    return {
      lessons: Store.done.size, allLessons: root.CATEGORIES.reduce((n, c) => n + c.lessons.length, 0), games: Store.games,
      puzzles: puzzles.total ?? (puzzles.seen || []).length, brilliants: Store.pref('brilliants', 0),
      answers: Store.pref('answers', []).length, run: root.Profile ? root.Profile.streaks(root.Profile.days(), Challenge.dayNumber(new Date())).best : 0,
      units: root.CATEGORIES.filter((c) => c.lessons.every((l) => l.more || Store.done.has(l.id))).map((c) => c.id),
      streak: Store.pref('daily', {}).best || 0, race: Store.pref('race', 0), hero: Math.max(0, ...Object.values(Store.pref('heroes', {}))),
    };
  }
  const medalIcon = (icon) => (/^[a-z]$/i.test(icon) ? root.pieceIcon(icon) : h('b', { dir: 'ltr' }, icon));
  // اللي انكسب بيضل، حتى إذا انمسحت المباراة من القائمة
  // شاشة الفوز بتجمع الجوايز عندها بدل الإشعارات
  let held = null;
  function collect(work) { held = []; try { work(); return held; } finally { held = null; } }
  function check() {
    const say = (...prize) => (held ? held.push(prize) : toast(...prize));
    const x = facts(), kept = Store.pref('medals', null), before = kept || { ids: [], rank: 0 };
    const fresh = Challenge.MEDALS.filter((m) => !before.ids.includes(m.id) && m.got(x));
    const at = Math.max(before.rank, Challenge.rank(x).at);
    if (!kept || fresh.length || at > before.rank) Store.setPref('medals', { ids: [...before.ids, ...fresh.map((m) => m.id)], rank: at });
    if (!kept && Store.done.size + Store.games.length > 1) return; // لاعب قديم: منسجّلهم بدون ما نغرقه إشعارات
    if (at > before.rank) say(root.pieceIcon(Challenge.RANKS[at].piece), `ترقّيت! صرت ${Challenge.RANKS[at].name}.`);
    fresh.forEach((m) => say(medalIcon(m.icon), `وسام جديد: ${m.name}`));
  }
  const shelf = h('div', { class: 'toasts', role: 'status' });
  document.body.append(shelf);
  function toast(icon, text) {
    const el = h('a', { class: 'toast', href: '#profile' }, h('span', { class: 'medal got', 'aria-hidden': 'true' }, icon), h('strong', {}, text));
    shelf.append(el);
    setTimeout(() => el.remove(), 6000);
  }
  function levelBlock() {
    const x = facts(), r = Challenge.rank(x), ids = Store.pref('medals', { ids: [] }).ids;
    const has = (m) => ids.includes(m.id) || m.got(x);
    return h('section', { class: 'level' },
      h('h2', {}, `مستواك: ${r.now.name}`),
      h('ol', { class: 'ranks' }, Challenge.RANKS.map((k, i) => h('li', { class: i === r.at ? 'now' : i < r.at ? 'past' : '', 'aria-current': i === r.at ? 'step' : null }, root.pieceIcon(k.piece), h('span', {}, k.name)))),
      r.next ? [h('progress', { value: r.part, max: 1, 'aria-label': 'تقدّمك للمستوى الجاي' }), h('p', { class: 'muted' }, `باقي ${r.left} نقطة لتصير ${r.next.name}. كل درس 10 نقاط، وكل لغز أو رد حفظته 3.`)] : h('p', {}, 'وصلت لأعلى مستوى. الرقعة إلك.'),
      h('h2', {}, `أوسمتك: ${Challenge.MEDALS.filter(has).length} من ${Challenge.MEDALS.length}`),
      h('ul', { class: 'medals' }, Challenge.MEDALS.map((m) => h('li', { class: has(m) ? 'got' : '' }, h('span', { class: 'medal' + (has(m) ? ' got' : ''), 'aria-hidden': 'true' }, medalIcon(m.icon)),
        h('strong', {}, m.name, has(m) && h('span', { class: 'sr' }, ' (كسبته)')), h('small', {}, m.how)))));
  }

  // ---------- الاحتفال ----------
  // حبّات بتطلع من مربع النقلة، وموجة ضو على الرقعة
  function celebrate(host, square, flip) {
    Sound.play('win');
    if (calm()) return;
    const i = Chess.squareIndex(square), v = flip ? 63 - i : i;
    const layer = h('div', { class: 'burst', 'aria-hidden': 'true', style: `--x:${(v % 8) * 12.5 + 6.25}%;--y:${Math.floor(v / 8) * 12.5 + 6.25}%` }, h('i', { class: 'ring' }));
    host.append(layer);
    const size = host.clientWidth;
    for (let k = 0; k < 22; k++) {
      const bit = h('i', { class: 'bit', style: `background:${['#12a7a0', '#e9b949', '#fff'][k % 3]}` });
      const angle = (k / 22) * Math.PI * 2 + Math.random() * 0.3, far = size * (0.16 + Math.random() * 0.24);
      layer.append(bit);
      bit.animate([{ transform: 'translate(0, 0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(angle) * far}px, ${Math.sin(angle) * far + size * 0.06}px) rotate(${Math.random() * 360}deg) scale(.4)`, opacity: 0 }],
        { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' });
    }
    setTimeout(() => layer.remove(), 1600);
  }

  // ---------- بطاقة النقلة ----------
  const load = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = src; });
  async function drawCard(canvas, move, name) {
    const W = 1080, H = 1920, side = 960, x0 = 60, y0 = 560, cell = side / 8;
    const flip = move.by === 'b', ctx = canvas.getContext('2d'), css = getComputedStyle(document.documentElement);
    canvas.width = W; canvas.height = H;
    await Promise.all(["700 150px 'Markazi Text'", "600 46px 'IBM Plex Sans Arabic'", "400 46px 'IBM Plex Sans Arabic'"].map((f) => document.fonts.load(f, 'نقلة a1').catch(() => {})));
    ctx.fillStyle = '#1f4a3a';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff0b';
    for (let r = 0; r < 11; r++) for (let c = 0; c < 6; c++) if ((r + c) % 2) ctx.fillRect(c * 180, r * 180, 180, 180);
    // الشعار من الصفحة نفسها
    const mark = document.querySelector('.wordmark path');
    if (mark) { ctx.save(); ctx.translate(W - 60 - 220, 70); ctx.scale(220 / 202, 220 / 202); ctx.translate(-198, -14); ctx.fillStyle = '#e9b949'; ctx.fill(new Path2D(mark.getAttribute('d'))); ctx.restore(); }
    ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff';
    ctx.font = "700 150px 'Markazi Text', serif";
    ctx.fillText('نقلة بريليانت', W - 60, 400);
    ctx.font = "400 46px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillStyle = '#d5e3da';
    ctx.fillText(name ? `لعبها ${name}` : 'لعبتها على رقعتي', W - 60, 485);
    const sprite = [...document.querySelector('.sprite').childNodes].map((n) => new XMLSerializer().serializeToString(n)).join('');
    const at = (i) => { const v = flip ? 63 - i : i; return [v % 8, Math.floor(v / 8)]; };
    const light = css.getPropertyValue('--light').trim(), dark = css.getPropertyValue('--dark').trim();
    let squares = '', pieces = '';
    for (let i = 0; i < 64; i++) squares += `<rect x="${i % 8 * 40}" y="${Math.floor(i / 8) * 40}" width="40" height="40" fill="${(i % 8 + Math.floor(i / 8)) % 2 ? dark : light}"/>`;
    for (const s of [move.from, move.to]) { const [f, r] = at(Chess.squareIndex(s)); squares += `<rect x="${f * 40}" y="${r * 40}" width="40" height="40" fill="#f7ec4a" fill-opacity=".5"/>`; }
    new Chess(move.after).board.forEach((p, i) => { if (!p) return; const [f, r] = at(i); pieces += `<use href="#${p === p.toUpperCase() ? 'w' : 'b'}${p.toLowerCase()}" x="${f * 40}" y="${r * 40}" width="40" height="40"/>`; });
    const board = await load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" viewBox="0 0 320 320">${sprite}${squares}${pieces}</svg>`));
    ctx.shadowColor = '#0008'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 24;
    ctx.fillRect(x0, y0, side, side);
    ctx.shadowColor = 'transparent';
    ctx.drawImage(board, x0, y0, side, side);
    const [f, r] = at(Chess.squareIndex(move.to));
    const bx = Math.min(x0 + side - 20, x0 + (f + 1) * cell - 8), by = Math.max(y0 + 20, y0 + r * cell + 8);
    ctx.fillStyle = '#12a7a0';
    ctx.beginPath(); ctx.arc(bx, by, 58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.direction = 'ltr';
    ctx.font = "600 62px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillText('!!', bx, by + 22);
    ctx.font = "600 88px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillStyle = '#e9b949';
    ctx.fillText(move.san, W / 2, 1660);
    ctx.fillStyle = '#d5e3da';
    ctx.font = "400 42px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillText(new URL(link('')).host, W / 2, 1800);
  }
  function card(move) {
    const canvas = h('canvas', { role: 'img', 'aria-label': `بطاقة نقلة بريليانت ${move.san}` });
    const note = h('p', { class: 'muted', role: 'status' });
    const name = h('input', { type: 'text', maxlength: 16, value: Store.pref('name', ''), placeholder: 'مثلاً: سامر', oninput: () => { Store.setPref('name', name.value.trim()); redraw(); } });
    let turn = Promise.resolve();
    const redraw = () => { turn = turn.then(() => drawCard(canvas, move, name.value.trim())).catch(() => { note.textContent = 'ما قدرت أرسم البطاقة على هالمتصفح.'; }); };
    const file = async () => { await turn; return new File([await new Promise((done) => canvas.toBlob(done, 'image/png'))], 'raqaati-brilliant.png', { type: 'image/png' }); };
    const save = async () => {
      UI.track('share', { item_id: 'brilliant-card' });
      const url = URL.createObjectURL(await file());
      h('a', { href: url, download: 'raqaati-brilliant.png' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    };
    const canShare = !!navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] });
    const send = async () => {
      UI.track('share', { item_id: 'brilliant-card' });
      try { await navigator.share({ files: [await file()] }); } catch (e) { if (e.name !== 'AbortError') note.textContent = 'ما زبطت المشاركة. نزّل الصورة وابعتها.'; }
    };
    const dialog = h('dialog', { class: 'moment-card', 'aria-label': 'بطاقة نقلتك' }, canvas,
      h('div', { class: 'moment-side' }, h('h2', {}, 'نقلتك صارت بطاقة'), h('p', {}, 'قياسها على قد الستوري. اكتب اسمك إذا بدك يطلع عليها.'),
        h('label', { class: 'pick' }, h('span', {}, 'اسمك'), name), note,
        h('div', { class: 'row' }, canShare && btn('شارك الصورة', send, 'btn primary'), btn('نزّل الصورة', save, canShare ? 'btn' : 'btn primary'), btn('سكّر', () => dialog.close()))));
    dialog.addEventListener('close', () => dialog.remove());
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    document.body.append(dialog);
    redraw();
    dialog.showModal();
  }

  // اسمك بيطلع لرفيقك جوا الرابط
  const nameField = () => h('label', { class: 'pick name-field' }, h('span', {}, 'اسمك، ليعرف مين تحدّاه'),
    h('input', { type: 'text', maxlength: 16, value: Store.pref('name', ''), placeholder: 'مثلاً: سامر', oninput: (e) => Store.setPref('name', e.target.value.trim()) }));

  // ---------- سباق الألغاز ----------
  async function race(id) {
    const token = UI.view, alive = () => UI.alive(token), { time, lives } = Challenge.RACE;
    const list = await root.Puzzles.list(token);
    if (!list || !alive()) return;
    const host = h('div', {}), panel = h('div', { class: 'panel race' });
    UI.main.replaceChildren(h('div', { class: 'stage game puzzle' }, h('div', { class: 'boardcol' }, host), panel));
    const clock = h('b', { class: 'race-clock', role: 'timer', dir: 'ltr' });
    let state = 'ready', chess = new Chess(), puzzle, at, side = 'w', last = [], solved, lost, used, end, run = 0, record, badge = null;
    // رابط من رفيقك بيفتح نفس ألغازه. وبعد الجولة منغيّر الرمز، حتى ما تنعاد نفس الألغاز
    let rival = Challenge.parseRace(id), seed = rival?.seed || Challenge.newSeed(), random, played, beat;
    const board = createBoard(host, onMove);
    const later = (ms, fn) => { const r = run; setTimeout(() => { if (alive() && r === run && state !== 'over') fn(); }, ms); };
    function begin() {
      solved = 0; lost = 0; used = new Set(); record = false; end = Date.now() + time;
      random = Challenge.seeded(seed);
      next();
    }
    function next() {
      puzzle = Challenge.raceNext(list, used, used.size, random);
      if (!puzzle) return finish();
      run++;
      used.add(puzzle.id);
      chess = new Chess(puzzle.fen);
      side = chess.turn === 'w' ? 'b' : 'w';
      at = 0; last = []; badge = null; state = 'wait';
      render();
      later(350, reply);
    }
    function reply() {
      const m = chess.move(puzzle.moves[at++]);
      last = [m.from, m.to]; state = 'solve'; badge = null;
      render();
    }
    function onMove(input) {
      if (state !== 'solve') return;
      const wanted = puzzle.moves[at], m = chess.move(input);
      if (!m) return;
      last = [m.from, m.to]; at++; state = 'wait';
      const mate = chess.result()?.type === 'mate', right = m.uci === wanted || mate;
      badge = { square: m.to, mark: right ? '✓' : '✕', color: right ? '#1d7a3e' : '#d3362d', label: right ? 'صح' : 'غلط' };
      if (!right) {
        lost++;
        Sound.play('tick');
        render();
        board.shake();
        return later(700, lost >= lives ? finish : next);
      }
      if (!mate && at < puzzle.moves.length) { render(); return later(350, reply); }
      solved++;
      render();
      later(300, next);
    }
    function finish() {
      if (state === 'over') return;
      state = 'over'; run++;
      record = solved > Store.pref('race', 0);
      if (record) Store.setPref('race', solved);
      played = seed; seed = Challenge.newSeed();
      beat = rival; rival = null;
      if (solved) root.Profile.touch();
      UI.track('race_done', { score: solved });
      Sound.play('win');
      render();
      check();
    }
    const timer = setInterval(() => {
      if (!alive()) return clearInterval(timer);
      if (state === 'ready' || state === 'over') return;
      const left = end - Date.now();
      showClock(left);
      if (left <= 0) finish();
    }, 100);
    function showClock(left) {
      const s = Math.max(0, Math.ceil(left / 1000));
      clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      clock.classList.toggle('low', s <= 20);
    }
    function render() {
      if (!alive()) return;
      board.set(chess, { flip: side === 'b', last, interactive: state === 'solve', badge });
      const best = Store.pref('race', 0), live = state === 'wait' || state === 'solve';
      fill(panel, h('h1', {}, 'سباق الألغاز'), !live && root.Puzzles.tabs('race'),
        live && [h('div', { class: 'race-top' }, clock, h('span', { class: 'race-score' }, h('b', {}, solved), ' محلول'),
          h('span', { class: 'lives', role: 'img', 'aria-label': `باقي ${lives - lost} من ${lives} فرص` }, Array.from({ length: lives }, (_, i) => h('i', { class: i < lives - lost ? '' : 'gone' }, root.pieceIcon('K'))))),
          h('p', { class: 'turnline' }, `إنت ${side === 'w' ? 'الأبيض' : 'الأسود'}. لاقي أحسن نقلة.`)],
        state === 'ready' && [rival && h('p', { class: 'rival-call' }, h('strong', {}, `${rival.name} عم يتحدّاك!`), h('span', {}, `حلّ ${Challenge.puzzles(rival.score)}. إلك نفس الألغاز وبنفس الترتيب.`)), h('p', {}, 'تلات دقايق، وكم لغز بتقدر تحل؟ بيبلّشوا سهلين وبيصعبوا. ومعك تلات غلطات بس.'), best > 0 && h('p', { class: 'muted' }, `أحسن نتيجة إلك: ${Challenge.puzzles(best)}.`), btn('ابدأ السباق', begin, 'btn primary big wide')],
        state === 'over' && [h('p', { class: 'race-end', role: 'status' }, h('b', {}, solved), h('span', {}, record ? 'رقم جديد إلك!' : `أحسن نتيجة إلك: ${best}`)),
          beat && h('p', { class: 'rival-call' }, h('strong', {}, solved > beat.score ? `غلبت ${beat.name}!` : solved === beat.score ? `تعادلت مع ${beat.name}.` : `${beat.name} غلبك هالمرة.`), h('span', { dir: 'rtl' }, `إنت ${solved}، ${beat.name} ${beat.score}`)),
          h('p', {}, lost >= lives ? 'خلصت الفرص التلاتة.' : 'خلص الوقت.'), btn('سباق جديد', begin, 'btn primary big wide'), solved > 0 && [
            h('h2', {}, 'تحدّى رفيقك بنفس الألغاز'), nameField(),
            shareRow(() => Challenge.raceText(solved, link(Challenge.raceHash(played, solved, Store.pref('name', '')))), 'race')]]);
    }
    showClock(time);
    render();
  }

  // ---------- العب مكان البطل ----------
  function heroes(id) {
    const hero = Challenge.HEROES.find((x) => x.id === id), scores = Store.pref('heroes', {});
    if (hero) return champion(hero);
    fill(UI.main, h('div', { class: 'narrow' }, h('header', { class: 'page-head' }, h('h1', {}, 'العب مكان البطل'),
      h('p', {}, 'مباراة مشهورة بتوقف قبل كل نقلة: شو كنت بتلعب إنت؟ إذا حزرت نقلة البطل بتاخد 3 نقاط، وإذا لقيت غيرها منيحة بتاخد كمان.')),
    h('ul', { class: 'rows' }, Challenge.HEROES.map((x) => h('li', {}, h('a', { href: `#champion-${x.id}` }, UI.icon(x.piece),
      h('span', { class: 'row-text' }, h('strong', {}, x.name), h('span', {}, x.about)), scores[x.id] != null && h('b', {}, scores[x.id])))))));
  }
  async function champion(hero) {
    const token = UI.view, alive = () => UI.alive(token);
    fill(UI.main, h('p', {}, 'عم حمّل المباراة…'));
    let moves;
    try {
      const res = await fetch('data/stories.json');
      if (!res.ok) throw new Error(res.status);
      moves = (await res.json()).find((s) => s.id === hero.id).moves.split(' ');
    } catch { if (alive()) fill(UI.main, h('p', { class: 'bad' }, 'ما قدرت حمّل المباراة. حدّث الصفحة.')); return; }
    if (!alive()) return;
    const host = h('div', {}), panel = h('div', { class: 'panel' });
    UI.main.replaceChildren(h('div', { class: 'stage game puzzle' }, h('div', { class: 'boardcol' }, host), panel));
    const board = createBoard(host, onMove), total = Challenge.guesses(hero);
    let at = hero.from, points = 0, round = 1, state = 'guess', shown = null, last = [], badge = null, message = null, arrows = [];
    const position = (n) => { const c = new Chess(); let m = null; for (const x of moves.slice(0, n)) m = c.move(x); return { c, m }; };
    const settle = (n) => { const { c, m } = position(n); shown = c; last = m ? [m.from, m.to] : []; badge = null; arrows = []; };
    async function onMove(input) {
      if (state !== 'guess') return;
      const before = position(at).c, fen = before.fen(), real = new Chess(fen).move(moves[at]);
      const m = before.move(input);
      if (!m) return;
      shown = before; last = [m.from, m.to];
      let grade = 'same';
      if (m.uci !== real.uci) {
        state = 'think'; message = ['', 'عم شوف نقلتك…'];
        render();
        try {
          const [a, b] = [await root.Game.analyse(fen), await root.Game.analyse(before.fen())];
          grade = Coach.classify({ fen, uci: m.uci, before: a, after: b, book: false });
        } catch { grade = null; }
        if (!alive()) return;
      }
      const got = Challenge.POINTS[grade] || 0, g = Coach.GRADES[grade];
      points += got;
      badge = grade === 'same' ? { square: m.to, mark: '★', color: '#e9b949', label: 'متل البطل' } : g && Object.assign({ square: m.to }, g);
      state = 'told';
      const why = Coach.ideas(fen, real.uci).join(' ') || Coach.describe(fen, real.uci) + '.';
      message = [got === 3 ? 'good' : got ? '' : 'bad', grade === 'same' ? [`متل ${hero.name} بالضبط! `, h('b', {}, '+3')] : [g ? `${g.label}. ` : '', h('b', {}, `+${got}`), ` ${hero.name} لعب `, san(real.san), '.'], why];
      if (grade === 'same') celebrate(host, m.to, hero.side === 'b');
      else { Sound.play('move'); arrows = []; }
      render();
    }
    function next() {
      at += 2; round++;
      if (at >= hero.to || at >= moves.length) return finish();
      settle(at);
      state = 'guess'; message = null;
      render();
    }
    function finish() {
      state = 'over';
      settle(Math.min(hero.to, moves.length));
      const score = Challenge.percent(points, hero), all = Store.pref('heroes', {});
      if (score > (all[hero.id] ?? -1)) Store.setPref('heroes', Object.assign({}, all, { [hero.id]: score }));
      root.Profile.touch();
      UI.track('champion_done', { item_id: hero.id, score });
      render();
      check();
    }
    function render() {
      if (!alive()) return;
      board.set(shown, { flip: hero.side === 'b', last, interactive: state === 'guess', badge, arrows });
      const score = Challenge.percent(points, hero);
      fill(panel, h('p', { class: 'crumb' }, h('a', { href: '#champion' }, 'كل الأبطال')), h('h1', {}, `مكان ${hero.name}`),
        state !== 'over' && h('div', { class: 'champ-top' }, h('progress', { value: round - 1, max: total, 'aria-label': 'تقدّمك بالمباراة' }), h('span', {}, `نقلة ${round} من ${total}`), h('b', {}, `نقاطك: ${points}`)),
        state === 'guess' && h('p', { class: 'turnline' }, `إنت ${hero.name}، ومعك ${hero.side === 'w' ? 'الأبيض' : 'الأسود'}. شو بتلعب؟`),
        message && state !== 'over' && h('p', { class: 'status ' + message[0], 'aria-live': 'polite' }, message[1]),
        message?.[2] && state === 'told' && h('p', {}, message[2]),
        state === 'told' && [btn(round >= total ? 'شوف نتيجتك' : 'النقلة الجاية', next, 'btn primary big wide'),
          badge && badge.mark !== '★' && btn('ورجيني نقلة البطل', () => { settle(at + 1); render(); })],
        state === 'over' && [h('p', { class: 'race-end', role: 'status' }, h('b', {}, score), h('span', {}, 'من 100')),
          h('p', {}, score >= 60 ? `بتفكّر متل ${hero.name}!` : score >= 30 ? 'منيح! هدول نقلات صعبة حتى على لاعبين النوادي.' : 'هاي من أصعب المباريات. شوف القصة، وارجع جرّب.'),
          shareRow(Challenge.heroText(hero, score, link(`#champion-${hero.id}`)), `champion-${hero.id}`),
          h('div', { class: 'row' }, btn('جرّب مرة تانية', () => { at = hero.from; points = 0; round = 1; state = 'guess'; message = null; settle(at); render(); }), h('a', { class: 'btn', href: `#story-${hero.id}` }, 'شوف المباراة كاملة'))]);
    }
    settle(at);
    render();
  }

  root.Moments = { shareRow, link, facts, check, collect, levelBlock, celebrate, card, race, heroes };
})(this);

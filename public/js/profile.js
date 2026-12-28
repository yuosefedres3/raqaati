// بروفايل اللاعب: اسمه وصورته، تقييماته مع الوقت، نشاطه، نتائجه وافتتاحياته. كلشي محفوظ على جهازه، وبحسابه إذا دخل
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const DAY = 86400000, RESULTS = ['win', 'draw', 'loss'];
  const TONES = [['green', 'أخضر'], ['blue', 'أزرق'], ['indigo', 'نيلي'], ['wine', 'خمري'], ['rust', 'نحاسي'], ['gold', 'ذهبي'], ['ink', 'أسود']];
  const PIECES = [['P', 'بيدق'], ['N', 'حصان'], ['B', 'فيل'], ['R', 'قلعة'], ['Q', 'وزير'], ['K', 'ملك']];

  // الصورة ممكن توصل من رفيقك أونلاين، فمنقبل بس اللي منعرفه
  const avatarOf = (x) => (PIECES.some(([p]) => p === x?.piece) && TONES.some(([t]) => t === x?.tone) ? { piece: x.piece, tone: x.tone } : null);

  // ---------- النتائج: by = { رقم الخصم: [ربح، تعادل، خسارة] } و best أقوى خصم غلبته ----------
  function addGame(record, game, elo) {
    const next = { by: Object.assign({}, record?.by), best: record?.best || null };
    const at = RESULTS.indexOf(game.result);
    if (at < 0) return next;
    const row = (next.by[game.level] || [0, 0, 0]).slice();
    row[at]++;
    next.by[game.level] = row;
    if (at === 0 && elo && elo > (next.best?.elo || 0)) next.best = { elo, level: game.level, name: game.rival?.name || '' };
    return next;
  }
  function totals(record) {
    const [win, draw, loss] = Object.values(record?.by || {}).reduce((sum, row) => sum.map((n, i) => n + row[i]), [0, 0, 0]);
    return { win, draw, loss, games: win + draw + loss };
  }

  // ---------- التقييم مع الوقت: [[وقت، تقييم], …] ----------
  // قبل ما نبلّش نسجّل: منرجع لورا من التقييم الحالي بفرق كل مباراة (الأحدث أول)
  function rewind(value, games) {
    const points = [[games.length ? Date.parse(games[0].played_at) : 0, value]];
    games.filter((g) => g.delta != null).forEach((g, i, all) => {
      value -= g.delta;
      points.unshift([Date.parse(all[i + 1]?.played_at || g.played_at), value]);
    });
    return points;
  }
  const addPoint = (points, value, now) => points.concat([[now, value]]).slice(-500);

  // ---------- النشاط: days = { رقم اليوم: كم شغلة خلّص } ----------
  function addDay(days, day, n = 1) {
    const all = Object.assign({}, days, { [day]: (days?.[day] || 0) + n });
    return Object.fromEntries(Object.entries(all).sort((a, b) => a[0] - b[0]).slice(-400));
  }
  function streaks(days, today) {
    // كل 5 أيام ورا بعض بتكسب يوم راحة (لحد يومين)، وبينصرف لحاله إذا غبت. rests: الأيام اللي غطّاها
    let best = 0, run = 0, before = null, rest = 0, rests = [];
    const cover = (from, to) => { for (let d = from; d < to; d++) { rests.push(d); rest--; } };
    for (const d of Object.keys(days || {}).map(Number).sort((a, b) => a - b)) {
      if (before !== null && d - before - 1 <= rest) { cover(before + 1, d); run++; } else { run = 1; rest = 0; rests = []; }
      if (run % 5 === 0) rest = Math.min(2, rest + 1);
      best = Math.max(best, run);
      before = d;
    }
    const alive = before !== null && Math.max(0, today - before - 1) <= rest;
    if (!alive) return { now: 0, best, rest: 0, rests: [] };
    cover(before + 1, today);
    return { now: run, best, rest, rests };
  }

  // ---------- الافتتاحيات ----------
  const clean = (san) => san.replace(/[+#!?]/g, '');
  // أطول خط معروف بتبلّش فيه المباراة. index: الخط ← اسمه
  function openingOf(moves, index) {
    for (let n = Math.min(moves.length, 40); n; n--) {
      const name = index.get(moves.slice(0, n).map(clean).join(' '));
      if (name) return name;
    }
    return null;
  }

  if (node) { module.exports = { avatarOf, addGame, totals, rewind, addPoint, addDay, streaks, openingOf }; return; }

  const { Store, Rating, Challenge, UI } = root;
  const { h, fill, btn } = UI;
  const today = () => Challenge.dayNumber(new Date());
  const eloOf = (g) => (g.level === 'online' ? g.rival?.rating : Rating.BOTS.find((b) => b.id === g.level)?.elo);
  const record = () => Store.pref('record', null) || Store.games.reduce((all, g) => addGame(all, g, eloOf(g)), null);
  const days = () => Store.pref('days', null) || Store.games.reduce((all, g) => addDay(all, Challenge.dayNumber(new Date(g.played_at))), {});
  const touch = () => { Store.setPref('days', addDay(days(), today())); Store.onTouch?.(); };
  const history = (kind) => Store.pref('history', {})[kind];
  const line = (kind, now) => (history(kind) || (kind === 'play' ? rewind(now, Store.games) : [[0, now]])).map((p) => p[1]);
  const date = (d, options) => new Date(d).toLocaleDateString('ar-SY-u-nu-latn', options);

  // قبل ما تنحفظ المباراة بالقائمة، وإلا بتنعدّ مرتين أول مرة
  function played(game) {
    Store.setPref('record', addGame(record(), game, eloOf(game)));
    touch();
  }
  function log(kind, value, delta) {
    const before = history(kind) || (kind === 'play' ? rewind(value - delta, Store.games) : [[Date.now(), value - delta]]);
    Store.setPref('history', Object.assign({}, Store.pref('history', {}), { [kind]: addPoint(before, value, Date.now()) }));
  }
  // تاريخ أول زيارة. اللي عنده تقدّم من قبل ما منعرف إيمتى بلّش، فما منكتب شي
  if (!Store.pref('since', null) && !Store.done.size && !Store.games.length) Store.setPref('since', Date.now());

  // لاعب من قبل ما يصير في بروفايل: منكتب نتائجه ونشاطه من مبارياته مرة وحدة، حتى يوصلوا لحسابه
  if (Store.games.length) {
    if (!Store.pref('record', null)) Store.setPref('record', record());
    if (!Store.pref('days', null)) Store.setPref('days', days());
    if (!history('play') && Rating.mine().games) Store.setPref('history', Object.assign({}, Store.pref('history', {}), { play: rewind(Rating.mine().value, Store.games) }));
  }

  const myAvatar = () => avatarOf(Store.pref('avatar', null));
  const avatar = (a, cls = '') => h('span', { class: 'avatar ' + cls, 'data-tone': a.tone, 'aria-hidden': 'true' }, root.pieceIcon(a.piece));
  const DEFAULT = { piece: 'N', tone: 'green' };
  const face = (cls) => avatar(myAvatar() || DEFAULT, cls);
  const percent = (n, all) => Math.round(n / all * 100);
  const gamesText = (n) => (n === 1 ? 'مباراة وحدة' : n === 2 ? 'مباراتين' : n <= 10 ? `${n} مباريات` : `${n} مباراة`);

  // ---------- أقسام مشتركة بين بروفايلي وبروفايل لاعب تاني ----------
  function numbers(v) {
    const number = (href, label, value, note) => h('li', {}, h('a', { href }, h('span', {}, label), h('b', {}, value), h('small', {}, note)));
    const peak = (kind) => Math.max(v[kind].value, ...v.line(kind, v[kind].value));
    return h('ul', { class: 'me-numbers' },
      number('#play', 'اللعب', v.play.value, v.play.games ? `أعلى تقييم ${peak('play')}` : 'لسا بلا مباريات'),
      number('#puzzles', 'الألغاز', v.puzzles.value, v.puzzles.games ? `أعلى تقييم ${peak('puzzles')}` : 'لسا بلا ألغاز'),
      number('#race', 'السباق', v.race, 'أحسن نتيجة بتلات دقايق'),
      number('#learn', 'الدروس', v.lessons, `من ${root.CATEGORIES.reduce((n, c) => n + c.lessons.length, 0)} درس`));
  }
  function graph(points) {
    if (points.length < 2) return null;
    const low = Math.min(...points) - 20, high = Math.max(...points) + 20;
    const path = points.map((v, i) => `${(i / (points.length - 1) * 600).toFixed(1)},${(175 - (v - low) / (high - low) * 170).toFixed(1)}`).join(' ');
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), poly = document.createElementNS(NS, 'polyline');
    for (const [k, v] of [['viewBox', '0 0 600 180'], ['preserveAspectRatio', 'none'], ['role', 'img'], ['aria-label', `التقييم من ${points[0]} لـ ${points.at(-1)}، وأعلى شي ${high - 20}`]]) svg.setAttribute(k, v);
    poly.setAttribute('points', path);
    svg.append(poly);
    return h('figure', { class: 'trend', dir: 'ltr' }, svg, h('figcaption', {}, h('span', {}, points[0]), h('span', { dir: 'rtl' }, `أعلى شي ${high - 20}`), h('b', {}, points.at(-1))));
  }
  // رقعة نشاطك: كل مربع يوم، واليوم آخر مربع
  function activity(all, title = 'رقعة نشاطك') {
    const t = today(), run = streaks(all, t);
    const active = Array.from({ length: 64 }, (_, i) => t - 63 + i).filter((d) => all[d]).length;
    return h('section', {}, h('h2', {}, title),
      h('div', { class: 'me-days', role: 'img', 'aria-label': `نشطت ${Challenge.days(active)} من آخر 64 يوم` }, Array.from({ length: 64 }, (_, i) => {
        const d = t - 63 + i, n = all[d] || 0;
        return h('i', { class: ((i + (i >> 3)) % 2 ? 'dark' : '') + (d === t ? ' today' : ''), 'data-n': n ? Math.min(3, Math.ceil(n / 2)) : null,
          title: `${date(d * DAY, { day: 'numeric', month: 'long', timeZone: 'UTC' })}: ${n || 'ولا شي'}` });
      })),
      h('p', { class: 'muted' }, 'كل مربع يوم، وآخر مربع هو اليوم. بيتلوّن لما تخلّص درس أو لغز أو مباراة.'),
      run.best > 0 && h('p', {}, run.now ? `${Challenge.days(run.now)} ورا بعض. ` : '', `أطول سلسلة: ${Challenge.days(run.best)}.`));
  }

  // النتائج، ومع كل خصم لحال
  function results(r, title = 'نتائجك') {
    const t = totals(r);
    if (!t.games) return null;
    const rivals = Rating.BOTS.concat({ id: 'online', name: 'أونلاين', piece: 'K' }).filter((b) => r.by[b.id]);
    const best = r.best && (r.best.level === 'online' ? r.best.name || 'لاعب أونلاين' : Rating.BOTS.find((b) => b.id === r.best.level)?.name);
    return h('section', {}, h('h2', {}, `${title}: ${gamesText(t.games)}`),
      h('div', { class: 'me-bar', 'aria-hidden': 'true' }, RESULTS.map((k) => t[k] > 0 && h('i', { class: k, style: `flex-grow:${t[k]}` }))),
      h('ul', { class: 'me-legend' }, [['win', 'ربح'], ['draw', 'تعادل'], ['loss', 'خسارة']].map(([k, label]) => h('li', { class: k }, h('b', {}, t[k]), ` ${label} `, h('small', {}, `${percent(t[k], t.games)}%`)))),
      best && h('p', {}, 'أقوى خصم غلبته: ', h('strong', {}, best), ` (${r.best.elo})`),
      h('table', { class: 'me-rivals' }, h('thead', {}, h('tr', {}, ['الخصم', 'ربح', 'تعادل', 'خسارة'].map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rivals.map((b) => h('tr', {}, h('th', { scope: 'row' }, h('div', {}, h('span', { class: 'avatar', 'data-bot': b.id === 'online' ? null : b.id, 'aria-hidden': 'true' }, root.pieceIcon(b.piece)), h('span', {}, b.name, b.elo && h('small', {}, b.elo)))), r.by[b.id].map((n) => h('td', {}, n)))))));
  }

  const pair = (...parts) => { const list = parts.filter(Boolean); return list.length ? h('div', { class: 'me-pair' }, list) : null; };

  // ---------- بروفايل لاعب تاني، من الرابط اللي بعتلك ياه ----------
  async function player(id) {
    const token = UI.view, host = h('div', { class: 'profile' }, h('p', { class: 'muted' }, 'عم نجيب البروفايل…'));
    fill(UI.main, host);
    let p;
    try { p = await root.Account.player(id); } catch {
      if (UI.alive(token)) fill(host, h('h1', {}, 'ما وصلنا للبروفايل'), h('p', {}, 'شوف النت وجرّب مرة تانية.'), btn('جرّب مرة تانية', () => player(id), 'btn primary'));
      return;
    }
    if (!UI.alive(token)) return;
    if (!p) return fill(host, h('h1', {}, 'هالبروفايل مش موجود'), h('p', {}, 'صاحبه سكّر الرابط، أو الرابط ناقص.'), h('a', { class: 'btn primary', href: '#profile' }, 'روح على بروفايلك'));
    const charts = [['play', 'تقييم اللعب'], ['puzzles', 'تقييم الألغاز']].map(([kind, title]) => [title, graph(p.history[kind].map((x) => x[1]))]).filter(([, figure]) => figure);
    const medals = root.Challenge.MEDALS.filter((m) => p.medals.includes(m.id));
    fill(host,
      h('section', { class: 'me-top' },
        h('div', { class: 'me-who' }, avatar(avatarOf(p.avatar) || DEFAULT, 'big'), h('div', {}, h('h1', {}, p.name || 'لاعب رقعتي'),
          h('p', {}, `المستوى: ${root.Challenge.RANKS[p.rank].name}`, p.since > 0 && `، ومعنا من ${date(p.since, { month: 'long', year: 'numeric' })}`),
          h('a', { class: 'btn primary', href: '#profile' }, 'شوف بروفايلك'))),
        numbers({ ...p, line: (kind) => p.history[kind].map((x) => x[1]) })),
      pair(charts.length ? h('div', {}, charts.map(([title, figure]) => h('section', {}, h('h2', {}, title), figure))) : null, activity(p.days, 'رقعة النشاط')),
      pair(results(p.record, 'النتائج'), medals.length ? h('section', { class: 'level' }, h('h2', {}, `الأوسمة: ${medals.length} من ${root.Challenge.MEDALS.length}`),
        h('ul', { class: 'medals' }, medals.map((m) => h('li', { class: 'got' }, h('span', { class: 'medal got', 'aria-hidden': 'true' }, /^[a-z]$/i.test(m.icon) ? root.pieceIcon(m.icon) : h('b', { dir: 'ltr' }, m.icon)), h('strong', {}, m.name), h('small', {}, m.how))))) : null));
  }

  // ---------- الصفحة ----------
  function page(id) {
    const token = UI.view;
    const host = h('div', { class: 'profile' });
    let editing = !Store.pref('name', '') && id !== 'failed', chart = Rating.mine().games || !Store.pref('puzzles', {}).games ? 'play' : 'puzzles', shown = 12;

    // الراس: الصورة والاسم، والتقييمات
    const top = h('section', { class: 'me-top' });
    function drawTop() {
      const name = Store.pref('name', ''), rank = Challenge.rank(root.Moments.facts()).now, since = Store.pref('since', null);
      const puzzles = Store.pref('puzzles', {}), mine = Rating.mine();
      fill(top,
        h('div', { class: 'me-who' }, face('big'),
          h('div', {}, h('h1', {}, name || 'لاعب جديد'),
            h('p', {}, `مستواك ${rank.name}`, since && `، ومعنا من ${date(since, { month: 'long', year: 'numeric' })}`),
            btn(editing ? 'تمام' : 'غيّر الاسم والصورة', () => { editing = !editing; drawTop(); root.dispatchEvent(new Event('raqaati:me')); }, editing ? 'btn primary' : 'btn', { 'aria-expanded': String(editing) }))),
        editing && editor(),
        numbers({ play: mine, puzzles: { value: puzzles.value || 800, games: puzzles.games }, race: Store.pref('race', 0), lessons: Store.done.size, line }));
    }
    function editor() {
      const now = () => myAvatar() || DEFAULT;
      const pick = (patch) => { Store.setPref('avatar', Object.assign({}, now(), patch)); drawTop(); };
      return h('div', { class: 'me-edit' },
        h('label', { class: 'pick' }, h('span', {}, 'اسمك'),
          h('input', { type: 'text', maxlength: 16, autocomplete: 'off', value: Store.pref('name', ''), placeholder: 'مثلاً: سامر', oninput: (e) => { Store.setPref('name', e.target.value.trim()); top.querySelector('h1').textContent = e.target.value.trim() || 'لاعب جديد'; } })),
        h('div', { class: 'pick' }, h('span', {}, 'قطعتك'), h('div', { class: 'me-pieces', role: 'group', 'aria-label': 'قطعتك' },
          PIECES.map(([piece, label]) => btn(avatar({ piece, tone: now().tone }), () => pick({ piece }), 'me-pick', { 'aria-label': label, 'aria-pressed': String(now().piece === piece) })))),
        h('div', { class: 'pick' }, h('span', {}, 'لونك'), h('div', { class: 'me-tones', role: 'group', 'aria-label': 'لونك' },
          TONES.map(([tone, label]) => btn('', () => pick({ tone }), 'me-tone', { 'data-tone': tone, title: label, 'aria-label': label, 'aria-pressed': String(now().tone === tone) })))),
        h('p', { class: 'muted small' }, root.Account.linked ? 'اسمك وصورتك محفوظين بحسابك. وإذا لعبت أونلاين، بيشوفهم اللي عم تلعب معه.' : 'اسمك وصورتك بيضلّوا على جهازك. وإذا لعبت أونلاين، بيشوفهم اللي عم تلعب معه.'));
    }

    // خط التقييم
    const trend = h('section', {});
    function drawTrend() {
      const value = chart === 'play' ? Rating.mine().value : Store.pref('puzzles', {}).value || 800;
      const figure = graph(line(chart, value)) || h('p', { class: 'me-empty' }, chart === 'play' ? ['العب أول مباراة، وبيبلّش خطك يطلع. ', h('a', { href: '#play' }, 'اختار خصم')] : [Store.pref('puzzles', {}).games ? 'حلّ لغز جديد، وبيبلّش خطك يطلع. ' : 'حلّ أول لغز، وبيبلّش خطك يطلع. ', h('a', { href: '#puzzles' }, 'ابدأ')]);
      fill(trend, h('div', { class: 'me-head' }, h('h2', {}, 'تقييمك مع الوقت'),
        h('div', { class: 'seg two', role: 'group', 'aria-label': 'أي تقييم' }, [['play', 'اللعب'], ['puzzles', 'الألغاز']].map(([k, label]) => btn(label, () => { chart = k; drawTrend(); }, '', { 'aria-pressed': String(chart === k) })))),
      figure);
    }

    // الافتتاحيات اللي عم تلعبها، من مبارياتك المحفوظة
    const openings = h('section', { hidden: true });
    async function drawOpenings() {
      if (Store.games.length < 3) return;
      const data = await root.Pages.loadOpenings().catch(() => null);
      if (!data || !UI.alive(token)) return;
      const index = new Map(data.map((o) => [o.moves.join(' '), o.name])), groups = new Map();
      for (const g of Store.games) {
        const name = openingOf(g.moves.split(' '), index);
        if (!name) continue;
        const known = root.FAMILIES.find((f) => name.startsWith(f[0])), title = known ? known[1] : name.split(':')[0].split(',')[0];
        const row = groups.get(title) || { title, latin: !known, games: 0, win: 0 };
        row.games++;
        if (g.result === 'win') row.win++;
        groups.set(title, row);
      }
      const top = [...groups.values()].sort((a, b) => b.games - a.games).slice(0, 5);
      if (!top.length) return;
      openings.hidden = false;
      fill(openings, h('h2', {}, 'افتتاحياتك'), h('ul', { class: 'me-openings' }, top.map((o) => h('li', {}, h('strong', {}, o.latin ? h('bdi', { dir: 'ltr' }, o.title) : o.title), h('span', {}, gamesText(o.games)), h('b', {}, `ربحت ${percent(o.win, o.games)}%`)))),
        h('p', {}, h('a', { href: '#openings' }, 'كل الافتتاحيات')));
    }

    function mistakes() {
      const phases = Store.pref('phases', {}), names = { opening: 'بالافتتاحية', middlegame: 'بوسط اللعبة', endgame: 'بالنهاية' };
      const lessons = { opening: '#cat-openings', middlegame: '#cat-middlegame', endgame: '#cat-endgame' };
      const total = Object.keys(names).reduce((sum, k) => sum + (phases[k] || 0), 0);
      if (!total) return null;
      const worst = Object.keys(names).sort((x, y) => (phases[y] || 0) - (phases[x] || 0))[0];
      return h('section', {}, h('h2', {}, 'وين عم تغلط'),
        h('ul', { class: 'phases' }, Object.entries(names).map(([k, label]) => h('li', {}, h('span', {}, label), h('progress', { value: phases[k] || 0, max: total, 'aria-label': label }), h('b', {}, phases[k] || 0)))),
        h('p', {}, `أكتر أغلاطك ${names[worst]}. `, h('a', { href: lessons[worst] }, 'دروسها'), ' أو ', h('a', { href: '#puzzles-mine' }, 'حلّ أغلاطك')));
    }

    const games = h('section', { class: 'me-games' });
    function drawGames() {
      const names = { win: 'ربح', loss: 'خسارة', draw: 'تعادل' };
      const final = (g) => { try { return UI.preview(g.moves.split(' '), Infinity); } catch { return h('span', {}); } };
      const rival = (g) => (g.level === 'online' ? (g.rival?.name ? `أونلاين ضد ${g.rival.name}` : 'أونلاين') : 'ضد ' + (Rating.BOTS.find((b) => b.id === g.level)?.name || 'المحرك'));
      fill(games, h('h2', {}, 'مبارياتك'),
        Store.games.length ? h('ul', { class: 'games' }, Store.games.slice(0, shown).map((g) => h('li', {}, final(g),
          h('div', {},
            h('p', {}, h('strong', { class: g.result }, names[g.result]), g.delta != null ? h('bdi', { dir: 'ltr', class: 'delta' }, g.delta >= 0 ? `+${g.delta}` : g.delta) : null),
            h('span', {}, `${rival(g)}، ${g.color === 'w' ? 'أبيض' : 'أسود'}`),
            h('span', { class: 'muted' }, date(g.played_at, { day: 'numeric', month: 'long' })),
            h('a', { class: 'btn', href: `#analysis-${Date.parse(g.played_at)}` }, 'حلّلها'),
            root.Send.available && g.moves.split(' ').length >= 10 ? h('a', { class: 'link', href: `#send-${Date.parse(g.played_at)}` }, 'ابعتها لنعملها فيديو') : null))))
          : h('p', { class: 'me-empty' }, 'لسا ما خلّصت أي مباراة. ', h('a', { href: '#play' }, 'العب وحدة هلأ')),
        Store.games.length > shown && btn('ورجيني أكتر', () => { shown += 12; drawGames(); }, 'btn'));
    }

    drawTop(); drawTrend(); drawGames();
    fill(host, top, root.Send?.shortcut(), root.Account.block(id === 'failed'), root.Remind?.block(), pair(trend, activity(days())), pair(results(record()), h('div', {}, openings, mistakes())), root.Moments.levelBlock(), games, backup());
    fill(UI.main, host);
    drawOpenings();
    // وصل تقدّم من جهاز تاني: منعيد الصفحة، إلا إذا عم يكتب اسمه
    root.addEventListener('raqaati:synced', () => { if (UI.alive(token) && !host.contains(document.activeElement)) page(id === 'games' ? '' : id); }, { once: true });
    if (id === 'alerts') setTimeout(() => { if (UI.alive(token)) host.querySelector('.remind')?.scrollIntoView(); }, 0);
    if (id === 'games') setTimeout(() => { if (UI.alive(token)) games.scrollIntoView(); }, 0);
  }

  function backup() {
    const note = h('p', { class: 'muted', 'aria-live': 'polite' }, root.Account.linked ? 'تقدّمك محفوظ بحسابك. وفيك كمان تنزّل نسخة منه لعندك.' : 'بروفايلك محفوظ بهالمتصفح. نزّل نسخة قبل ما تمسح بياناته أو تنقل على جهاز تاني.');
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: '' });
    file.addEventListener('change', async () => {
      try {
        Store.importData(JSON.parse(await file.files[0].text()));
        location.reload();
      } catch { fill(note, 'هاد الملف مش نسخة من رقعتي.'); }
    });
    const save = () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(Store.exportData())], { type: 'application/json' }));
      const link = h('a', { href: url, download: `raqaati-${new Date().toISOString().slice(0, 10)}.json` });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return h('section', { class: 'backup' }, h('h2', {}, 'نسخة احتياطية'), note, h('div', { class: 'row' }, btn('نزّل نسخة', save), btn('رجّع نسخة', () => file.click())), file);
  }

  root.Profile = { page, player, played, log, touch, days, streaks, avatarOf, avatar, myAvatar, face };
})(this);

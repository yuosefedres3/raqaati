// موسوعة الافتتاحيات: آلاف الخطوط بأسمائها
(function (root) {
  'use strict';
  const { h, fill, btn, san } = UI;
  let data = null;
  let line = []; // الخط الحالي، بيضل محفوظ لما تتنقّل بين الصفحات

  async function load() {
    if (!data) {
      const res = await fetch('data/openings.json');
      if (!res.ok) throw new Error(res.status);
      data = (await res.json()).map(([eco, name, moves]) => ({ eco, name, moves: moves.split(' ') }));
    }
    return data;
  }
  const family = (name) => name.split(':')[0].split(',')[0].replace(/ (Accepted|Declined|Refused)$/, (m) => m);
  const arabic = (name) => FAMILIES.find((f) => name.startsWith(f[0]));
  const startsWith = (moves, prefix) => prefix.length <= moves.length && prefix.every((m, i) => moves[i] === m);

  async function page() {
    const token = UI.view;
    UI.main.replaceChildren(h('p', {}, 'عم حمّل موسوعة الافتتاحيات…'));
    try { await load(); } catch { if (UI.alive(token)) UI.main.replaceChildren(h('p', { class: 'bad' }, 'ما قدرت حمّل الافتتاحيات. حدّث الصفحة.')); return; }
    if (!UI.alive(token)) return;

    const host = h('div', {});
    const panel = h('div', { class: 'panel' });
    const bar = Game.evalBar();
    const results = h('ul', { class: 'results' });
    const search = h('input', { type: 'search', id: 'q', placeholder: 'ابحث: الصقلية، Italian، Najdorf، B90…', 'aria-label': 'ابحث عن افتتاحية', oninput: find });
    let flip = false;

    UI.main.replaceChildren(
      h('div', { class: 'headline' }, h('h1', {}, 'موسوعة الافتتاحيات'),
        h('p', { class: 'muted' }, `${data.length} خط بأسمائهم. حرّك القطع أو اختار من القائمة، أو ابحث بالاسم.`)),
      search, results,
      h('div', { class: 'stage with-eval' }, bar.el, host, panel),
      h('h2', {}, 'العائلات المشهورة'),
      h('div', { class: 'families' }, FAMILIES.map(([en, ar, idea]) => {
        const first = data.filter((o) => o.name.startsWith(en)).sort((a, b) => a.moves.length - b.moves.length)[0];
        if (!first) return null;
        return h('button', { type: 'button', class: 'family', onclick: () => { open(first.moves); host.scrollIntoView({ block: 'center' }); } },
          h('strong', {}, ar), h('bdi', { dir: 'ltr' }, en), h('span', {}, idea));
      }).filter(Boolean)));

    const board = createBoard(host, (input) => {
      const chess = position(line);
      const m = chess.move(input);
      if (m) open(line.concat(m.san));
    });

    function position(moves) {
      const chess = new Chess();
      for (const m of moves) chess.move(m);
      return chess;
    }
    function open(moves) {
      line = moves.slice();
      search.value = '';
      results.replaceChildren();
      render();
    }
    function find() {
      const q = search.value.trim().toLowerCase();
      if (q.length < 2) return results.replaceChildren();
      const byArabic = FAMILIES.filter((f) => f[1].includes(q)).map((f) => f[0].toLowerCase());
      const hits = data.filter((o) => {
        const text = `${o.eco} ${o.name}`.toLowerCase();
        return text.includes(q) || byArabic.some((n) => text.includes(n));
      }).sort((a, b) => a.moves.length - b.moves.length).slice(0, 40);
      fill(results, hits.length ? hits.map((o) => h('li', {}, h('button', { type: 'button', onclick: () => open(o.moves) },
        h('b', {}, o.eco), h('bdi', { dir: 'ltr' }, o.name)))) : h('li', { class: 'muted' }, 'ما في نتيجة. جرّب الاسم بالإنكليزي.'));
    }

    function render() {
      const chess = position(line);
      const under = data.filter((o) => startsWith(o.moves, line));
      // اسم الوضعية: أطول خط مسمّى بيطابق بداية النقلات
      let named = null;
      for (const o of data) if (o.moves.length <= line.length && startsWith(line, o.moves) && (!named || o.moves.length > named.moves.length)) named = o;
      const next = new Map();
      for (const o of under) {
        const m = o.moves[line.length];
        if (!m) continue;
        const entry = next.get(m) || { count: 0, best: o };
        entry.count++;
        if (o.moves.length < entry.best.moves.length) entry.best = o;
        next.set(m, entry);
      }
      let lastMove = [], note = null;
      if (line.length) {
        const before = position(line.slice(0, -1));
        const fen = before.fen();
        const m = before.move(line[line.length - 1]);
        lastMove = [m.from, m.to];
        note = h('div', { class: 'coach' }, h('p', { class: 'grade' }, san(m.san), ' ', Coach.describe(fen, m.uci)),
          Coach.ideas(fen, m.uci).length ? h('p', {}, Coach.ideas(fen, m.uci).join(' ')) : null);
      }
      board.set(chess, { flip, last: lastMove, interactive: true });
      const about = named && arabic(named.name);
      const fen = chess.fen();
      Game.analyse(fen).then((s) => { if (UI.alive(token) && position(line).fen() === fen) bar.set(s, flip); }).catch(() => {});

      fill(panel,
        h('h2', {}, about ? about[1] : named ? family(named.name) : 'وضعية البداية'),
        named && h('p', { class: 'muted' }, h('bdi', { dir: 'ltr' }, `${named.eco} ${named.name}`)),
        about && h('p', {}, about[2]),
        note,
        h('p', { class: 'moves', dir: 'ltr' }, line.map((m, k) => [k % 2 === 0 ? h('span', { class: 'num' }, `${k / 2 + 1}.`) : null,
          h('button', { type: 'button', class: 'chip', onclick: () => open(line.slice(0, k + 1)) }, m)])),
        h('div', { class: 'row' },
          btn('رجوع نقلة', () => open(line.slice(0, -1)), 'btn', { disabled: !line.length }),
          btn('من الأول', () => open([])),
          btn('اقلب', () => { flip = !flip; render(); }),
          h('a', { class: 'btn primary', href: '#play-line' }, 'كمّلها ضد الكمبيوتر')),
        h('h3', {}, next.size ? 'النقلات الجاية' : 'وصلت لآخر الخط المسجّل'),
        h('ul', { class: 'next' }, [...next].sort((a, b) => b[1].count - a[1].count).map(([m, e]) => h('li', {},
          h('button', { type: 'button', onclick: () => open(line.concat(m)) },
            san(m), h('bdi', { dir: 'ltr' }, e.best.name), h('small', {}, `${e.count} خط`))))),
      );
    }
    render();
  }

  root.Pages.openings = page;
  root.Pages.loadOpenings = load;
  root.Pages.currentLine = () => line.slice();
})(this);

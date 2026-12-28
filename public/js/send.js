// «ابعتلنا لعبتك»: خانة وحدة بتفهم النقلات أو الرابط، وبعدها سؤال أو اتنين، وبتوصلنا
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  const Chess = node ? require('./chess.js') : root.Chess;
  const LEAST = 10;

  // ---------- شو انلصق؟ ----------
  function link(text) {
    const found = /https?:\/\/[^\s"'<>\])]+/i.exec(text) || /(?:^|\s)((?:[\w-]+\.)*(?:chess\.com|lichess\.org|tiktok\.com|youtube\.com|youtu\.be)\/[^\s"'<>\])]+)/i.exec(text);
    if (!found) return null;
    let url;
    try { url = new URL(found[1] ? 'https://' + found[1] : found[0].replace(/^http:/i, 'https:')); } catch { return null; }
    const at = (host) => url.hostname === host || url.hostname.endsWith('.' + host);
    const ok = { link: url.href };
    if (at('chess.com')) return /\d{5,}|\/(share|clip|analysis|game)\b/.test(url.pathname) ? { ...ok, from: 'Chess.com' } : { error: 'page' };
    if (at('lichess.org')) return /^\/(\w{8}|\w{12}|study\/\w+.*)(\/|$)/.test(url.pathname) ? { ...ok, from: 'Lichess' } : { error: 'page' };
    if (at('tiktok.com') || at('youtube.com') || at('youtu.be')) return url.pathname.length > 1 ? { ...ok, from: at('tiktok.com') ? 'TikTok' : 'YouTube', video: true } : { error: 'page' };
    return { error: 'site' };
  }
  // نقلات متل ما بتنسخها من أي موقع (PGN) أو مكتوبة بالإيد. الأسماء والتواريخ ما مناخدها
  function read(input) {
    const text = String(input || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim();
    if (!text) return { error: 'empty' };
    let body = text.replace(/^\s*\[\w+\s+"[^\n]*\]\s*$/gm, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    for (let before = ''; before !== body;) { before = body; body = body.replace(/\([^()]*\)/g, ' '); }
    const chess = new Chess(), moves = [];
    let wrong = null;
    for (const raw of body.split(/\s+/)) {
      if (/^(1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(raw)) { if (moves.length) break; continue; }
      const token = raw.replace(/^\d+(\.+|…)/, '').replace(/^(\.+|…)/, '').replace(/[!?]+$/, '').replace(/^0-0(-0)?/, (_, long) => (long ? 'O-O-O' : 'O-O'));
      if (!token || /^\$\d+$/.test(token) || token === 'e.p.' || /^\d+$/.test(token)) continue;
      const m = moves.length < 600 && chess.move(token);
      if (!m) { wrong = token; break; }
      moves.push(m.san);
    }
    if (!moves.length) {
      const url = link(text);
      if (url) return url;
      return { error: 'what' };
    }
    if (/^\s*\[FEN\s/m.test(text)) return { error: 'fen' };
    if (wrong) return { error: 'move', token: wrong.slice(0, 12), at: Math.floor(moves.length / 2) + 1 };
    return moves.length < LEAST ? { error: 'short' } : { moves };
  }
  if (node) { module.exports = { read }; return; }

  // ---------- الصفحة ----------
  const { UI, Store } = root;
  const { h, fill, btn, icon } = UI;
  const available = root.Account.available;
  const call = (path, body) => fetch('api/send/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const ERRORS = {
    empty: 'الصق اللعبة بالأول.',
    what: 'ما لقينا نقلات ولا رابط. الصق رابط اللعبة، أو نقلاتها متل: 1. e4 e5',
    page: 'هاد مش رابط لعبة أو فيديو. افتح اللعبة نفسها، وانسخ رابطها من زر المشاركة.',
    site: 'منقبل روابط من Chess.com وLichess وتيك توك ويوتيوب.',
    short: 'اللعبة قصيرة كتير. بدنا خمس نقلات لكل طرف ع القليلة.',
    fen: 'هي بتبلّش من نص المباراة. بدنا لعبة من أولها.',
  };
  const said = (r) => (r.error === 'move' ? `وقفنا عند النقلة رقم ${r.at}: «\u2066${r.token}\u2069» ما بتزبط هون. شوف إذا ناقص شي قبلها.` : ERRORS[r.error]);
  const sent = () => Store.pref('sent', []);

  function board(moves, side) {
    const chess = new Chess(), host = h('div', { class: 'send-board', role: 'img', 'aria-label': 'آخر وضعية باللعبة', inert: true });
    let m = null;
    for (const x of moves) m = chess.move(x);
    root.createBoard(host, () => {}).set(chess, { flip: side === 'b', last: m ? [m.from, m.to] : [] });
    return host;
  }

  function page(id) {
    const host = h('div', { class: 'send narrow' });
    fill(UI.main, host);
    if (!available) {
      return fill(host, h('h1', {}, 'ابعتلنا لعبتك'), h('p', { class: 'lead' }, 'الإرسال بيشتغل من موقعنا الأساسي.'),
        h('p', {}, h('a', { class: 'btn primary big', href: 'https://raqaati.pages.dev/#send' }, 'افتح رقعتي')));
    }
    const draft = { text: '', game: null, side: 'w', note: '', name: Store.pref('name', '') || '', tiktok: '', agree: false };
    const mine = Store.games.filter((g) => g.moves.split(' ').length >= LEAST);
    let step = 1, error = '', busy = false;
    const problem = () => h('p', { class: 'send-error', role: 'alert' }, error);
    const field = (label, el, hint) => h('label', { class: 'send-field' }, h('span', {}, label), el, hint ? h('small', {}, hint) : null);
    const top = (title) => h('header', { class: 'send-top' },
      step > 1 ? btn('رجوع', () => go(step - 1), 'link') : null,
      h('div', { class: 'send-steps', role: 'img', 'aria-label': `الخطوة ${step} من 3` }, [1, 2, 3].map((n) => h('i', { class: n <= step ? 'on' : '' }))),
      h('h1', { tabindex: '-1' }, title));
    function go(n) {
      step = n; error = '';
      draw();
      root.scrollTo(0, 0);
      host.querySelector('h1').focus({ preventScroll: true });
    }
    function own(g) {
      draft.game = { moves: g.moves.split(' '), own: true };
      draft.side = g.color === 'b' ? 'b' : 'w';
    }

    function first() {
      const box = h('textarea', { rows: 4, dir: 'auto', placeholder: 'https://www.chess.com/game/live/…', spellcheck: 'false', autocapitalize: 'off', 'aria-label': 'رابط اللعبة أو نقلاتها', oninput: () => { draft.text = box.value; } });
      box.value = draft.text;
      const next = () => {
        draft.text = box.value;
        const r = read(box.value);
        if (r.error) { error = said(r); draw(); host.querySelector('textarea').focus(); return; }
        draft.game = r;
        go(2);
      };
      return [top('ابعتلنا لعبتك'),
        h('p', { class: 'lead' }, 'منختار ألعاب من متابعينا ومنعملها فيديو ع تيك توك، بنفس طريقة مباريات الأبطال.'),
        field('الصق رابط اللعبة أو نقلاتها', box, 'رابط من Chess.com أو Lichess، أو فيديو إلك ع تيك توك أو يوتيوب.'),
        problem(), btn('كمّل', next, 'btn primary big'),
        mine.length ? h('section', { class: 'send-mine' }, h('h2', {}, 'أو اختار من مبارياتك هون'),
          h('ul', {}, mine.slice(0, 6).map((g) => h('li', {}, h('a', { class: 'send-own', href: `#send-${Date.parse(g.played_at)}` },
            UI.preview(g.moves.split(' '), Infinity),
            h('span', {}, h('strong', { class: g.result }, { win: 'ربح', loss: 'خسارة', draw: 'تعادل' }[g.result]), h('small', {}, new Date(g.played_at).toLocaleDateString('ar', { day: 'numeric', month: 'long' })))))))) : null,
        past()];
    }
    function second() {
      const { game } = draft;
      const pick = (side, piece, text) => btn([icon(piece), h('span', {}, text)], () => { draft.side = side; draw(); }, 'send-side', { 'aria-pressed': String(draft.side === side) });
      const note = h('textarea', { rows: 3, maxlength: 300, dir: 'auto', placeholder: 'متلاً: ضحّيت بالوزير بالنقلة 18', oninput: () => { draft.note = note.value; } });
      note.value = draft.note;
      const count = game.moves && Math.ceil(game.moves.length / 2);
      return [top(game.video ? 'وصلنا الفيديو' : 'هي لعبتك؟'),
        game.moves ? [board(game.moves, draft.side), h('p', { class: 'muted send-count' }, `${count} نقلة، وهي آخر وضعية.`)]
          : h('p', { class: 'send-link' }, h('strong', {}, h('bdi', { dir: 'ltr' }, game.from)), h('bdi', { dir: 'ltr' }, game.link.replace(/^https:\/\/(www\.)?/, ''))),
        h('fieldset', { class: 'send-sides' }, h('legend', {}, 'إنت مين كنت؟'), pick('w', 'K', 'الأبيض'), pick('b', 'k', 'الأسود')),
        field('شو أحلى لحظة فيها؟ (إذا بدك)', note),
        btn('كمّل', () => go(3), 'btn primary big')];
    }
    function third() {
      const name = h('input', { type: 'text', maxlength: 24, dir: 'auto', autocomplete: 'nickname', oninput: () => { draft.name = name.value; } });
      const tiktok = h('input', { type: 'text', maxlength: 26, dir: 'ltr', placeholder: '@name', autocapitalize: 'off', spellcheck: 'false', oninput: () => { draft.tiktok = tiktok.value; } });
      const agree = h('input', { type: 'checkbox', checked: draft.agree, onchange: () => { draft.agree = agree.checked; } });
      name.value = draft.name; tiktok.value = draft.tiktok;
      const send = async (e) => {
        e.preventDefault();
        if (busy) return;
        const handle = draft.tiktok.trim().replace(/^@/, '');
        const stop = (text, el) => { error = text; draw(); host.querySelector(el)?.focus(); };
        if (!draft.name.trim()) return stop('اكتب اسم أو لقب لنحطه بالفيديو.', 'input[type=text]');
        if (handle && !/^[\w.]{2,24}$/.test(handle)) return stop('حساب التيك توك بيكون حروف إنكليزية وأرقام ونقطة بس.', 'input[dir=ltr]');
        if (!draft.agree) return stop('لازم توافق لنقدر نعمل الفيديو.', 'input[type=checkbox]');
        busy = true; error = ''; draw();
        try {
          const res = await call('game', { moves: draft.game.moves?.join(' ') || '', link: draft.game.link || '', side: draft.side, note: draft.note, name: draft.name, tiktok: handle, agree: true });
          busy = false;
          if (res.status === 429) return stop('وصلنا منك كذا لعبة اليوم. جرّب بكرا.', '.btn.primary');
          if (!res.ok) throw new Error(res.status);
          Store.setPref('sent', [{ token: (await res.json()).token, at: Date.now(), what: draft.game.from || `${Math.ceil(draft.game.moves.length / 2)} نقلة` }, ...sent()].slice(0, 20));
          UI.track('send_game', { method: draft.game.own ? 'raqaati' : draft.game.from || 'moves' });
          thanks();
        } catch { busy = false; stop('ما وصلت. شوف النت وجرّب مرة تانية، اللي كتبته لسا موجود.', '.btn.primary'); }
      };
      return [top('كيف منسمّيك بالفيديو؟'),
        h('form', { onsubmit: send, novalidate: true },
          field('اسمك الأول أو لقب', name, 'لا تكتب اسمك الكامل.'),
          field('حسابك ع تيك توك (إذا بدك)', tiktok, 'لنعملّك إشارة إذا نزل الفيديو.'),
          h('label', { class: 'send-agree' }, agree, h('span', {}, 'موافق تطلع اللعبة وهالاسم بفيديو ع قناة رقعتي. إذا عمري أقل من 16، أهلي بيعرفوا وموافقين.')),
          h('p', { class: 'muted small' }, 'اسم خصمك ما منعرضه. ومنمسح اللي بعتّه بعد 6 شهور، أو قبل إذا سحبته. ', h('a', { href: 'privacy/' }, 'الخصوصية')),
          problem(), h('button', { type: 'submit', class: 'btn primary big', disabled: busy }, busy ? 'عم تنبعت…' : 'ابعتها'))];
    }
    function thanks() {
      fill(host, h('div', { class: 'send-done' }, icon('Q'), h('h1', { tabindex: '-1' }, 'وصلت لعبتك'),
        h('p', { class: 'lead' }, 'منشوفها، وإذا اخترناها بتلاقيها ع قناتنا. ما منقدر نعمل فيديو لكل لعبة، بس منشوفهن كلهن.'),
        h('div', { class: 'row' }, h('a', { class: 'btn primary big', href: 'https://www.tiktok.com/@raqaati.chess', target: '_blank', rel: 'noopener', onclick: () => UI.track('tiktok_click') }, 'تابعنا ع تيك توك'),
          h('button', { type: 'button', class: 'btn big', onclick: () => page('') }, 'ابعت لعبة تانية'))));
      root.scrollTo(0, 0);
      host.querySelector('h1').focus({ preventScroll: true });
    }
    // اللي بعتهن من هالجهاز، وفيه يسحبهن
    function past() {
      const list = sent();
      if (!list.length) return null;
      const box = h('details', { class: 'send-past' });
      const row = (g) => {
        const button = btn('اسحبها', async () => {
          button.disabled = true;
          try {
            if (!(await call('withdraw', { token: g.token })).ok) throw new Error();
            Store.setPref('sent', sent().filter((x) => x.token !== g.token));
            button.closest('li').replaceChildren(h('span', { role: 'status' }, 'انسحبت وانمسحت من عنا.'));
          } catch { button.disabled = false; button.textContent = 'ما زبط، جرّب كمان مرة'; }
        }, 'btn');
        return h('li', {}, h('span', {}, h('bdi', {}, g.what), h('small', {}, new Date(g.at).toLocaleDateString('ar', { day: 'numeric', month: 'long' }))), button);
      };
      fill(box, h('summary', {}, 'اللي بعتّهن قبل'), h('ul', {}, list.map(row)));
      return box;
    }
    const draw = () => fill(host, [first, second, third][step - 1]());

    const saved = id && mine.find((g) => String(Date.parse(g.played_at)) === id);
    if (saved) { own(saved); step = 2; }
    draw();
  }

  // ---------- صندوق الوارد: لصاحب الموقع وبس، والخادم هو اللي بيفحص ----------
  async function inbox() {
    const token = UI.view, host = h('div', { class: 'send inbox narrow' });
    fill(UI.main, host);
    fill(host, h('h1', {}, 'الألعاب اللي وصلت'), h('p', { class: 'muted' }, 'عم نحمّل…'));
    let list;
    try {
      const res = available ? await call('list') : { status: 403 };
      if (!UI.alive(token)) return;
      if (res.status === 403) return fill(host, h('h1', {}, 'هالصفحة لصاحب الموقع'), h('p', {}, h('a', { href: '#profile' }, 'ادخل بحسابك'), ' وارجع لهون.'));
      if (!res.ok) throw new Error();
      list = await res.json();
    } catch { if (UI.alive(token)) fill(host, h('h1', {}, 'الألعاب اللي وصلت'), h('p', { class: 'bad' }, 'ما قدرنا نحمّلهن. حدّث الصفحة.')); return; }
    if (!UI.alive(token)) return;
    const card = (g) => {
      const parsed = g.moves ? read(g.moves) : {}, status = h('p', { class: 'send-error', role: 'alert' });
      const act = async (path) => {
        try {
          if (!(await call(path, { id: g.id })).ok) throw new Error();
          if (path === 'delete') list = list.filter((x) => x !== g); else g.done = 1 - g.done;
          draw();
        } catch { status.textContent = 'ما زبط. جرّب مرة تانية.'; }
      };
      let sure = false;
      const remove = btn('امسحها', () => { if (sure) return act('delete'); sure = true; remove.textContent = 'أكيد؟ ما بترجع'; }, 'btn');
      const copy = btn('انسخ النقلات', async () => { try { await navigator.clipboard.writeText(g.moves); copy.textContent = 'انتسخت'; } catch { prompt('انسخ النقلات:', g.moves); } }, 'btn');
      return h('li', { class: g.done ? 'done' : '' },
        parsed.moves ? board(parsed.moves, g.side) : null,
        h('div', {}, h('h2', {}, h('bdi', {}, g.name)),
          h('p', { class: 'muted' }, `${g.side === 'w' ? 'أبيض' : 'أسود'}، ${new Date(g.at).toLocaleDateString('ar', { day: 'numeric', month: 'long' })}`, g.tiktok ? ['، ', h('bdi', { dir: 'ltr' }, '@' + g.tiktok)] : null),
          g.note ? h('p', { dir: 'auto' }, g.note) : null,
          g.moves && !parsed.moves ? h('p', { class: 'bad' }, 'نقلاتها مش مزبوطة.') : null,
          g.link ? h('p', { class: 'send-link' }, h('a', { href: g.link, target: '_blank', rel: 'noopener noreferrer' }, h('bdi', { dir: 'ltr' }, g.link.replace(/^https:\/\/(www\.)?/, '')))) : null,
          h('div', { class: 'row' }, g.moves ? copy : null, btn(g.done ? 'رجّعها جديدة' : 'خلصت منها', () => act('done')), remove), status));
    };
    const draw = () => fill(host, h('h1', {}, 'الألعاب اللي وصلت'),
      list.length ? h('ul', { class: 'inbox-list' }, list.map(card)) : h('p', { class: 'me-empty' }, 'لسا ما وصل شي. حط رابط الصفحة بوصف الفيديوهات، والناس بتبلّش تبعت.'));
    draw();
  }

  // زر الوارد بالبروفايل: لصاحب الموقع وبس. إذا حدا زوّره بمتصفحه، الخادم بيرفض وما بيشوف شي
  function shortcut() {
    const host = h('div', { class: 'send-shortcut' });
    const draw = async () => {
      if (!root.Account.owner) return fill(host);
      if (host.firstChild) return;
      const count = h('b', { hidden: true });
      fill(host, h('a', { href: '#inbox' }, icon('R'), h('span', {}, 'الألعاب اللي وصلت'), count));
      try {
        const { fresh } = await (await call('count')).json();
        if (fresh) { count.textContent = `${fresh} جديدة`; count.hidden = false; }
      } catch { /* الزر بيكفي بلا العدد */ }
    };
    draw();
    // أول دخول: بنعرف مين صاحب الموقع بعد المزامنة
    const again = () => { if (host.isConnected) draw(); else root.removeEventListener('raqaati:account', again); };
    setTimeout(() => root.addEventListener('raqaati:account', again), 0);
    return host;
  }

  root.Send = { page, inbox, shortcut, available };
})(this);

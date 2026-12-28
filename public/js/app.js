(function (root) {
  'use strict';
  const { h, fill, btn, san, icon, main } = UI;
  const nav = document.getElementById('nav');
  const lessons = CATEGORIES.flatMap((c) => c.lessons.map((l) => Object.assign(l, { cat: c })));
  const CAT_ICON = { basics: 'P', openings: 'N', tactics: 'B', middlegame: 'R', endgame: 'K' };

  // ---------- التنقّل ----------
  // الروابط بشكل #page أو #page-id حتى تشتغل جوا الرابط المنشور
  const parse = () => {
    const [page, ...rest] = location.hash.slice(1).split('-');
    return { page: page || 'home', id: rest.join('-') };
  };
  const TIKTOK = 'https://www.tiktok.com/@raqaati.chess';
  const PAGES = [
    ['home', 'الرئيسية', 'K'], ['play', 'العب', 'N'], ['puzzles', 'ألغاز', 'Q'], ['online', 'أونلاين', 'R'], ['learn', 'تعلّم', 'P'], ['profile', 'بروفايلي', 'N'], ['openings', 'الافتتاحيات', 'B'],
    ['analysis', 'حلّل', 'Q'], ['library', 'الموسوعة', 'R'], ['videos', 'فيديوهات', 'B'], ['people', 'لاعبين عرب', 'K'], ['stories', 'قصص', 'Q'], ['news', 'الأخبار', 'P'],
  ];
  // لوح «المزيد» على الموبايل: بيطلع من تحت، وبيتسكّر بالسحب لتحت أو بكبسة برّا
  const settingsHost = document.getElementById('settings');
  const settingsHome = settingsHost.parentElement;
  const tiles = h('nav', { class: 'more-tiles', 'aria-label': 'باقي الأقسام' });
  const handle = h('div', { class: 'more-top' }, h('i', { class: 'grab', 'aria-hidden': 'true' }), h('h2', {}, 'المزيد'), btn('سكّر', () => slideAway(), 'btn'));
  const drawer = h('dialog', { class: 'more-sheet', 'aria-label': 'المزيد' }, handle, tiles);
  document.body.append(drawer);
  const closeMore = () => { if (drawer.open) drawer.close(); };
  const calm = () => root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function slideAway(from = 0) {
    if (calm()) return closeMore();
    if (drawer.classList.contains('leaving')) return;
    drawer.classList.add('leaving');
    const move = drawer.animate([{ translate: `0 ${from}px` }, { translate: '0 100%' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
    // بالوقت مش بنهاية الحركة: لو المتصفح جمّد الحركة، اللوح لازم يتسكّر
    setTimeout(() => { closeMore(); drawer.classList.remove('leaving'); move.cancel(); }, 200);
  }
  function openMore(active) {
    const list = PAGES.filter(([id]) => !['home', 'play', 'puzzles', 'learn'].includes(id));
    list.splice(list.findIndex(([id]) => id === 'analysis') + 1, 0, ['setup', 'رتّب الرقعة', 'N']);
    list.splice(list.findIndex(([id]) => id === 'profile'), 1);
    list.unshift(['answers', 'شو لعب خصمك؟', 'P'], ['profile', 'بروفايلي', 'N'], ['race', 'سباق الألغاز', 'Q'], ['champion', 'مكان البطل', 'K']);
    if (root.Send.available) list.push(['send', 'ابعتلنا لعبتك', 'R']);
    const here = ['setup', 'race', 'champion', 'answers', 'send'].includes(parse().page) ? parse().page : active;
    fill(tiles, list.map(([id, title, piece]) => h('a', { href: '#' + id, 'aria-current': here === id ? 'page' : null, onclick: closeMore }, id === 'profile' ? root.Profile.face() : icon(piece), h('span', {}, title))));
    if (UI.pageUrl('')) tiles.append(h('a', { class: 'wide', href: 'guide/' }, icon('K'), h('span', {}, 'شو في بالموقع؟', h('small', {}, 'شرح كل قسم وكل زر'))));
    if (root.Install && !root.Install.installed()) tiles.append(h('button', { type: 'button', class: 'wide', onclick: () => { closeMore(); root.Install.open(); } }, icon('P'), h('span', {}, 'نزّل رقعتي تطبيق', h('small', {}, 'ع شاشة موبايلك، بلا متجر'))));
    tiles.append(h('a', { class: 'wide', href: TIKTOK, target: '_blank', rel: 'noopener', onclick: () => UI.track('tiktok_click') }, icon('Q'), h('span', {}, 'قناتنا ع تيك توك', h('small', {}, h('bdi', { dir: 'ltr' }, '@raqaati.chess')))));
    drawer.append(settingsHost);
    drawer.style.translate = '';
    drawer.showModal();
    drawer.scrollTop = 0;
    if (!calm()) drawer.animate([{ translate: '0 100%' }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
  drawer.addEventListener('close', () => { drawer.style.translate = ''; settingsHome.append(settingsHost); });
  drawer.addEventListener('cancel', (e) => { e.preventDefault(); slideAway(); });
  drawer.addEventListener('click', (e) => { if (e.target === drawer) slideAway(); });
  let pull = null;
  handle.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) { pull = { y: e.clientY, at: e.timeStamp, by: 0 }; handle.setPointerCapture(e.pointerId); } });
  handle.addEventListener('pointermove', (e) => { if (pull) { pull.by = Math.max(0, e.clientY - pull.y); drawer.style.translate = `0 ${pull.by}px`; } });
  const letGo = (e) => {
    if (!pull) return;
    const { by, at } = pull;
    pull = null;
    if (by > 90 || (by > 25 && by / (e.timeStamp - at) > 0.5)) return slideAway(by);
    drawer.style.translate = '';
    if (by && !calm()) drawer.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' });
  };
  handle.addEventListener('pointerup', letGo);
  handle.addEventListener('pointercancel', letGo);

  // صورتك فوق على الموبايل، وبتفتح بروفايلك
  const me = h('a', { class: 'me-link', href: '#profile', 'aria-label': 'بروفايلي' });
  nav.after(me);
  root.addEventListener('raqaati:me', () => drawNav());

  function drawNav() {
    const { page } = parse();
    const active = page === 'lesson' || page === 'cat' || page === 'plan' || page === 'level' || page === 'answers' ? 'learn' : page === 'story' ? 'stories' : page === 'setup' ? 'analysis' : page === 'race' ? 'puzzles' : page === 'champion' ? 'stories' : page === 'games' ? 'profile' : page;
    // على الموبايل: أربع أقسام تحت، والباقي ورا «المزيد»
    closeMore();
    const MAIN = ['home', 'play', 'puzzles', 'online', 'learn', 'profile'];
    const TABS = ['home', 'play', 'puzzles', 'learn'];
    const more = btn([h('span', { class: 'dots3', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {})), h('span', {}, 'المزيد')],
      () => openMore(active), 'more' + (TABS.includes(active) ? '' : ' on'), { 'aria-haspopup': 'dialog' });
    nav.replaceChildren(...PAGES.map(([id, title, piece]) => h('a', { href: '#' + id, class: (TABS.includes(id) ? '' : 'extra') + (MAIN.includes(id) ? '' : ' minor'), 'aria-current': active === id ? 'page' : null }, id === 'profile' ? root.Profile.face('ico') : MAIN.includes(id) ? icon(piece) : null, h('span', {}, title))), UI.pageUrl('') ? h('a', { href: 'guide/', class: 'extra minor' }, h('span', {}, 'شو في بالموقع؟')) : '', more);
    fill(me, root.Profile.face());
    const current = nav.querySelector('[aria-current]');
    if (current && nav.scrollWidth > nav.clientWidth) nav.scrollBy({ left: current.getBoundingClientRect().left - nav.getBoundingClientRect().left - (nav.clientWidth - current.offsetWidth) / 2 });
  }

  // ---------- الرئيسية والدروس ----------
  const progress = (list) => {
    const count = list.filter((l) => Store.done.has(l.id)).length;
    return h('div', { class: 'progress' }, h('progress', { value: count, max: list.length, 'aria-label': 'الدروس المخلّصة' }), h('small', {}, `${count} من ${list.length}`));
  };
  const linkRow = (to, piece, title, text, end) => h('li', {}, h('a', { href: '#' + to },
    icon(piece), h('span', { class: 'row-text' }, h('strong', {}, title), h('span', {}, text)), end));
  // صورة القسم: وضعية حقيقية من دروسه
  const diagram = (list) => {
    const lesson = list.find((l) => l.fen && l.steps.some((s) => s[0])) || list.find((l) => l.steps.filter((s) => s[0]).length > 4) || list[0];
    const chess = new Chess(lesson.fen);
    let last = [];
    for (const [move] of lesson.fen ? [] : lesson.steps.slice(0, 9)) if (move) { const m = chess.move(move); last = [m.from, m.to]; }
    const host = h('span', { class: 'preview diagram', 'aria-hidden': 'true', inert: true });
    createBoard(host, () => {}).set(chess, { last, flip: lesson.side === 'b' });
    return host;
  };
  // غلاف الفيديو: وضعية من الدرس اللي بعده
  root.People.cover = (to) => {
    const lessons = CATEGORIES.flatMap((c) => c.lessons);
    const found = lessons.find((l) => 'lesson-' + l.id === to);
    return diagram(found ? [found] : (CATEGORIES.find((c) => 'cat-' + c.id === to) || CATEGORIES[to === 'openings' ? 1 : to === 'puzzles' ? 2 : 0]).lessons);
  };
  // رحلة البيدق: ست نقلات من الصف التاني للتامن، وكل مجموعة دروس بنقلة
  const lessonCount = (n) => (n === 1 ? 'درس واحد' : n === 2 ? 'درسين' : n <= 10 ? `${n} دروس` : `${n} درس`);
  function journey() {
    const total = lessons.length, done = lessons.filter((l) => Store.done.has(l.id)).length;
    const at = Math.floor(done / total * 6), crowned = done === total;
    const left = Math.ceil((at + 1) * total / 6) - done;
    const before = Math.min(at, Store.pref('pawn', 0));
    const piece = h('span', { class: 'walker' }, root.pieceIcon(crowned ? 'Q' : 'P'));
    const track = h('div', { class: 'track', role: 'img', 'aria-label': `بيدقك على الصف ${at + 2} من 8` }, Array.from({ length: 7 }, (_, i) =>
      h('span', { class: 'cell' + (i < at ? ' walked' : i === at ? ' here' : '') }, i === at ? piece : i === 6 ? h('span', { class: 'goal' }, root.pieceIcon('Q')) : null, h('small', {}, i + 2))));
    if (before < at && !root.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      piece.animate([{ transform: `translateX(${(at - before) * 100}%)` }, { transform: 'none' }], { duration: 900, delay: 350, fill: 'backwards', easing: 'cubic-bezier(.22, 1, .36, 1)' });
    }
    if (Store.pref('pawn', 0) !== at) Store.setPref('pawn', at);
    return h('section', { class: 'journey' },
      h('div', { class: 'journey-text' }, h('h2', {}, crowned ? 'بيدقك صار وزير' : 'رحلة البيدق'),
        h('p', {}, crowned ? 'خلّصت كل الدروس. هلأ وقت اللعب.' : `بيتقدّم مع دروسك، وبآخر الرقعة بيصير وزير. باقي ${lessonCount(left)} للنقلة الجاية.`)),
      track);
  }
  // خطة اليوم: ثلاث نقلات، والوضعية من مباراتك إذا في
  function planBlock(full) {
    const plan = Plan.today(), kind = plan.kind && Plan.KINDS[plan.kind];
    const lesson = lessons.find((l) => l.id === plan.lesson);
    const third = plan.third;
    const steps = [
      { piece: 'P', done: plan.lessonDone, href: `#lesson-${lesson.id}`, action: 'افتح الدرس', title: lesson.title, text: `درس: ${lesson.summary}` },
      { piece: 'N', done: plan.solved.length >= Plan.PUZZLES, href: '#puzzles-plan', action: 'حلّ الألغاز', title: 'تلات ألغاز', text: plan.solved.length ? `حلّيت ${plan.solved.length} من ${Plan.PUZZLES}` : kind ? 'على نفس الموضوع' : 'على قد مستواك' },
      third.type === 'mistakes'
        ? { piece: 'B', done: third.done >= third.need, href: '#puzzles-mine', action: 'راجع أغلاطك', title: 'صلّح أغلاطك', text: `من مبارياتك: ${third.done} من ${third.need}` }
        : { piece: 'R', done: third.done >= third.need, href: Store.pref('current', null) ? '#play-game' : '#play', action: 'العب مباراة', title: 'العب مباراة', text: 'خلّي «المدرب بيقيّم كل نقلة» شغّال، ليعرف وين عم تغلط' },
    ];
    const now = steps.findIndex((s) => !s.done);
    const mistake = kind && Plan.example(plan.kind);
    let figure;
    if (mistake) {
      const host = h('div', { class: 'preview', 'aria-hidden': 'true', inert: true });
      const chess = new Chess(mistake.fen);
      createBoard(host, () => {}).set(chess, { arrows: [mistake.played.slice(0, 4)], flip: chess.turn === 'b' });
      figure = h('figure', {}, host, h('figcaption', {}, 'من مباراتك: السهم هو النقلة اللي لعبتها.'));
    } else figure = h('figure', {}, diagram([lesson]), h('figcaption', {}, `من درس اليوم: ${lesson.title}`));
    const reason = now < 0 ? 'خلّصت خطة اليوم. بكرا بتجيك خطة جديدة.'
      : !kind ? 'العب مباراة مع المدرب، والخطة بتصير حسب أغلاطك.'
        : plan.total > 2 ? `أكتر غلطة عم تتكرر معك: ${kind.label} (${plan.count} من ${plan.total}).` : `المدرب لاحظ: ${kind.label}.`;
    return h('section', { class: 'plan' + (now < 0 ? ' complete' : '') },
      h('div', { class: 'plan-text' },
        h(full ? 'h1' : 'h2', {}, 'خطة اليوم'),
        h('p', { class: 'reason' }, reason),
        now >= 0 && kind && h('p', { class: 'muted' }, kind.tip),
        h('ol', { class: 'plan-steps' }, steps.map((s, i) => h('li', { class: s.done ? 'done' : i === now ? 'now' : '' },
          h('a', { href: s.href },
            h('span', { class: 'tile', 'aria-hidden': 'true' }, s.done ? '✓' : root.pieceIcon(s.piece)),
            h('span', { class: 'row-text' }, h('strong', {}, s.title, s.done && h('span', { class: 'sr' }, ' (خلصت)')), h('span', {}, s.text)),
            i === now && h('span', { class: 'btn primary' }, s.action)))))),
      figure);
  }
  function planPage() {
    const ranked = Plan.tally(Plan.habits(), Date.now());
    fill(main, h('div', { class: 'narrow' }, planBlock(true),
      ranked.length ? h('section', { class: 'habits' }, h('h2', {}, 'شو لاحظ المدرب بآخر شهر'),
        h('ul', { class: 'phases' }, ranked.map((x) => h('li', {}, h('span', {}, Plan.KINDS[x.kind].label), h('progress', { value: x.count, max: ranked[0].count, 'aria-label': Plan.KINDS[x.kind].label }), h('b', {}, x.count))))) : null));
    root.Progress.planDone();
  }
  const chapters = () => h('ol', { class: 'rows chapters' }, CATEGORIES.map((c) => h('li', {}, h('a', { href: `#cat-${c.id}` },
    diagram(c.lessons),
    h('span', { class: 'row-text' }, h('strong', {}, c.title), en(c.en), h('span', {}, c.lessons.slice(0, 2).map((l) => l.title).join('، '))), progress(c.lessons)))));
  // الاسم الإنكليزي تحت العربي: كتير ناس بيعرفوا الافتتاحيات والمصطلحات فيه
  const en = (name) => h('bdi', { class: 'en', dir: 'ltr', lang: 'en' }, name);
  const phone = matchMedia('(max-width: 760px)');
  const lessonList = (list, from = 0) => {
    const next = list.find((l) => !Store.done.has(l.id));
    return h('ol', { class: 'lessons' }, list.map((l, i) => {
      const done = Store.done.has(l.id);
      return h('li', {}, h('a', { href: `#lesson-${l.id}`, class: done ? 'done' : l === next ? 'next-up' : '' },
        h('i', { 'aria-label': done ? 'مخلّص' : null }, done ? '✓' : from + i + 1),
        h('span', { class: 'text' }, h('strong', {}, l.title), en(l.en), h('span', {}, l.summary))));
    }));
  };

    // الأخبار من قاعدة البيانات (بتتحدّث يومياً)، وإذا مش متاحة من الملف
  async function storedNews() {
    if (!root.claude?.use) return null;
    const read = async () => {
      const db = await root.claude.use('db');
      const snap = db && await db.doc('news/latest').get();
      const news = snap && snap.exists ? snap.data() : null;
      return news && Array.isArray(news.items) && news.items.length && news.items.every((n) => n && typeof n.url === 'string') ? news : null;
    };
    return Promise.race([read().catch(() => null), new Promise((done) => setTimeout(done, 4000, null))]);
  }
  async function loadNews() {
    const stored = await storedNews();
    if (stored) return stored;
    const res = await fetch('data/news.json');
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }
  const newsCard = (n) => h('article', { class: 'news' }, h('small', {}, n.tag), h('h3', {}, n.title), h('p', {}, n.body),
    n.url.startsWith('https://') ? h('a', { href: n.url, target: '_blank', rel: 'noopener' }, `المصدر: ${n.source}`) : null);

  // إعلان القناة: تلات أغلفة من فيديوهاتنا متل ورق بالإيد
  const channel = () => h('section', { class: 'channel' },
    h('div', { class: 'channel-text' }, h('h2', {}, 'شطرنج بنص دقيقة'),
      h('p', {}, 'فخاخ، افتتاحيات، ونهايات حلوة. فيديوهات قصيرة بالعربي ع قناتنا بتيك توك.'),
      h('a', { class: 'btn big', href: TIKTOK, target: '_blank', rel: 'noopener', onclick: () => UI.track('tiktok_click') }, 'تابعنا ع تيك توك'),
      root.Send.available ? h('a', { class: 'channel-send', href: '#send' }, 'ابعتلنا لعبتك، يمكن نعملها فيديو') : null,
      h('bdi', { dir: 'ltr', class: 'handle' }, '@raqaati.chess')),
    h('div', { class: 'reels', 'aria-hidden': 'true' }, ['napoleon', 'pawn', 'smother'].map((n) => h('img', { src: `assets/tiktok/${n}.jpg`, alt: '', width: 360, height: 640, loading: 'lazy' }))));

  function home() {
    const token = UI.view;
    const next = lessons.find((l) => l.id === Plan.nextLesson());
    const playing = Store.pref('current', null);
    const planned = !Plan.complete(Plan.today());
    // أول زيارة: منقول شو الموقع، وأول درس هو الزر الأساسي
    const fresh = next && !playing && !Store.done.size && !Store.games.length;
    const level = root.Challenge.rank(root.Moments.facts());
    const host = h('div', { class: 'hero-board' });
    const title = h(fresh ? 'h2' : 'h1', {}, 'تحدّي اليوم');
    const status = h('p', { class: 'status', 'aria-live': 'polite' }, 'عم حمّل التحدّي…');
    const dailyEnd = h('div', { class: 'daily-end' });
    const headlines = h('ul', { class: 'rows news-rows' });
    const section = (title, more, ...children) => h('section', { class: 'home-block' },
      h('header', {}, h('h2', {}, title), more && h('a', { href: '#' + more[0] }, more[1])), ...children);
    const small = phone.matches;
    const quick = (to, piece, text) => h('a', { href: '#' + to }, icon(piece), text);
    fill(main, h('div', { class: 'home' },
      h('section', { class: 'hero' + (fresh ? ' fresh' : '') },
        h('div', { class: 'hero-text' }, fresh ? h('h1', {}, 'تعلّم الشطرنج من الصفر') : [title, status, dailyEnd],
          fresh && h('p', { class: 'intro' }, 'مدرب بيشرحلك كل نقلة بالعربي، ببلاش وبلا حساب. ', UI.pageUrl('') && h('a', { href: 'guide/' }, 'شو في بالموقع؟')),
          h('div', { class: 'hero-actions' }, fresh
            ? [h('a', { class: 'btn primary big', href: `#lesson-${next.id}` }, Store.pref('placed', null) ? `ابدأ: ${next.title}` : 'ابدأ من أول درس'), Store.pref('placed', null) ? h('a', { class: 'quiet', href: '#play' }, 'أو العب مباراة') : h('a', { class: 'quiet', href: '#level' }, 'بعرف العب. شو مستواي؟')]
            : playing ? [h('a', { class: 'btn primary big', href: '#play-game' }, 'كمّل مباراتك'), h('a', { class: 'quiet', href: '#plan' }, 'أو شوف خطة اليوم')]
              : planned ? [h('a', { class: 'btn primary big', href: '#plan' }, 'خطة اليوم'), h('a', { class: 'quiet', href: '#play' }, 'أو العب مباراة')]
                : [h('a', { class: 'btn primary big', href: '#play' }, 'العب مباراة'), next && h('a', { class: 'quiet', href: `#lesson-${next.id}` }, `أو كمّل الدرس: ${next.title}`)]),
          fresh && [title, status, dailyEnd]),
        host),
      // عالموبايل: أربع أبواب سريعة وخطتك أول، والباقي بـ«تعلّم» و«المزيد»
      small ? h('div', { class: 'home-rest' },
        h('nav', { class: 'more-tiles quick', 'aria-label': 'أبواب سريعة' }, quick('answers', 'P', 'شو لعب خصمك؟'), quick('race', 'Q', 'سباق الألغاز'), quick('online', 'R', 'العب مع صاحبك'), quick('champion', 'K', 'العب مكان البطل')),
        fresh ? null : [root.Progress.strip(), planBlock()], journey()) : null,
      root.People.hero(),
      small ? h('div', { class: 'home-rest' }, channel(), section('آخر الأخبار', ['news', 'كل الأخبار'], headlines)) : h('div', { class: 'home-rest' }, fresh ? null : [root.Progress.strip(), planBlock()], journey(),
      section('الفهرس', ['learn', 'كل الدروس'], chapters()),
      channel(),
      section('كمان', null, h('ul', { class: 'rows' },
        linkRow('answers', 'P', 'شو لعب خصمك؟', 'اختار نقلته من الصور، وبتعرف كيف تجاوب'),
        linkRow('online', 'R', 'العب مع صاحبك', 'رابط واحد وبتبلّشوا'),
        linkRow('race', 'Q', 'سباق الألغاز', 'تلات دقايق، كم لغز بتقدر تحل؟', Store.pref('race', 0) > 0 && h('b', {}, Store.pref('race', 0))),
        linkRow('champion', 'K', 'العب مكان البطل', 'احزر نقلات أبطال عرب، وفيشر ومورفي'),
        linkRow('puzzles', 'N', 'ألغاز تكتيكية', 'لاقي النقلة اللي بتربح', h('b', {}, Store.pref('puzzles', {}).value || 800)),
        linkRow('setup', 'B', 'رتّب الرقعة', 'أكتر من رقعة: رتّب الأحجار، والعب عليها، والمحرك بيقيّم'),
        linkRow('profile', level.now.piece, 'بروفايلك ومستواك', level.next ? `إنت ${level.now.name}. باقي ${level.left} نقطة لتصير ${level.next.name}` : 'وصلت لأعلى مستوى', h('b', {}, Rating.mine().value)))),
      section('آخر الأخبار', ['news', 'كل الأخبار'], headlines))));
    root.Puzzles.daily(host, title, status, dailyEnd);
    root.Progress.planDone();
    loadNews().then((news) => {
      if (UI.alive(token)) fill(headlines, news.items.slice(0, 3).map((item) => h('li', {}, h('a', { href: '#news' }, h('span', { class: 'row-text' }, h('strong', {}, item.title), h('span', {}, item.tag || ''))))));
    }).catch(() => {});
  }

  function learn() {
    const next = lessons.find((l) => l.id === Plan.nextLesson());
    fill(main, h('div', { class: 'narrow' },
      h('header', { class: 'page-head' }, h('h1', {}, 'تعلّم'), h('p', {}, 'امشي بالترتيب، وتقدّمك بينحفظ لحاله.'),
        next && h('a', { class: 'btn primary big', href: `#lesson-${next.id}` }, `${Store.done.size ? 'كمّل' : 'ابدأ'}: ${next.title}`),
        h('a', { href: '#level' }, 'شو مستواك؟ ست وضعيات ومنقلك من وين تبلّش')),
      root.Progress.strip(), root.Progress.path(), root.AnswersPage.invite(), h('h2', {}, 'كل الأقسام'), chapters()));
  }
  function category(id) {
    const cat = CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
    fill(main, h('div', { class: 'narrow' }, h('p', { class: 'crumb' }, h('a', { href: '#learn' }, 'كل الأقسام')),
      h('header', { class: 'page-head' }, h('h1', {}, cat.title), en(cat.en), progress(cat.lessons)), cat.id === 'openings' ? [root.AnswersPage.invite(), openingLists(cat.lessons)] : lessonList(cat.lessons)));
  }
  // عالموبايل: الدروس الأساسية ظاهرة، والباقي بيطلع بكبسة
  function group(list) {
    const core = list.filter((l) => !l.more), extra = list.filter((l) => l.more);
    if (!phone.matches || !core.length || !extra.length) return lessonList(list);
    return [lessonList(core), h('details', { class: 'extra' }, h('summary', {}, `ورجيني كمان ${extra.length}`), lessonList(extra, core.length))];
  }
  // الافتتاحيات: حسب لونك، والأسود حسب أول نقلة للأبيض
  function openingLists(list) {
    const host = h('div', {});
    const tab = (side, text) => btn(text, () => { Store.setPref('openingSide', side); show(); }, 'tab', { 'data-side': side });
    const tabs = h('div', { class: 'tabs side-tabs', role: 'group', 'aria-label': 'بأي لون بتلعب؟' }, tab('w', 'ألعب بالأبيض'), tab('b', 'ألعب بالأسود'));
    function show() {
      const side = Store.pref('openingSide', 'w');
      for (const t of tabs.children) t.setAttribute('aria-pressed', String(t.dataset.side === side));
      const mine = list.filter((l) => (l.side || 'w') === side);
      const first = (l) => (l.id === 'principles' ? '' : l.steps[0][0]);
      const starts = (...moves) => group(mine.filter((l) => moves.includes(first(l))));
      fill(host, side === 'w' ? [starts(''),
        h('h2', {}, 'إذا بلّشت بـ ', san('e4')), starts('e4'),
        h('h2', {}, 'إذا بلّشت بـ ', san('d4'), ' أو ', san('c4')), starts('d4', 'c4')] : [
        h('h2', {}, 'إذا الأبيض لعب ', san('e4')), group(mine.filter((l) => l.against === 'e4')),
        h('h2', {}, 'إذا الأبيض لعب ', san('d4')), group(mine.filter((l) => l.against === 'd4'))]);
    }
    show();
    return h('div', { class: 'opening-lists' }, tabs, host);
  }

  // ---------- صفحة الدرس ----------
  function lessonPage(id) {
    const lesson = lessons.find((l) => l.id === id);
    if (!lesson) return learn();
    const token = UI.view;
    const side = lesson.side || 'w';
    const hasMoves = lesson.steps.some((s) => s[0]);
    // الخط الأساسي، أو فرع: نفس البداية وبعدين رد مختلف من الخصم
    let steps = lesson.steps, branch = null;
    let reward = null, misses = 0;
    let trying = !!lesson.puzzle, at, chess, previous, message, revealed, assisted, timer;

    const host = h('div', {});
    const panel = h('div', { class: 'panel lesson' });
    const top = h('div', { class: 'lesson-top' });
    const i = lessons.indexOf(lesson), near = (l) => lesson.more || !l.more;
    const before = lessons.slice(0, i).reverse().find(near), after = lessons.slice(i + 1).find(near);
    main.replaceChildren(h('div', { class: 'stage' }, top, host, panel));
    const board = createBoard(host, onMove);
    phone.onchange = () => render();
    let spoken = '';
    root.Speech.whenReady(() => render());

    // at = عدد الخطوات اللي انعرضت
    function goto(n) {
      misses = 0;
      clearTimeout(timer);
      chess = new Chess(lesson.fen);
      previous = null;
      for (const [s] of steps.slice(0, n)) {
        if (!s) continue;
        const fen = chess.fen();
        const m = chess.move(s);
        previous = { fen, uci: m.uci, from: m.from, to: m.to, san: m.san, piece: m.piece };
      }
      at = n;
      message = null;
      revealed = false;
    }
    function reset() {
      assisted = false;
      goto(branch ? branch.from + (trying ? 0 : 1) : trying || steps[0][0] ? 0 : 1);
      render();
      autoplay();
    }
    function choose(b) {
      branch = b;
      steps = b ? lesson.steps.slice(0, b.from).concat(b.steps) : lesson.steps;
      reset();
    }
    // بوضع التجربة: الكمبيوتر بيلعب نقلات الطرف التاني والخطوات النصية
    function autoplay() {
      if (!trying || at >= steps.length) return;
      if (steps[at][0] && chess.turn === side) return;
      timer = setTimeout(() => { if (!UI.alive(token)) return; goto(at + 1); render(); autoplay(); }, 750);
    }
    function onMove(input) {
      const expected = steps[at][0];
      const played = chess.find(input);
      if (!played || chess.san(played) !== expected) {
        // تاني غلطة: السهم بيورجيك
        if (++misses > 1) revealed = assisted = true;
        message = { bad: true, text: revealed ? 'مش هاي. السهم ورجاك النقلة، العبها إنت.' : 'مش هاي النقلة. فكّر كمان مرة.' };
        root.Sound.buzz('bad');
        render();
        return board.shake();
      }
      goto(at + 1);
      message = { bad: false, text: 'صح!' };
      root.Sound.buzz('good');
      render();
      autoplay();
    }

    function render() {
      if (!UI.alive(token)) return;
      const finished = at >= steps.length;
      const current = steps[at - 1];
      const nextStep = steps[at];
      const myTurn = trying && !finished && nextStep[0] && chess.turn === side;
      const movedNow = current && current[0] ? previous : null;
      let arrows = (!trying && current && current[2]) || [];
      if (revealed && nextStep) {
        const m = chess.find(nextStep[0]);
        arrows = [Chess.squareName(m.from) + Chess.squareName(m.to)];
      }
      if (trying && current && chess.turn === side && current[2]) arrows = arrows.concat(current[2]);
      if (finished && !branch && (!trying || !assisted)) {
        if (!Store.done.has(lesson.id)) {
          UI.track('lesson_done', { item_id: lesson.id });
          reward = root.Progress.earn(() => Store.markDone(lesson.id));
          // خلّصه بإيده: شاشة فوز. قراه قراءة: سطر صغير تحت الشرح
          if (trying) { const got = reward; setTimeout(() => UI.alive(token) && root.Progress.party('خلّصت الدرس!', lesson.title, got, after ? [`#lesson-${after.id}`, 'الدرس الجاي'] : ['#learn', 'كل الدروس']), 900); }
        }
        Plan.update('lesson', lesson.id);
      }
      const brilliant = movedNow && lesson.puzzle && movedNow.fen.split(' ')[1] === side && Coach.isSacrifice(movedNow.fen, movedNow.uci);
      board.set(chess, {
        flip: side === 'b',
        last: previous ? [previous.from, previous.to] : [],
        arrows,
        interactive: !!myTurn,
        badge: brilliant ? Object.assign({ square: movedNow.to }, Coach.GRADES.brilliant) : null,
      });

      let text = current ? current[1] : '';
      if (!text && trying && !previous) text = lesson.puzzle ? lesson.hint : `إنت ${side === 'w' ? 'الأبيض' : 'الأسود'}. العب نقلات الافتتاحية من ذاكرتك.`;
      // بطاقة النقلة: مين لعب، شو تحرّك، وليش
      const mine = movedNow && movedNow.fen.split(' ')[1] === side;
      const explain = movedNow && h('div', { class: 'move-card' + (mine ? ' mine' : ''), style: brilliant ? `--grade:${Coach.GRADES.brilliant.color}` : null },
        h('div', { class: 'move-head' }, icon(movedNow.piece),
          h('div', {}, h('strong', {}, mine ? 'نقلتك ' : 'نقلة الخصم ', san(movedNow.san), brilliant ? ' (بريليانت !!)' : ''),
            h('span', {}, Coach.describe(movedNow.fen, movedNow.uci)))),
        text ? h('p', {}, text) : Coach.ideas(movedNow.fen, movedNow.uci).map((x) => h('p', {}, x)));

      // إذا القراءة شغّالة: منقرا كل خطوة مرة وحدة
      const words = [message?.text, movedNow && Coach.describe(movedNow.fen, movedNow.uci) + '.', text].filter(Boolean).join(' ');
      if (root.Speech.on && words !== spoken) root.Speech.say(spoken = words);
      const listen = root.Speech.ready && btn(root.Speech.on ? 'وقّف الصوت' : 'اسمع الشرح', () => {
        if (root.Speech.on) root.Speech.stop(); else { spoken = ''; root.Speech.start(); }
        render();
      }, 'btn listen', { 'aria-pressed': String(root.Speech.on) });

      let ply = 0;
      const startsBlack = lesson.fen && lesson.fen.split(' ')[1] === 'b';
      const list = h('p', { class: 'moves', dir: 'ltr' }, steps.map((s, k) => {
        if (!s[0]) return null;
        const n = ply++ + (startsBlack ? 1 : 0);
        if (trying && k >= at) return null;
        return [n % 2 === 0 ? h('span', { class: 'num' }, `${n / 2 + 1}.`) : null,
          h('button', { type: 'button', class: 'chip' + (k === at - 1 ? ' on' : ''), onclick: () => { trying = false; goto(k + 1); render(); } }, s[0])];
      }));

      const nextLesson = (cls) => h('a', { class: cls, href: after ? `#lesson-${after.id}` : '#learn' }, after ? 'الدرس الجاي' : 'كل الدروس');
      const plan = lesson.plan && h('dl', {}, [['خطتك', lesson.plan.idea], ['وين بتحط قطعك', lesson.plan.pieces], ['غلطة تجنّبها', lesson.plan.mistake]]
        .map(([t, d]) => h('div', {}, h('dt', {}, t), h('dd', {}, d))));
      const say = h('div', { class: 'say', 'aria-live': 'polite' },
        message && h('p', { class: message.bad ? 'bad' : 'good' }, message.text),
        explain || ((text || !trying) && h('p', {}, text || (phone.matches ? lesson.summary : 'كبّس «التالي» وامشي نقلة نقلة.'))),
        myTurn && h('p', { class: 'status' }, `دورك (${side === 'w' ? 'أبيض' : 'أسود'}).`),
        finished && trying && h('p', { class: 'good' }, assisted ? (branch ? 'خلصت مع مساعدة. أعدها لحالك.' : 'خلصت مع مساعدة. أعدها لحالك لتنحسب.') : branch ? 'ممتاز، حفظت هالفرع.' : 'ممتاز، خلّصت الدرس.'),
        finished && reward && !trying && root.Progress.note(reward));
      panel.classList.toggle('easy', phone.matches);
      if (phone.matches) return easy();
      fill(top);
      fill(panel,
        h('p', { class: 'crumb' }, h('a', { href: `#cat-${lesson.cat.id}` }, lesson.cat.title)),
        h('h1', {}, lesson.title),
        en((branch || lesson).en),
        h('p', { class: 'muted lead' }, lesson.summary),
        hasMoves && !lesson.puzzle && h('div', { class: 'tabs', role: 'group', 'aria-label': 'طريقة الدرس' },
          btn('الشرح', () => { trying = false; reset(); }, 'tab', { 'aria-pressed': String(!trying) }),
          btn('جرّب بنفسك', () => { trying = true; reset(); }, 'tab', { 'aria-pressed': String(trying) })),
        lesson.branches && h('div', { class: 'lines', role: 'group', 'aria-label': 'شو لعب الخصم؟' },
          [null, ...lesson.branches].map((b) => btn(b ? b.title : 'الخط الأساسي', () => choose(b), 'line', { 'aria-pressed': String(b === branch) }))),
        say,
        h('div', { class: 'row lesson-nav' },
          !trying && btn('السابق', () => { goto(at - 1); render(); }, 'btn', { disabled: at === 0 || (at === 1 && !steps[0][0]) }),
          // بآخر الدرس الزر نفسه بياخدك للي بعده
          !finished ? !trying && btn('التالي', () => { goto(at + 1); render(); }, 'btn primary')
            : !(trying && assisted) && nextLesson('btn primary'),
          myTurn && btn('ورجيني النقلة', () => { revealed = true; assisted = true; render(); }),
          btn('من الأول', reset),
          listen,
          lesson.vs && h('a', { class: 'btn', href: `#play-${lesson.id}` }, 'العبها ضد الكمبيوتر')),
        list,
        lesson.plan && h('section', { class: 'after-opening' }, h('h2', {}, 'شو تعمل بعد الافتتاح'),
          plan),
        h('div', { class: 'row between' },
          before ? h('a', { href: `#lesson-${before.id}` }, `السابق: ${before.title}`) : h('span', {}),
          after ? h('a', { href: `#lesson-${after.id}` }, `الدرس الجاي: ${after.title}`) : null),
        UI.share(`lesson/${lesson.id}/`, lesson.title),
      );
      // عالموبايل سطر النقلات بيمشي بالعرض: خلّي النقلة الحالية ظاهرة
      const chip = list.querySelector('.on');
      if (chip) list.scrollLeft += chip.getBoundingClientRect().left - list.getBoundingClientRect().left - list.clientWidth / 2;

      // الموبايل: خطوة وحدة كل مرة. الفروع والخطة بيطلعوا بآخر الدرس (أو من أوله إذا مخلّصه قبل)
      function easy() {
        const first = !trying && !branch && (at === 0 || (at === 1 && !steps[0][0]));
        const canTry = hasMoves && !lesson.puzzle;
        const again = (cls) => btn(trying ? 'أعدها' : 'من الأول', restart, cls);
        const tryIt = (cls) => btn('جرّب بنفسك', () => { trying = true; restart(); }, cls);
        const nav = finished
          ? trying ? (assisted ? [nextLesson('btn'), again('btn primary')] : [again('btn'), nextLesson('btn primary')])
            : canTry ? [nextLesson('btn'), tryIt('btn primary')] : [again('btn'), nextLesson('btn primary')]
          : trying ? [canTry && btn('رجوع للشرح', () => { trying = false; restart(); }), myTurn && btn('ورجيني النقلة', () => { revealed = true; assisted = true; render(); })]
            : [first ? canTry && tryIt('btn') : btn('السابق', () => { goto(at - 1); render(); }),
              btn(at ? 'التالي' : 'ابدأ', () => { goto(at + 1); render(); }, 'btn primary')];
        fill(top,
          h('a', { class: 'leave', href: `#cat-${lesson.cat.id}`, 'aria-label': 'اطلع من الدرس' }, '✕'),
          h('div', {}, h('h1', {}, lesson.title), h('progress', { value: at, max: steps.length, 'aria-label': 'تقدّمك بالدرس' })),
          root.Speech.ready && listen);
        fill(panel,
          (first || finished) && en((branch || lesson).en),
          say,
          (finished || (first && Store.done.has(lesson.id))) && h('div', { class: 'next-steps' },
            lesson.branches && [h('h2', {}, 'وإذا الخصم لعب غير هيك؟'),
              [null, ...lesson.branches].filter((b) => b !== branch).map((b) => btn(b ? b.title : 'رجوع للخط الأساسي', () => { trying = false; choose(b); scrollTo(0, 0); }, 'step-row'))],
            plan && h('details', {}, h('summary', {}, 'شو تعمل بعد الافتتاح'), plan),
            hasMoves && h('details', {}, h('summary', {}, 'كل النقلات'), list),
            lesson.vs && h('a', { class: 'step-row', href: `#play-${lesson.id}` }, 'العبها ضد الكمبيوتر'),
            UI.share(`lesson/${lesson.id}/`, lesson.title)),
          h('div', { class: 'row lesson-nav' }, nav));
      }
      function restart() { reset(); scrollTo(0, 0); }
    }
    reset();
  }

  // ---------- اللعب والتحليل ----------
  let restored = null; // مباراة محفوظة من قبل تحديث الصفحة
  function playPage(id) {
    if (!id && restored?.page !== location.hash) return Game.pick();
    const from = lessons.find((l) => l.id === id);
    const options = { mode: 'play' };
    if (from) Object.assign(options, { fen: from.fen, color: from.side || 'w', level: '6', title: from.title });
    if (id === 'line') Object.assign(options, { moves: Pages.currentLine(), title: 'كمّل الافتتاحية' });
    if (restored && restored.page === location.hash) Object.assign(options, { moves: restored.moves, color: restored.color, level: restored.level });
    restored = null;
    Game.game(options);
  }
  async function loadStories() {
    const res = await fetch('data/stories.json');
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }
  const preview = (moves, plies) => {
    const host = h('div', { class: 'preview', 'aria-hidden': 'true' });
    const chess = new Chess();
    let last = [];
    for (const move of moves.slice(0, plies)) { const m = chess.move(move); last = [m.from, m.to]; }
    createBoard(host, () => {}).set(chess, { last });
    return host;
  };
  UI.preview = preview;
  function storiesPage() {
    const token = UI.view;
    fill(main, h('h1', {}, 'قصص من تاريخ الشطرنج'), h('p', {}, 'عم حمّل…'));
    loadStories().then((stories) => {
      if (!UI.alive(token)) return;
      fill(main, h('header', { class: 'page-head' }, h('h1', {}, 'قصص من تاريخ الشطرنج'), h('a', { class: 'btn', href: '#champion' }, 'العب مكان البطل')),
        h('div', { class: 'stories' }, stories.map((s) => h('a', { class: 'story', href: `#story-${s.id}` },
          s.moves ? preview(s.moves.split(' ')) : h('div', { class: 'preview emblem', 'aria-hidden': 'true' }, root.pieceIcon({ turk: 'n', fischer72: 'R', polgar: 'Q', deepblue: 'b' }[s.id] || 'K')),
          h('small', {}, s.when), h('h2', {}, s.title), en(s.en), h('p', {}, s.body[0])))));
    }).catch(() => { if (UI.alive(token)) fill(main, h('h1', {}, 'قصص'), h('p', { class: 'bad' }, 'ما قدرت حمّل القصص. حدّث الصفحة.')); });
  }
  function storyPage(id) {
    const token = UI.view;
    fill(main, h('p', {}, 'عم حمّل…'));
    loadStories().then((stories) => {
      if (!UI.alive(token)) return;
      const i = stories.findIndex((x) => x.id === id);
      if (i < 0) return storiesPage();
      const story = stories[i];
      const after = stories[i + 1];
      const text = [
        h('p', { class: 'crumb' }, h('a', { href: '#stories' }, 'كل القصص')),
        h('h1', {}, story.title), en(story.en), h('p', { class: 'muted' }, story.when), story.body.map((p) => h('p', {}, p)),
      ];
      const share = UI.share(`story/${story.id}/`, story.title);
      const more = [story.moves || !share ? null : h('p', {}, share), after ? h('p', {}, h('a', { href: `#story-${after.id}` }, `القصة الجاية: ${after.title}`)) : null];
      if (story.id === 'mazen') return fill(main, root.People.celebrate(true), h('article', { class: 'reading' }, text[0], story.body.map((p) => h('p', {}, p)), h('p', {}, h('a', { class: 'btn primary', href: '#puzzles' }, 'ابدأ متله: حلّ ألغاز')), more));
      if (!story.moves) return fill(main, h('article', { class: 'reading' }, text, more));

      const moves = story.moves.split(' ');
      const host = h('div', {});
      const panel = h('article', { class: 'panel' });
      main.replaceChildren(h('div', { class: 'stage' }, host, panel));
      const board = createBoard(host, () => {});
      let at = 0, timer = null;
      const stop = () => { clearInterval(timer); timer = null; };
      function show(n) {
        at = Math.max(0, Math.min(moves.length, n));
        const chess = new Chess();
        let m = null;
        for (const move of moves.slice(0, at)) m = chess.move(move);
        board.set(chess, { last: m ? [m.from, m.to] : [] });
        if (at === moves.length) stop();
        const number = at ? `${Math.ceil(at / 2)}${at % 2 ? '.' : '…'} ${moves[at - 1]}` : 'البداية';
        fill(panel, text,
          h('p', { class: 'ticker' }, h('bdi', { dir: 'ltr' }, number), h('span', {}, `${at} من ${moves.length}`)),
          h('div', { class: 'row' },
            btn(timer ? 'وقّف' : at === moves.length ? 'أعدها' : 'شغّل المباراة', play, 'btn primary'),
            btn('السابق', () => { stop(); show(at - 1); }, 'btn', { disabled: at === 0 }),
            btn('التالي', () => { stop(); show(at + 1); }, 'btn', { disabled: at === moves.length }),
            h('a', { class: 'btn', href: `#analysis-story-${story.id}` }, 'حلّلها بالمحرك'), share),
          h('a', { class: 'btn', href: `#champion-${story.id}` }, 'العب مكان البطل'),
          more);
      }
      function play() {
        if (timer) { stop(); return show(at); }
        if (at === moves.length) at = 0;
        timer = setInterval(() => { if (!UI.alive(token)) return stop(); show(at + 1); }, 900);
        show(at + 1);
      }
      show(0);
    }).catch(() => { if (UI.alive(token)) fill(main, h('p', { class: 'bad' }, 'ما قدرت حمّل القصة. حدّث الصفحة.')); });
  }
  function analysisPage(id) {
    if (id === 'setup') return root.Setup.play();
    if (id && id.startsWith('story-')) {
      const token = UI.view;
      return loadStories().then((stories) => {
        const s = stories.find((x) => x.id === id.slice(6));
        if (UI.alive(token)) Game.game(s && s.moves ? { mode: 'analysis', moves: s.moves.split(' '), color: 'w', title: s.title } : { mode: 'analysis', color: 'w' });
      }).catch(() => { if (UI.alive(token)) Game.game({ mode: 'analysis', color: 'w' }); });
    }
    const saved = id && Store.games.find((g) => String(Date.parse(g.played_at)) === id);
    Game.game(saved ? { mode: 'analysis', moves: saved.moves.split(' '), color: saved.color, title: 'تحليل مباراتك', mine: true } : { mode: 'analysis', color: 'w' });
  }

  // ---------- الموسوعة والأخبار والمباريات ----------
  function library() {
    fill(main,
      h('h1', {}, 'الموسوعة'),
      h('ul', { class: 'rows' },
        linkRow('openings', 'B', 'كل الافتتاحيات', 'أكتر من 3800 خط بأسمائهم'),
        linkRow('lesson-notation', 'P', 'كيف تقرا النقلات', 'الرموز والمربعات'),
        linkRow('cat-endgame', 'K', 'النهايات', 'المات، لوسينا، فيليدور'),
        linkRow('videos', 'N', 'فيديوهات بالعربي', 'شرح من الصفر للنهايات'),
        linkRow('people', 'R', 'لاعبين من البلاد العربية', 'GM وIM وكل الألقاب، وشو يعني كل لقب'),
        linkRow('stories', 'Q', 'قصص', 'مباريات وحكايات من التاريخ')),
      h('h2', {}, 'قاموس المصطلحات'),
      h('dl', { class: 'glossary' }, GLOSSARY.map(([term, meaning]) => h('div', {}, h('dt', {}, term), h('dd', {}, meaning)))),
      h('h2', {}, 'أبطال العالم'),
      h('ol', { class: 'champions' }, CHAMPIONS.slice().reverse().map(([year, name, country, note, latin]) => h('li', {},
        h('b', {}, year), h('strong', {}, name, ' ', en(latin)), h('span', {}, `${country}. ${note}`)))),
      h('h2', {}, 'الحقوق'),
      h('ul', {}, [
        ['القطع: Staunty من مشروع Lichess وتعديل cm-chessboard، رخصة CC BY-NC-SA 4.0 (غير تجارية)', 'https://github.com/shaack/cm-chessboard'],
        ['المحرك: Stockfish.js، رخصة GPL-3.0', 'https://github.com/nmrugg/stockfish.js'],
        ['الخطوط: Markazi Text وIBM Plex Sans Arabic، رخصة SIL OFL 1.1', 'https://openfontlicense.org/'],
        ['الألغاز: من قاعدة ألغاز Lichess المفتوحة، رخصة CC0', 'https://database.lichess.org/#puzzles'],
        ['أسماء الافتتاحيات: lichess-org/chess-openings، رخصة CC0', 'https://github.com/lichess-org/chess-openings'],
      ].map(([text, url]) => h('li', {}, h('a', { href: url, target: '_blank', rel: 'noopener' }, text)))),
    );
  }

  function newsPage() {
    const token = UI.view;
    fill(main, h('h1', {}, 'الأخبار'), h('p', {}, 'عم حمّل…'));
    loadNews().then((news) => {
      if (!UI.alive(token)) return;
      fill(main, h('h1', {}, 'الأخبار'),
        h('p', { class: 'muted' }, `آخر تحديث: ${new Date(news.updated).toLocaleDateString('ar', { day: 'numeric', month: 'long', year: 'numeric' })}.`),
        h('div', { class: 'cards' }, news.items.map(newsCard)));
    }).catch(() => { if (UI.alive(token)) fill(main, h('h1', {}, 'الأخبار'), h('p', { class: 'bad' }, 'ما قدرت حمّل الأخبار. حدّث الصفحة.')); });
  }

  // ---------- الإعدادات: لون الرقعة والمظهر ----------
  function settings() {
    const host = document.getElementById('settings');
    const apply = () => {
      document.documentElement.dataset.board = Store.pref('board', 'green');
      // بدون اختيار محفوظ منمشي على إعداد الجهاز
      const theme = Store.pref('theme', null) || (root.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
      document.documentElement.dataset.theme = theme;
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'light' ? '#ecede6' : '#0f151c');
    };
    // مربعات صغيرة بألوان الرقعة الحقيقية بدل القائمة
    const boardSwatches = () => {
      const current = () => Store.pref('board', 'green');
      const buttons = [['green', 'أخضر'], ['wood', 'خشبي'], ['blue', 'أزرق'], ['purple', 'بنفسجي']].map(([id, name]) =>
        btn('', () => {
          Store.setPref('board', id);
          apply();
          buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
        }, 'swatch', { 'data-id': id, title: name, 'aria-label': `رقعة ${name}`, 'aria-pressed': String(current() === id) }));
      return h('div', { class: 'swatches', role: 'group', 'aria-label': 'لون الرقعة' }, buttons);
    };
    // زر واحد بيقلب بين الغامق والفاتح، ومكتوب عليه المظهر اللي رح ينقلك إله
    const themeButton = () => {
      const name = () => (document.documentElement.dataset.theme === 'light' ? 'مظهر غامق' : 'مظهر فاتح');
      const button = btn(name(), () => {
        Store.setPref('theme', document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
        apply();
        button.textContent = name();
      });
      return button;
    };
    apply();
    root.matchMedia('(prefers-color-scheme: light)').addEventListener('change', apply);
    fill(host,
      boardSwatches(),
      themeButton());
  }

  function route() {
    UI.view++;
    const { page, id } = parse();
    drawNav();
    const pages = { home, learn, plan: planPage, cat: () => category(id), answers: () => root.AnswersPage.page(id), lesson: () => lessonPage(id), play: () => playPage(id), analysis: () => analysisPage(id), setup: () => root.Setup.page(), openings: Pages.openings, library, people: () => root.People.people(id), videos: () => root.People.videos(), online: () => Lobby(...id.split('-')), stories: storiesPage, story: () => storyPage(id), news: newsPage, profile: () => root.Profile.page(id), games: () => root.Profile.page('games'), u: () => root.Profile.player(id), send: () => root.Send.page(id), inbox: () => root.Send.inbox(), race: () => root.Moments.race(id), level: () => root.Level(), champion: () => root.Moments.heroes(id), puzzles: () => root.Puzzles(id) };
    (pages[page] || home)();
    window.scrollTo(0, 0);
    root.dispatchEvent(new Event('raqaati:page'));
  }

  // تنزيل على الموبايل وتشغيل بدون نت (مش جوا claude.ai)
  if (!root.claude && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  async function boot(data) {
    settings();
    if (data && data.page) { restored = data; history.replaceState(null, '', data.page); }
    try {
      const sprite = await (await fetch('assets/pieces.svg')).text();
      const svg = new DOMParser().parseFromString(sprite, 'image/svg+xml').documentElement;
      svg.setAttribute('class', 'sprite');
      svg.setAttribute('aria-hidden', 'true');
      document.body.append(document.importNode(svg, true));
    } catch { /* بدون القطع منكمّل */ }
    Store.onChange(() => { drawNav(); root.Moments.check(); });
    // الرقعة بتنتقل من صفحة لصفحة بدل ما تختفي وترجع
    window.addEventListener('hashchange', () => {
      if (!document.startViewTransition || document.hidden || root.matchMedia('(prefers-reduced-motion: reduce)').matches) return route();
      const move = document.startViewTransition(route);
      move.ready.catch(() => {});
      move.finished.catch(() => {});
    });
    document.querySelector('.skip').addEventListener('click', (e) => { e.preventDefault(); main.focus(); });
    root.Account.start();
    route();
    Store.connect();
  }

  if (root.claude?.hot?.ready) root.claude.hot.ready(boot);
  else boot(root.claude?.hot?.data);
})(this);

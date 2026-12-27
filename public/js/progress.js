// التقدّم اللي بيبيّن: أيام ورا بعض، مسار الدروس، وشاشة الفوز. النقاط والألقاب نفسها بـ challenge.js
(function (root) {
  'use strict';
  const { UI, Store, Challenge, Moments, Profile, Plan, Sound } = root;
  const { h, fill, btn, icon } = UI;
  const calm = () => root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const today = () => Challenge.dayNumber(new Date());
  const LETTERS = ['خ', 'ج', 'س', 'ح', 'ن', 'ت', 'ر']; // يوم الصفر (1970/1/1) كان خميس
  const inRow = (n) => (n < 2 ? 'أول يوم بالسلسلة' : `${Challenge.days(n)} ورا بعض`);
  const rested = (n) => (n === 1 ? 'يوم راحة' : 'يومين راحة');

  // ---------- أيام ورا بعض ----------
  function week() {
    const t = today(), days = Profile.days(), run = Profile.streaks(days, t);
    return h('ol', { class: 'week', 'aria-hidden': 'true' }, Array.from({ length: 7 }, (_, i) => t - 6 + i).map((d) => {
      const on = !!days[d], off = !on && run.rests.includes(d);
      return h('li', { class: (on ? 'on' : off ? 'rest' : '') + (d === t ? ' today' : '') }, h('i', {}, on ? '✓' : off ? '–' : ''), h('span', {}, LETTERS[d % 7]));
    }));
  }
  function strip() {
    const t = today(), days = Profile.days(), run = Profile.streaks(days, t), r = Challenge.rank(Moments.facts());
    const text = days[t] ? 'اليوم انحسب. نشوفك بكرا.' : run.now ? 'درس أو لغز واحد، واليوم بينحسب.' : 'درس أو لغز واحد، وبتبلّش من اليوم.';
    return h('section', { class: 'strip', 'aria-label': 'تقدّمك' },
      h('div', { class: 'strip-days' }, h('div', {}, h('strong', {}, run.now ? inRow(run.now) : 'ابدأ سلسلة أيامك'), h('span', {}, text, run.rest ? ` معك ${rested(run.rest)}.` : '')), week()),
      h('a', { class: 'strip-rank', href: '#profile' }, icon(r.now.piece), h('span', {}, h('strong', {}, `لقبك: ${r.now.name}`), h('progress', { value: r.part, max: 1, 'aria-label': 'تقدّمك للّقب الجاي' }), h('span', {}, r.next ? `باقي ${r.left} نقطة لتصير ${r.next.name}` : 'أعلى لقب. الرقعة إلك.'))),
      root.Remind?.block(true));
  }

  // ---------- المسار: وحدة ورا وحدة، وكل وحدة إلها وسام ----------
  function path() {
    const cats = root.CATEGORIES, next = Plan.nextLesson();
    const core = (c) => c.lessons.filter((l) => !l.more), left = (c) => core(c).filter((l) => !Store.done.has(l.id)).length;
    let unit = cats.find((c) => c.lessons.some((l) => l.id === next)) || cats[0], all = false;
    const host = h('section', { class: 'path' });
    function draw() {
      const list = core(unit), done = list.length - left(unit), medal = Challenge.MEDALS.find((m) => m.id === 'unit-' + unit.id);
      const now = list.find((l) => l.id === next) || list.find((l) => !Store.done.has(l.id));
      // المخلّص بالأول بينطوي، حتى يضل درسك قدّامك
      const first = list.findIndex((l) => !Store.done.has(l.id)), hide = all || first < 3 ? 0 : first - 1;
      fill(host,
        h('div', { class: 'units', role: 'group', 'aria-label': 'الوحدات' }, cats.map((c, i) => btn([h('b', {}, left(c) ? i + 1 : '✓'), c.title], () => { unit = c; all = false; draw(); }, 'unit', { 'aria-pressed': String(c === unit) }))),
        h('div', { class: 'unit-head' }, h('h2', {}, unit.title), h('span', {}, `${done} من ${list.length}`), h('progress', { value: done, max: list.length, 'aria-label': 'تقدّمك بالوحدة' })),
        hide > 0 && btn(`ورجيني اللي خلّصتهن (${hide})`, () => { all = true; draw(); }, 'btn unfold'),
        h('ol', { class: 'steps' }, list.map((l, i) => {
          if (i < hide) return null;
          const ok = Store.done.has(l.id);
          return h('li', { class: ok ? 'done' : l === now ? 'now' : '', style: `--bend:${[0, 1, 2, 3, 2, 1][i % 6]}` },
            h('a', { href: `#lesson-${l.id}` }, h('span', { class: 'node', 'aria-hidden': 'true' }, ok ? '✓' : icon('PNBRQK'[i % 6])),
              h('span', { class: 'text' }, h('strong', {}, l.title, ok && h('span', { class: 'sr' }, ' (خلصت)')), l === now ? h('span', { class: 'go' }, 'ابدأ من هون') : h('span', { class: 'en', dir: 'ltr', lang: 'en' }, l.en))));
        }), medal && h('li', { class: 'prize' + (left(unit) ? '' : ' won'), style: `--bend:${[0, 1, 2, 3, 2, 1][list.length % 6]}` },
          h('div', {}, h('span', { class: 'node', 'aria-hidden': 'true' }, icon(medal.icon)), h('span', { class: 'text' }, h('strong', {}, `وسام «${medal.name}»`), h('span', {}, left(unit) ? 'بتاخده لما تخلّص الوحدة' : 'صار إلك'))))),
        unit.lessons.length > list.length && h('p', {}, h('a', { href: `#cat-${unit.id}` }, `كل دروس ${unit.title} (${unit.lessons.length})`)));
    }
    draw();
    return host;
  }

  // ---------- الفوز ----------
  // بتشغّل الشغل اللي بيعطي نقاط، وبترجّع شو كسب اللاعب منه
  function earn(work) {
    const before = Challenge.rank(Moments.facts()), won = Moments.collect(work), after = Challenge.rank(Moments.facts());
    return { before, after, gain: after.points - before.points, won };
  }
  const prizes = (won) => won.length > 0 && h('ul', { class: 'prizes' }, won.map(([icon, text]) => h('li', {}, h('span', { class: 'medal got', 'aria-hidden': 'true' }, icon), text)));
  function bar({ before, after }) {
    const from = before.at === after.at ? before.part : 0, el = h('progress', { value: from, max: 1, 'aria-label': 'تقدّمك للّقب الجاي' });
    if (calm()) el.value = after.part;
    else { const t0 = performance.now() + 450; const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 800)); el.value = from + (after.part - from) * (1 - (1 - k) ** 3); if (k < 1 && (el.isConnected || t < t0)) requestAnimationFrame(step); }; requestAnimationFrame(step); }
    return h('div', { class: 'win-bar' }, h('span', {}, icon(after.now.piece), after.now.name), el, h('span', {}, after.next ? [icon(after.next.piece), after.next.name] : 'القمة'));
  }
  // سطر بآخر الشرح: ما بيغطّي ع آخر نقلة
  const note = (got) => h('div', { class: 'reward' }, h('b', {}, `+${got.gain} نقاط`), h('span', {}, inRow(Profile.streaks(Profile.days(), today()).now)), prizes(got.won));

  const sheet = h('dialog', { class: 'win', 'aria-label': 'مبروك' });
  document.body.append(sheet);
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
  root.addEventListener('hashchange', () => sheet.open && sheet.close());
  function party(title, text, got, next) {
    if (sheet.open) return;
    const run = Profile.streaks(Profile.days(), today());
    const close = () => sheet.close();
    fill(sheet,
      !calm() && h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 24 }, (_, i) => h('i', { style: `--x:${(i + Math.random()) * 4}%;--d:${Math.random() * 1100 | 0}ms;--r:${Math.random() * 360 | 0}deg` }))),
      h('span', { class: 'win-piece', 'aria-hidden': 'true' }, icon((got?.after || Challenge.rank(Moments.facts())).now.piece)),
      h('h2', {}, title), text && h('p', {}, text),
      got?.gain > 0 && h('b', { class: 'win-gain' }, `+${got.gain} نقاط`),
      got?.gain > 0 && bar(got), got && prizes(got.won),
      h('div', { class: 'win-week' }, h('strong', {}, inRow(run.now)), week()),
      h('div', { class: 'win-row' }, next && h('a', { class: 'btn primary big', href: next[0], onclick: close }, next[1]), btn(next ? 'خليني هون' : 'تمام', close, next ? 'btn' : 'btn primary big')));
    sheet.showModal();
    Sound.play('win');
    Sound.buzz('good');
  }
  // خطة اليوم: احتفال مرة وحدة باليوم
  function planDone() {
    if (!Plan.complete(Plan.today()) || Store.pref('planParty', 0) === today()) return;
    Store.setPref('planParty', today());
    party('خلّصت خطة اليوم!', 'درس وألغاز ولعب. بكرا بتجيك خطة جديدة.', null, null);
  }
  root.Progress = { strip, path, earn, note, party, planDone };
})(this);

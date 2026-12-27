// الإشعارات: موعد واحد باليوم بالوقت اللي بتختاره، وإنت بتختار شو بيوصلك. الاختيار لهالجهاز وبس
(function (root) {
  'use strict';
  const TOPICS = [
    [1, 'التذكير اليومي', 'سلسلتك، المراجعة، ولغز اليوم. إذا لعبت قبله، بيسكت.'],
    [2, 'ملخص الأسبوع', 'كل جمعة: كم يوم لعبت وشو خلّصت.'],
    [4, 'دروس وقصص جديدة', 'لما ننزّل شي جديد.'],
    [8, 'الأخبار الكبيرة', 'متل فوز بطل عربي. مو كل خبر.'],
  ];
  // at: الموعد الجاي. since: أول تذكير، وبيستنى لبكرا إذا لعبت اليوم. week: ملخص الجمعة إذا في شي ينحكى
  function times(hour, now, days, dayOf) {
    const slot = (plus) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + plus, hour);
    const first = slot(0) > now ? 0 : 1, friday = first + (5 - slot(first).getDay() + 7) % 7;
    const end = dayOf(slot(friday)), busy = Object.keys(days).some((d) => days[d] && +d > end - 7 && +d <= end);
    return { at: slot(first).getTime(), since: slot(days[dayOf(now)] ? 1 : first).getTime(), week: busy ? slot(friday).getTime() : 0 };
  }
  if (typeof module !== 'undefined') { module.exports = { times }; return; }

  const { Store, UI, Profile, Challenge } = root;
  const { h, fill, btn } = UI;
  const KEY = 'remind';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const write = (x) => { try { localStorage.setItem(KEY, JSON.stringify(x)); } catch { /* التخزين مسكّر */ } };
  const site = !root.claude && !!root.Account?.available; // النسخة اللي عندها خادم
  const able = site && 'serviceWorker' in navigator && 'PushManager' in root && 'Notification' in root;
  const apple = () => site && !able && root.Install?.where(navigator) === 'ios' && !root.Install.installed();
  const call = (path, body) => fetch('api/push/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => { if (!r.ok) throw new Error(r.status); });
  const isOn = () => able && !!read().hour && Notification.permission === 'granted';
  const today = () => Challenge.dayNumber(new Date());

  // الجهاز بيكتب نص الإشعار من هون (sw.js)، فما بيطلع شي من تقدّمك لبرّا
  async function note() {
    const run = Profile.streaks(Profile.days(), today()), last = Math.max(0, ...Object.keys(Profile.days()).map(Number));
    const due = Object.values(Store.pref('answersDue', {})).map((x) => x?.[1]).filter(Number.isInteger);
    const cache = await caches.open('raqaati-note');
    const days = Object.fromEntries(Object.entries(Profile.days()).filter(([d]) => +d > today() - 21));
    await cache.put('note.json', new Response(JSON.stringify({ run: run.now, last, rest: run.rest + run.rests.filter((d) => d > last).length, due, days, near: near(), topics: read().topics || 1, seen: Date.now() })));
  }
  // وسام أو لقب صار قريب
  function near() {
    const facts = root.Moments.facts(), rank = Challenge.rank(facts);
    for (const c of root.CATEGORIES) {
      const core = c.lessons.filter((l) => !l.more), left = core.filter((l) => !Store.done.has(l.id)).length;
      const medal = Challenge.MEDALS.find((m) => m.id === 'unit-' + c.id);
      if (medal && left && left <= 2 && left < core.length) return { left: left === 1 ? 'درس واحد' : 'درسين', name: `لوسام «${medal.name}»`, hash: '#learn' };
    }
    return rank.next && rank.left <= 15 ? { left: rank.left === 1 ? 'نقطة وحدة' : rank.left === 2 ? 'نقطتين' : `${rank.left} ${rank.left <= 10 ? 'نقاط' : 'نقطة'}`, name: `للقب «${rank.next.name}»`, hash: '#puzzles' } : null;
  }
  async function subscribe() {
    const { key } = await (await fetch('api/push/key', { cache: 'no-store' })).json();
    const { pushManager } = await navigator.serviceWorker.ready;
    const options = { userVisibleOnly: true, applicationServerKey: key };
    try { return await pushManager.subscribe(options); } catch (e) {
      const old = await pushManager.getSubscription(); // مشترك بمفتاح قديم
      if (!old) throw e;
      await old.unsubscribe();
      return pushManager.subscribe(options);
    }
  }
  async function plan(force) {
    const { hour, topics = 1 } = read();
    if (!hour) return;
    await note();
    const body = { ...times(hour, new Date(), Profile.days(), Challenge.dayNumber), topics }, key = JSON.stringify([body, today()]);
    if (!force && read().key === key) return;
    const sub = await subscribe();
    await call('on', { endpoint: sub.endpoint, ...body });
    if (read().hour) write({ ...read(), key });
  }
  let timer = 0;
  const later = () => { if (isOn()) { clearTimeout(timer); timer = setTimeout(() => plan().catch(() => {}), 1500); } };
  async function start(hour = 19) {
    if (await Notification.requestPermission() !== 'granted') return 'blocked';
    write({ hour, topics: 1 });
    try { await plan(true); } catch (e) { write({}); throw e; }
    UI.track('remind_on');
    return 'on';
  }
  async function stop() {
    write({ no: 1 });
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (!sub) return;
    await sub.unsubscribe(); // حتى بلا نت: الجهاز ما عاد يستقبل شي
    call('off', { endpoint: sub.endpoint }).catch(() => {});
  }

  // إذا ما وصل التغيير للخادم، منرجّع الاختيار القديم
  async function change(patch) {
    const old = read();
    write({ ...old, ...patch });
    try { await plan(true); } catch (e) { write(old); throw e; }
  }
  const toggle = (bit) => { const next = (read().topics || 1) ^ bit; return next ? change({ topics: next }) : stop(); };

  const clock = (x) => new Date(2000, 0, 1, x).toLocaleTimeString('ar-SY-u-nu-latn', { hour: 'numeric' });
  // small: السطر الصغير تحت السلسلة، بيختفي إذا قلت لأ أو اشتغل. الكامل بالبروفايل
  function block(small) {
    if (!able && !(!small && apple())) return null;
    if (small && (isOn() || read().no || Notification.permission === 'denied')) return null;
    const host = h('section', { class: small ? 'remind small' : 'remind' });
    let busy = false, said = '';
    const act = (work) => async () => {
      if (busy) return;
      busy = true; said = ''; draw();
      try { if (await work() === 'blocked') said = Notification.permission === 'denied' ? '' : 'ما وافقت ع الإشعارات. فيك تجرّب مرة تانية.'; } catch { said = 'ما زبطت. شوف النت وجرّب مرة تانية.'; }
      busy = false; draw();
    };
    function draw() {
      const on = isOn(), title = small ? h('strong', {}, on ? `تمام، منذكّرك ${clock(read().hour)}` : 'ذكّرني كل يوم') : h('h2', {}, 'الإشعارات');
      if (!able) return fill(host, title, h('p', {}, 'ع الآيفون، الإشعارات بتشتغل بس لما يكون رقعتي تطبيق ع شاشتك.'), btn('كيف بنزّله؟', () => root.Install.open(), 'btn primary'));
      if (Notification.permission === 'denied') return fill(host, title, h('p', {}, 'الإشعارات مسكّرة لرقعتي من إعدادات المتصفح. افتحها من هونيك وارجع لهون.'));
      fill(host, small ? h('div', {}, title, h('span', {}, on ? ['فيك كمان تختار ملخص الأسبوع والدروس الجديدة والأخبار. ', h('a', { href: '#profile-alerts' }, 'اختار من هون')] : 'إشعار واحد المسا، وبيسكت إذا لعبت.')) : [title, h('p', {}, on ? 'اختار شو بدك يوصلك. مهما اخترت، إشعار واحد باليوم وبس.' : 'إشعار واحد باليوم حتى ما تنقطع سلسلتك. إذا لعبت قبله، ما بيوصلك.')],
        said && h('p', { class: 'account-error', role: 'alert' }, said),
        on ? !small && [
          h('div', { class: 'topics' }, TOPICS.map(([bit, name, about]) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!((read().topics || 1) & bit), disabled: busy, onchange: act(() => toggle(bit)) }), h('span', {}, h('strong', {}, name), h('small', {}, about))))),
          h('div', { class: 'row' },
            h('label', { class: 'remind-hour' }, 'حوالي الساعة ', h('select', { disabled: busy, onchange: (e) => { const hour = +e.target.value; act(() => change({ hour }))(); } }, Array.from({ length: 15 }, (_, i) => i + 8).map((x) => h('option', { value: x, selected: x === read().hour }, clock(x))))),
            btn('وقّف الإشعارات', act(stop), 'btn', { disabled: busy }))]
          : h('div', { class: 'row' }, btn(busy ? 'لحظة…' : 'ذكّرني', act(() => start()), 'btn primary', { disabled: busy }), small && btn('لأ', () => { write({ no: 1 }); host.remove(); }, 'btn')));
    }
    draw();
    return host;
  }
  if (able) { Store.onTouch = later; later(); }
  root.Remind = { block };
})(this);

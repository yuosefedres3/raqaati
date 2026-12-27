// «ذكّرني»: إشعار واحد باليوم بالوقت اللي بتختاره، وبيسكت إذا لعبت قبله. الاختيار لهالجهاز وبس
(function (root) {
  'use strict';
  // التذكير الجاي: اليوم إذا لسا ما لعبت والوقت ما راح، وإلا بكرا
  function nextAt(hour, now, played) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour);
    if (played || at <= now) at.setDate(at.getDate() + 1);
    return at.getTime();
  }
  if (typeof module !== 'undefined') { module.exports = { nextAt }; return; }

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
    await cache.put('note.json', new Response(JSON.stringify({ run: run.now, last, rest: run.rest + run.rests.filter((d) => d > last).length, due })));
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
    const { hour } = read();
    if (!hour) return;
    await note();
    const at = nextAt(hour, new Date(), !!Profile.days()[today()]), day = today();
    if (!force && read().at === at && read().day === day) return;
    const sub = await subscribe();
    await call('on', { endpoint: sub.endpoint, at });
    if (read().hour) write({ hour, at, day });
  }
  let timer = 0;
  const later = () => { if (isOn()) { clearTimeout(timer); timer = setTimeout(() => plan().catch(() => {}), 1500); } };
  async function start(hour = 19) {
    if (await Notification.requestPermission() !== 'granted') return 'blocked';
    write({ hour });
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
      const on = isOn(), title = small ? h('strong', {}, on ? `تمام، منذكّرك ${clock(read().hour)}` : 'ذكّرني كل يوم') : h('h2', {}, 'التذكير اليومي');
      if (!able) return fill(host, title, h('p', {}, 'ع الآيفون، الإشعارات بتشتغل بس لما يكون رقعتي تطبيق ع شاشتك.'), btn('كيف بنزّله؟', () => root.Install.open(), 'btn primary'));
      if (Notification.permission === 'denied') return fill(host, title, h('p', {}, 'الإشعارات مسكّرة لرقعتي من إعدادات المتصفح. افتحها من هونيك وارجع لهون.'));
      fill(host, small ? h('div', {}, title, h('span', {}, on ? 'بتغيّر الوقت أو بتسكّره من بروفايلك.' : 'إشعار واحد المسا، وبيسكت إذا لعبت.')) : [title, h('p', {}, on ? 'إشعار واحد باليوم. إذا لعبت قبله، ما بيوصلك.' : 'إشعار واحد باليوم حتى ما تنقطع سلسلتك. إذا لعبت قبله، ما بيوصلك.')],
        said && h('p', { class: 'account-error', role: 'alert' }, said),
        on ? !small && h('div', { class: 'row' },
          h('label', { class: 'remind-hour' }, 'حوالي الساعة ', h('select', { disabled: busy, onchange: (e) => { const hour = +e.target.value; act(async () => { write({ hour }); await plan(true); })(); } }, Array.from({ length: 15 }, (_, i) => i + 8).map((x) => h('option', { value: x, selected: x === read().hour }, clock(x))))),
          btn('وقّف التذكير', act(stop), 'btn', { disabled: busy }))
          : h('div', { class: 'row' }, btn(busy ? 'لحظة…' : 'ذكّرني', act(() => start()), 'btn primary', { disabled: busy }), small && btn('لأ', () => { write({ no: 1 }); host.remove(); }, 'btn')));
    }
    draw();
    return host;
  }
  if (able) { Store.onTouch = later; later(); }
  root.Remind = { block };
})(this);

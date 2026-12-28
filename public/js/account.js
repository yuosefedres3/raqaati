// الحساب (اختياري): بيخلّي التقدّم يمشي مع اللاعب على كل أجهزته. المتصفح بيضل الأساس، والخادم نسخة بتندمج معه
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined';
  // شغلات بتخصّ هالجهاز وبس
  const LOCAL = ['turn', 'counted', 'current', 'last-room', 'sound', 'theme', 'board', 'setup-mode'];

  // ---------- الدمج ----------
  const each = (a, b, pick) => Object.fromEntries([...new Set([...Object.keys(a || {}), ...Object.keys(b || {})])].map((k) => [k, pick(a?.[k], b?.[k])]));
  const most = (a, b) => Math.max(a || 0, b || 0);
  const RULES = {
    race: most, pawn: most, planParty: most, brilliants: most,
    since: (a, b) => Math.min(a || b, b || a),
    days: (a, b) => each(a, b, most), heroes: (a, b) => each(a, b, most), phases: (a, b) => each(a, b, most),
    record: (a, b) => ({ by: each(a.by, b.by, (x, y) => [0, 1, 2].map((i) => most(x?.[i], y?.[i]))), best: (a.best?.elo || 0) > (b.best?.elo || 0) ? a.best : b.best || a.best || null }),
    medals: (a, b) => ({ ids: [...new Set([...(b.ids || []), ...(a.ids || [])])], rank: most(a.rank, b.rank) }),
    answers: (a, b) => [...new Set([...b, ...a])], answersDue: (a, b) => each(a, b, (x, y) => (!x || (y && y[1] > x[1]) ? y : x)),
  };
  // mine: اللي على الجهاز، theirs: اللي بالحساب، dirty: شو تغيّر على الجهاز من آخر مزامنة، first: أول مرة منربط هالجهاز
  function merge(mine, theirs, dirty = {}, first = false) {
    if (!theirs) return mine;
    const a = mine.prefs, b = theirs.prefs, prefs = {};
    // التقييم وخطه لازم يجوا من نفس الجهاز: الجهاز اللي لعب أكتر
    const ahead = { play: a.rating?.games || 0, puzzles: a.puzzles?.games || 0 }, behind = { play: b.rating?.games || 0, puzzles: b.puzzles?.games || 0 };
    const local = (kind, key) => ahead[kind] > behind[kind] || (ahead[kind] === behind[kind] && !!dirty[key]);
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(key in b) || b[key] === null) { prefs[key] = a[key] ?? null; continue; }
      if (!(key in a) || a[key] === null) { prefs[key] = dirty[key] ? null : b[key]; continue; }
      if (RULES[key]) prefs[key] = RULES[key](a[key], b[key]);
      else if (key === 'rating') prefs[key] = local('play', key) ? a[key] : b[key];
      else if (key === 'puzzles') prefs[key] = local('puzzles', key) ? a[key] : b[key];
      else if (key === 'history') prefs[key] = Object.assign({}, b[key], a[key], !local('play', 'rating') && b[key].play && { play: b[key].play }, !local('puzzles', 'puzzles') && b[key].puzzles && { puzzles: b[key].puzzles });
      else if (first && key === 'mistakes') prefs[key] = [...b[key], ...a[key].filter((x) => !b[key].some((y) => y.id === x.id))];
      else if (first && key === 'boards') prefs[key] = { active: b[key].active, list: [...b[key].list, ...a[key].list.filter((x) => x.moves?.length && !b[key].list.some((y) => y.id === x.id))] };
      else prefs[key] = dirty[key] ? a[key] : b[key];
    }
    const games = new Map([...theirs.games, ...mine.games].map((g) => [`${g.played_at}|${g.moves}`, g]));
    return { app: 'raqaati', version: 1, done: [...new Set([...theirs.done, ...mine.done])], games: [...games.values()].sort((x, y) => y.played_at.localeCompare(x.played_at)).slice(0, 100), prefs };
  }
  if (node) { module.exports = { merge, LOCAL }; return; }

  // ---------- المزامنة ----------
  const { Store } = root;
  const API = 'api/account/';
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* التخزين مسكّر */ } };
  const available = !root.claude && (location.hostname === 'raqaati.pages.dev' || (location.hostname === 'localhost' && !!read('account-dev')));
  const me = () => read('account'); // { id, version, slug }
  const dirty = () => read('account-dirty') || {};
  const call = (path, method = 'GET', body) => fetch(API + path, { method, cache: 'no-store', headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(body || {}) });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let state = 'idle', busy = null, timer = 0, last = 0; // state: idle | saving | offline | expired | full

  function snapshot() {
    const data = Store.exportData();
    for (const k of LOCAL) delete data.prefs[k];
    return data;
  }
  const tell = (next) => { state = next; root.dispatchEvent(new Event('raqaati:account')); };

  async function run() {
    tell('saving');
    for (let tries = 0; tries < 4; tries++) {
      let mine = me();
      if (!mine) return tell('idle');
      const res = await call('sync' + (mine.id ? `?have=${mine.id}.${mine.version}` : ''));
      if (res.status === 401) {
        if (!mine.id) { write('account', null); write('account-dirty', null); }
        return tell(mine.id ? 'expired' : 'idle');
      }
      if (!res.ok) throw new Error(res.status);
      const got = await res.json();
      if (mine.id && mine.id !== got.id) { // دخل حساب تاني على نفس الجهاز: تقدّم الأول محفوظ عند صاحبه
        Store.wipe();
        write('account-dirty', null);
        mine = { id: got.id, version: -1 };
      }
      const first = !mine.id, before = dirty();
      if ('data' in got) {
        const now = snapshot(), merged = merge(now, got.data, before, first);
        if (JSON.stringify(merged) !== JSON.stringify(now)) { Store.absorb(merged); root.dispatchEvent(new Event('raqaati:synced')); }
      }
      write('account', { id: got.id, version: got.version, slug: got.slug, owner: got.owner });
      if (!first && !Object.keys(before).length && got.data !== null) break;
      const put = await call('sync', 'PUT', { version: got.version, data: snapshot() });
      if (put.status === 413) return tell('full');
      if (put.status === 409) continue;
      if (put.status === 429) { await wait(3000); continue; }
      if (put.status === 401) return tell('expired');
      if (!put.ok) throw new Error(put.status);
      write('account', { id: got.id, version: (await put.json()).version, slug: got.slug, owner: got.owner });
      const left = dirty();
      for (const [k, n] of Object.entries(before)) if (left[k] === n) delete left[k];
      write('account-dirty', left);
      break;
    }
    last = Date.now();
    tell(Object.keys(dirty()).length ? 'offline' : 'idle');
    if (Object.keys(dirty()).length) later();
  }
  function sync() {
    clearTimeout(timer);
    timer = 0;
    if (!available || !me()) return Promise.resolve();
    busy ||= run().catch(() => tell('offline')).finally(() => { busy = null; });
    return busy;
  }
  const later = () => { timer ||= setTimeout(sync, 15000); };

  async function logout() {
    await busy;
    await sync();
    if (state !== 'idle' || Object.keys(dirty()).length || !(await call('logout', 'POST')).ok) return false; // ما منمسح شي قبل ما ينحفظ
    Store.wipe();
    write('account-dirty', null);
    write('account', null);
    return true;
  }
  async function remove() {
    await busy;
    if (!(await call('delete', 'POST')).ok) return false;
    write('account', null); // تقدّمه بيضل على هالجهاز
    write('account-dirty', null);
    tell('idle');
    return true;
  }
  async function share(on) {
    const res = await call(on ? 'share' : 'unshare', 'POST');
    if (!res.ok) throw new Error(res.status);
    write('account', Object.assign(me(), { slug: (await res.json()).slug }));
  }
  const player = async (id) => { const res = await call('player/' + encodeURIComponent(id)); return res.ok ? res.json() : res.status === 404 ? null : Promise.reject(new Error(res.status)); };

  if (available) {
    Store.onWrite((keys) => {
      if (!me()) return;
      const all = dirty(), news = keys.filter((k) => !LOCAL.includes(k));
      if (!news.length) return;
      for (const k of news) all[k] = (all[k] || 0) + 1;
      write('account-dirty', all);
      later();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden ? Object.keys(dirty()).length : Date.now() - last > 60000) sync();
    });
    root.addEventListener('online', sync);
    // إذا طلع من حسابه أو بدّله بتبويب تاني، هالتبويب لازم ينسى الحساب القديم
    root.addEventListener('storage', (e) => {
      if (e.key !== 'account') return;
      const id = (v) => { try { return JSON.parse(v)?.id || null; } catch { return null; } };
      if (id(e.oldValue) && id(e.oldValue) !== id(e.newValue)) location.reload();
    });
  }
  function start() {
    if (!available) return;
    if (location.hash === '#profile-in') { // راجعين من غوغل
      if (!me()) write('account', { id: '', version: -1, slug: null });
      history.replaceState(null, '', '#profile');
    }
    sync();
  }

  // ---------- الواجهة ----------
  const { h, btn, fill } = root.UI;
  const G = '<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>';
  // غوغل بترفض الدخول من جوّا متصفح تطبيق تاني (تيك توك، X…)، فمنشرح كيف يطلع منه
  const inApp = () => root.Install?.where(navigator) === 'app' && !root.Install.installed();
  const LEAVE = ['اكبس التلات نقط أو زر المشاركة بزاوية الشاشة.', 'اختار «فتح بالمتصفح» (Open in browser).', 'هناك افتح «بروفايلي» وادخل بحسابك.'];
  const STATES = { idle: 'كل تقدّمك محفوظ بحسابك.', saving: 'عم نحفظ تقدّمك…', offline: 'في شغل جديد لسا ما وصل لحسابك. منجرّب مرة تانية لحالنا.', full: 'تقدّمك صار أكبر من المسموح. امسح كم رقعة من «رتّب الرقعة».' };

  function block(failed) {
    if (!available) return null;
    const host = h('section', { class: 'account' });
    let asking = false, error = failed ? 'ما زبط الدخول. جرّب مرة تانية.' : '', copied = false;
    const act = (job) => async (e) => {
      const button = e.currentTarget;
      button.disabled = true;
      error = '';
      try { await job(); } catch { error = 'ما وصلنا للخادم. شوف النت وجرّب مرة تانية.'; }
      draw();
    };
    const login = (text) => {
      const link = h('a', { class: 'btn google', href: API + 'login' });
      link.innerHTML = G;
      link.append(h('span', {}, text));
      return link;
    };
    function draw() {
      const mine = me(), url = mine?.slug && `${location.origin}/#u-${mine.slug}`;
      const problem = h('p', { class: 'account-error', role: 'alert' }, error);
      if (!mine || state === 'expired') {
        return fill(host, h('h2', {}, mine ? 'ادخل مرة تانية' : 'خلّي تقدّمك معك'),
          h('p', {}, mine ? 'خلصت مدة دخولك. شغلك محفوظ على هالجهاز، وبينضاف لحسابك لما تدخل.' : 'ادخل بحساب غوغل، وبتلاقي تقييمك ودروسك ومبارياتك على كل أجهزتك.'),
          inApp() ? h('div', { class: 'me-empty' }, h('p', {}, 'إنت هلأ جوّا متصفح تطبيق تاني، وغوغل ما بتسمح بالدخول منه.'), h('ol', {}, LEAVE.map((x) => h('li', {}, x)))) : login('ادخل بحساب Google'),
          problem,
          h('p', { class: 'muted small' }, 'الحساب اختياري. من غوغل منحفظ رقم حسابك وبس: لا إيميلك ولا اسمك ولا صورتك. ', h('a', { href: 'privacy/' }, 'الخصوصية')));
      }
      fill(host, h('h2', {}, 'حسابك'), h('p', { 'aria-live': 'polite' }, STATES[state]),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: !!mine.slug, onchange: act(() => share(!mine.slug)) }), h('span', {}, 'بروفايلي بينشاف برابط')),
        url ? [h('p', { class: 'muted small' }, 'أي حدا معه الرابط بيشوف اسمك وصورتك وأرقامك ونشاطك. مبارياتك ما بتطلع.'),
          h('div', { class: 'row' }, h('a', { class: 'btn', href: '#u-' + mine.slug }, 'شوفه'),
            btn(copied ? 'انتسخ ✓' : navigator.share ? 'ابعت الرابط' : 'انسخ الرابط', async () => {
              try { if (navigator.share) await navigator.share({ title: 'بروفايلي على رقعتي', url }); else { await navigator.clipboard.writeText(url); copied = true; draw(); } } catch (e) { if (e.name !== 'AbortError') prompt('انسخ الرابط:', url); }
            }, 'btn primary'))]
          : h('p', { class: 'muted small' }, 'هلأ ما حدا بيشوفه غيرك.'),
        problem,
        asking ? h('div', { class: 'me-empty' }, h('p', {}, 'بينمسح حسابك وكل اللي محفوظ فيه عنا، وما فيك ترجّعه. تقدّمك على هالجهاز بيضل.'),
          h('div', { class: 'row' }, btn('إي، احذف حسابي', act(async () => { if (!await remove()) throw new Error(); asking = false; }), 'btn danger'), btn('لا', () => { asking = false; draw(); })))
          : h('div', { class: 'row' }, btn('اطلع من الحساب', act(async () => { if (!await logout()) throw new Error(); location.reload(); })), btn('احذف حسابي', () => { asking = true; draw(); }, 'btn')));
    }
    draw();
    const redraw = () => { if (host.isConnected) draw(); else if (shown) root.removeEventListener('raqaati:account', redraw); shown ||= host.isConnected; };
    let shown = false;
    root.addEventListener('raqaati:account', redraw);
    return host;
  }

  root.Account = { available, start, sync, block, player, get linked() { return available && !!me(); }, get owner() { return available && !!me()?.owner; } };
})(this);

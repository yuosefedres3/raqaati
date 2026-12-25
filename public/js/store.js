// حفظ التقدّم والمباريات: قاعدة البيانات أونلاين، أو الخادم المحلي، أو المتصفح.
(function (root) {
  'use strict';
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* التخزين مسكّر */ } };
  const done = new Set(read('done', []));
  let games = read('games', []);
  let mode = 'browser', cloud = null, listener = () => {}, written = () => {};
  let writing = Promise.resolve();

  const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then((r) => { if (!r.ok) throw new Error(r.status); });
  const keyOf = (g) => `${g.played_at}|${g.moves}`;
  // تبويب تاني ممكن يكون كتب من بعدنا
  const refresh = () => { read('done', []).forEach((x) => done.add(x)); mergeGames(read('games', [])); };
  const mergeGames = (list) => {
    const all = new Map(list.concat(games).map((g) => [keyOf(g), g]));
    games = [...all.values()].sort((a, b) => b.played_at.localeCompare(a.played_at)).slice(0, 100);
  };

  // كتابة وحدة بكل مرة، وبتقرا اللي محفوظ قبل ما تكتب حتى ما تمسح شغل جهاز تاني
  function pushCloud() {
    writing = writing.then(async () => {
      const snap = await cloud.get();
      const saved = snap.exists ? snap.data() : {};
      (saved.done || []).forEach((id) => done.add(id));
      mergeGames(saved.games || []);
      await cloud.set({ done: [...done], games });
    }).catch(() => {});
  }

  async function connectCloud() {
    if (!root.claude?.use) return false;
    const [db, user] = await Promise.all([root.claude.use('db'), root.claude.use('user')]);
    if (!db || !user) return false;
    const id = await user.id();
    cloud = db.doc(`data/users/${id}/progress`);
    const snap = await cloud.get();
    const saved = snap.exists ? snap.data() : {};
    const extra = [...done].some((x) => !(saved.done || []).includes(x)) || games.length > (saved.games || []).length;
    (saved.done || []).forEach((x) => done.add(x));
    mergeGames(saved.games || []);
    mode = 'cloud';
    if (extra) pushCloud();
    return true;
  }

  async function connectServer() {
    const res = await fetch('api/progress');
    if (!res.ok) return false;
    const saved = await res.json();
    mode = 'server';
    for (const id of done) if (!saved.includes(id)) post('api/progress', { lesson: id }).catch(() => {});
    saved.forEach((id) => done.add(id));
    const list = await fetch('api/games');
    if (list.ok) mergeGames(await list.json());
    return true;
  }

  root.Store = {
    done,
    get games() { return games; },
    get mode() { return mode; },
    onChange(fn) { listener = fn; },
    onWrite(fn) { written = fn; }, // للحساب: شو تغيّر على هالجهاز
    async connect() {
      try {
        if (await connectCloud() || (!root.claude && await connectServer())) {
          write('done', [...done]);
          write('games', games);
          listener();
        }
      } catch { /* منكمّل على المتصفح */ }
    },
    markDone(id) {
      if (done.has(id)) return;
      done.add(id);
      root.Profile?.touch();
      write('done', [...done]);
      written(['done']);
      if (mode === 'cloud') pushCloud();
      if (mode === 'server') post('api/progress', { lesson: id }).catch(() => {});
      listener();
    },
    saveGame(game) {
      const record = Object.assign({ played_at: new Date().toISOString() }, game);
      root.Profile?.played(record);
      games = [record, ...games].slice(0, 100);
      write('games', games);
      written(['games']);
      if (mode === 'cloud') pushCloud();
      if (mode === 'server') post('api/games', game).catch(() => {});
    },
    pref(key, fallback) { return read('pref-' + key, fallback); },
    setPref(key, value) {
      const same = JSON.stringify(read('pref-' + key, null)) === JSON.stringify(value);
      write('pref-' + key, value);
      if (!same) written([key]);
    },
    // نسخة احتياطية: كل شي محفوظ بهالمتصفح بملف واحد
    exportData() {
      refresh();
      const prefs = {};
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith('pref-') && !['pref-turn', 'pref-counted'].includes(k)) prefs[k.slice(5)] = read(k, null);
      }
      return { app: 'raqaati', version: 1, done: [...done], games, prefs };
    },
    importData(data) {
      this.absorb(data);
      written(['done', 'games', ...Object.keys(data.prefs || {})]);
      if (mode === 'cloud') pushCloud();
    },
    absorb(data) {
      if (data?.app !== 'raqaati' || !Array.isArray(data.done) || !Array.isArray(data.games)) throw new Error('bad file');
      data.done.filter((x) => typeof x === 'string').forEach((x) => done.add(x));
      mergeGames(data.games.filter((g) => typeof g?.moves === 'string' && typeof g?.played_at === 'string'));
      write('done', [...done]);
      write('games', games);
      for (const [k, v] of Object.entries(data.prefs || {})) write('pref-' + k, v);
      listener();
    },
    // لما يطلع من حسابه: تقدّمه بيضل بالحساب، والجهاز بيرجع نضيف. ألوان الرقعة والصوت للجهاز
    wipe() {
      done.clear();
      games = [];
      const keep = ['pref-board', 'pref-theme', 'pref-sound'];
      Object.keys(localStorage).filter((k) => ['done', 'games'].includes(k) || (k.startsWith('pref-') && !keep.includes(k))).forEach((k) => localStorage.removeItem(k));
    },
  };
})(this);

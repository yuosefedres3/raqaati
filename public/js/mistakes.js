// ألغاز من أغلاطك: كل غلطة كبيرة بمباراتك بترجعلك لغز، على فترات عم تتباعد
(function (root) {
  'use strict';
  const DAY = 86400000;
  const WAIT = [3 * DAY, 10 * DAY]; // بعد أول وتاني حلّ صح، وبالتالت بينشال
  const BAD = ['miss', 'mistake', 'blunder'];
  const keyOf = (fen) => fen.split(' ').slice(0, 4).join(' ');

  // المرحلة حسب عدد القطع الكبيرة والصغيرة ورقم النقلة
  function phase(fen) {
    const [board, , , , , number] = fen.split(' ');
    if ((board.match(/[qrbn]/gi) || []).length <= 6) return 'endgame';
    return Number(number) <= 10 ? 'opening' : 'middlegame';
  }
  function add(list, { fen, played, best, grade }, now) {
    if (!BAD.includes(grade) || !best || best === played) return list;
    const id = keyOf(fen);
    if (list.some((x) => x.id === id)) return list;
    return [{ id, fen, played, best, grade, phase: phase(fen), box: 0, due: now }, ...list].slice(0, 40);
  }
  const due = (list, now) => list.filter((x) => x.due <= now).sort((a, b) => a.due - b.due);
  function answer(list, id, clean, now) {
    return list.flatMap((x) => {
      if (x.id !== id) return [x];
      if (!clean) return [Object.assign({}, x, { box: 0, due: now + DAY })];
      return x.box < WAIT.length ? [Object.assign({}, x, { box: x.box + 1, due: now + WAIT[x.box] })] : [];
    });
  }

  // بيسجّل الغلطة وبيعدّ وين عم تغلط
  function record(mistake) {
    const { Store } = root;
    const list = Store.pref('mistakes', []);
    const next = add(list, mistake, Date.now());
    if (next === list) return;
    root.Plan.note(mistake);
    Store.setPref('mistakes', next);
    const count = Store.pref('phases', {});
    const where = phase(mistake.fen);
    Store.setPref('phases', Object.assign(count, { [where]: (count[where] || 0) + 1 }));
  }

  const api = { add, due, answer, phase, record, DAY };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Mistakes = api;
})(this);

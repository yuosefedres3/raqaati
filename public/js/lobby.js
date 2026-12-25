// صفحة الأونلاين: #online بتعرض الإعدادات، و#online-رمز-لون-وقت بتفتح الغرفة
(function (root) {
  'use strict';
  const { h, fill, btn } = UI;
  const CODE = /^[a-z0-9]{8}$/;

  function lobby(code, side, time) {
    // الرابط الخاص على claude.ai ما بيسمح باتصال خارجي
    if (root.claude) return fill(UI.main, h('h1', {}, 'العب أونلاين'), h('p', {}, 'اللعب أونلاين شغال على الموقع العام: ', h('a', { href: 'https://raqaati.pages.dev/#online', target: '_blank', rel: 'noopener' }, 'افتحه من هون')));
    if (CODE.test(code || '') && /^[wb]$/.test(side || '')) {
      const control = Rating.TIMES.some(([id]) => id === time) ? time : 'none';
      Store.setPref('last-room', `#online-${code}-${side}-${control}`);
      return Game.game({ mode: 'online', title: 'مباراة أونلاين', online: { code, side, time: control } });
    }

    let control = Store.pref('online-time', '10_0'), mine = Store.pref('online-color', 'r');
    const group = (label, value, list, pick, cls) => h('fieldset', { class: 'pick' }, h('legend', {}, label),
      h('div', { class: 'seg ' + (cls || '') }, list.map(([v, content]) => btn(content, () => pick(v), '', { 'aria-pressed': String(v === value) }))));
    const create = () => {
      const color = mine === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : mine;
      location.hash = `#online-${Online.newCode()}-${color}-${control}`;
    };
    function join(e) {
      e.preventDefault();
      const input = e.target.querySelector('input');
      const found = /#(online-[a-z0-9]{8}-[wb](-\w+)?)/.exec(input.value);
      if (found) location.hash = found[1];
      else { input.setCustomValidity('الصق رابط الدعوة كامل.'); input.reportValidity(); }
    }
    const piece = (p) => h('span', { class: 'face', 'aria-hidden': 'true' }, root.pieceIcon(p));

    function draw() {
      const last = Store.pref('last-room', '');
      fill(UI.main,
        h('h1', {}, 'العب أونلاين مع صاحبك'),
        h('p', { class: 'muted' }, 'رابط واحد بتبعته، وبتبلّشوا. بدون حساب ولا تسجيل.'),
        h('div', { class: 'lobby' },
          h('section', { class: 'panel' },
            h('label', { class: 'pick' }, h('span', {}, `اسمك (تقييمك ${Rating.mine().value})`),
              h('input', { type: 'text', maxlength: 16, value: Store.pref('name', ''), placeholder: 'مثلاً: سامر', oninput: (e) => Store.setPref('name', e.target.value.trim()) })),
            h('p', { class: 'muted small' }, h('a', { href: '#profile' }, 'غيّر صورتك من بروفايلك')),
            group('الوقت', control, Rating.TIMES, (v) => { control = v; Store.setPref('online-time', v); draw(); }),
            group('لونك', mine, [['w', [piece('K'), 'الأبيض']], ['r', [h('span', { class: 'face both', 'aria-hidden': 'true' }, root.pieceIcon('K'), root.pieceIcon('k')), 'عشوائي']], ['b', [piece('k'), 'الأسود']]],
              (v) => { mine = v; Store.setPref('online-color', v); draw(); }, 'colors'),
            btn('اعمل رابط المباراة', create, 'btn primary big wide')),
          h('section', { class: 'side-notes' },
            h('h2', {}, 'كيف بتلعبوا؟'),
            h('ol', { class: 'steps' }, h('li', {}, 'اعمل الرابط وابعته لصاحبك.'), h('li', {}, 'بس يفتحه، بتطلعوا على نفس الرقعة.'), h('li', {}, 'الساعة بتبلّش من أول نقلة.')),
            h('h2', {}, 'وصلك رابط؟'),
            h('form', { class: 'join', onsubmit: join },
              h('input', { type: 'text', dir: 'ltr', 'aria-label': 'رابط الدعوة', placeholder: 'https://…#online-…', oninput: (e) => e.target.setCustomValidity('') }),
              h('button', { type: 'submit', class: 'btn' }, 'ادخل')),
            last && h('p', {}, h('a', { href: last }, 'ارجع لآخر مباراة')),
            h('p', { class: 'muted small' }, 'بينبعت اسمك وصورتك وتقييمك ونقلاتك عن طريق خادم رسائل عام ومجاني (broker.emqx.io).'))));
    }
    draw();
  }

  root.Lobby = lobby;
})(this);

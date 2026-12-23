// أدوات مشتركة بين الصفحات
(function (root) {
  'use strict';
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
    return el;
  }
  const UI = {
    h,
    // إعادة الرسم ما لازم تضيّع مكان لوحة المفاتيح
    fill: (el, ...children) => {
      const key = (n) => n.tagName + (n.getAttribute('aria-label') || n.textContent);
      const all = () => [...el.querySelectorAll('a, button, input, select')];
      const active = el.contains(document.activeElement) && document.activeElement !== el ? document.activeElement : null;
      const nth = active ? all().filter((n) => key(n) === key(active)).indexOf(active) : -1;
      const wanted = active && key(active);
      el.replaceChildren(...children.flat(Infinity).filter(Boolean));
      if (active) all().filter((n) => key(n) === wanted)[nth]?.focus({ preventScroll: true });
    },
    btn: (text, onclick, cls, attrs) => h('button', Object.assign({ type: 'button', class: cls || 'btn', onclick }, attrs), text),
    san: (text) => h('bdi', { dir: 'ltr', class: 'san' }, text),
    icon: (piece) => h('span', { class: 'ico', 'aria-hidden': 'true' }, root.pieceIcon(piece)),
    main: document.getElementById('main'),
    view: 0, // كل تنقّل بيلغي شغل الصفحة اللي قبلها
    engine: new root.Engine('engine/stockfish-19-lite-single.js'),
  };
  // رقم بيعدّ من القديم للجديد
  UI.count = (el, from, to) => {
    if (from === to || root.matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = to; return el; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, Math.max(0, now - start) / 700);
      el.textContent = Math.round(from + (to - from) * (1 - (1 - t) ** 4));
      if (t < 1) requestAnimationFrame(step);
    };
    el.textContent = from;
    requestAnimationFrame(step);
    return el;
  };
  // صفحة عادية إلها بطاقة مشاركة. موجودة بس بالنسخة المنشورة، وهناك بس في رابط canonical
  const site = document.querySelector('link[rel=canonical]')?.href;
  UI.pageUrl = (path) => (site ? site + path : null);
  UI.share = (path, title) => {
    const url = UI.pageUrl(path);
    if (!url) return null;
    const button = UI.btn('شارك', async () => {
      UI.track('share', { item_id: path });
      try {
        if (navigator.share) return await navigator.share({ title, url });
        await navigator.clipboard.writeText(url);
        button.textContent = 'انتسخ الرابط';
      } catch (e) { if (e.name !== 'AbortError') prompt('انسخ الرابط:', url); }
    });
    return button;
  };
  // نشاط الزائر، بيوصل للإحصاءات بس إذا وافق (consent.js)
  UI.track = (name, data) => root.dispatchEvent(new CustomEvent('raqaati:track', { detail: { name, data } }));
  UI.alive = (token) => token === UI.view;
  root.UI = UI;
  root.Pages = {};
})(this);

// الموافقة على إحصاءات الزيارات. قبل ما الزائر يوافق ما بيتحمّل من Google Analytics ولا سطر.
// بينحط بس بالنسخة المنشورة (tools/build-site.js)، ورقم القياس بيوصل من data-id
(function (root) {
  'use strict';
  const script = document.currentScript;
  const ID = script.dataset.id;
  const BASE = new URL('..', script.src);
  const KEY = 'consent';
  const HOSTS = ['raqaati.pages.dev', 'yuosefedres3.github.io'];
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = (v) => { try { localStorage.setItem(KEY, v); } catch { /* التخزين مسكّر: منسأل المرة الجاية */ } };
  let on = false, dialog = null, last = null;

  // صفحات الموقع الداخلية (#lesson-italian) بتنحسب كصفحات. رمز غرفة الأونلاين واسم رفيقك برابط السباق ورابط بروفايل اللاعب ما بينبعتوا
  function address() {
    const name = location.hash.slice(1).replace(/^online-.*/, 'online').replace(/^race-.*/, 'race').replace(/^u-.*/, 'player').replace(/^send-.*/, 'send');
    const inApp = document.getElementById('nav');
    return location.origin + location.pathname + (inApp && name && name !== 'home' && name !== 'main' ? 'app/' + name : '') + location.search;
  }
  function gtag() { root.dataLayer.push(arguments); }
  // عنوان الصفحة الداخلية من ترويستها. الرئيسية ترويستها لغز بيتغيّر كل يوم، فإلها عنوان الموقع
  function current() {
    const url = address(), heading = document.querySelector('main h1');
    return { page_location: url, page_title: url.includes('/app/') && heading ? heading.textContent : document.title };
  }
  function view() {
    const now = current();
    if (!on || now.page_location === last) return;
    const before = last;
    last = now.page_location;
    gtag('set', now);
    gtag('event', 'page_view', { page_referrer: before });
  }
  function start() {
    if (on || !HOSTS.includes(location.hostname)) return;
    on = true;
    root.dataLayer = root.dataLayer || [];
    gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    gtag('js', new Date());
    // أول زيارة بيبعتها غوغل لحاله مع config، واللي بعدها من view
    const now = current();
    last = now.page_location;
    gtag('set', now);
    gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false, cookie_expires: 180 * 86400, cookie_update: false });
    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.append(tag);
  }
  function stop() {
    if (!on) return;
    root['ga-disable-' + ID] = true;
    for (const part of document.cookie.split('; ')) {
      const name = part.split('=')[0];
      if (name.startsWith('_ga')) for (const domain of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname]) document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
    }
    location.reload(); // الكود المحمّل ما بيوقف غير بتحديث الصفحة
  }
  function answer(value) {
    save(value);
    dialog.close();
    root.dispatchEvent(new Event('raqaati:consent')); // شريط التنزيل بيستنى هالجواب (install.js)
    if (value === 'yes') start(); else stop();
  }

  // وضعية النقلة الأولى: e2 لـ e4
  function board() {
    let dark = '', pawns = '';
    for (let r = 0; r < 3; r++) for (let f = 0; f < 8; f++) if ((r + f) % 2) dark += `M${f * 40} ${r * 40}h40v40h-40z`;
    const piece = (x, y, cls = '') => `<use href="${BASE}assets/pieces.svg#wp" x="${x}" y="${y}"${cls}/>`;
    for (let f = 0; f < 8; f++) if (f !== 4) pawns += piece(f * 40, 80);
    return `<svg class="consent-board" viewBox="0 0 320 120" aria-hidden="true"><rect class="b-light" width="320" height="120"/><path class="b-dark" d="${dark}"/><path class="b-last" d="M160 0h40v40h-40zM160 80h40v40h-40z"/>${pawns}${piece(160, 0, ' class="consent-move"')}</svg>`;
  }
  function ask() {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'consent';
      dialog.tabIndex = -1; // التركيز على السؤال نفسه، مش على زر من الاتنين
      dialog.setAttribute('aria-labelledby', 'consent-title');
      dialog.innerHTML = `${board()}<div class="consent-body"><h2 id="consent-title">بتساعدنا نحسّن رقعتي؟</h2>
<p>بدنا نعرف من وين بتجي الناس وأي دروس بتفيدها. منستعمل Google Analytics، وما بيشتغل إلا إذا وافقت. الموقع كامل إلك بالحالتين.</p>
<div class="consent-row"><button type="button" class="btn" data-answer="yes">موافق</button><button type="button" class="btn" data-answer="no">لا، شكراً</button></div>
<a href="${BASE}privacy/">شو منجمع بالضبط؟</a></div>`;
      dialog.addEventListener('click', (e) => { const value = e.target.dataset?.answer; if (value) answer(value); });
      dialog.addEventListener('cancel', (e) => { e.preventDefault(); answer('no'); });
      document.body.append(dialog);
    }
    if (!dialog.open) { dialog.showModal(); dialog.focus(); }
  }

  // الموقع بيبعت أحداثه لهون: UI.track(الاسم، التفاصيل)
  root.addEventListener('raqaati:track', (e) => { if (on) gtag('event', e.detail.name, e.detail.data || {}); });
  root.addEventListener('raqaati:page', () => setTimeout(view, 600)); // بعد ما تترسم الصفحة وتوصل ترويستها
  root.addEventListener('DOMContentLoaded', () => {
    for (const b of document.querySelectorAll('[data-consent]')) { b.hidden = false; b.addEventListener('click', ask); }
    if (/bot|crawl|spider|lighthouse/i.test(navigator.userAgent)) return;
    const choice = read();
    if (choice === 'yes') start();
    else if (choice !== 'no' && !location.pathname.endsWith('/privacy/')) ask();
  });
})(window);

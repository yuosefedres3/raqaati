// «رقعتي ع موبايلك»: شريط صغير أول زيارة، ولوحة بتشرح التنزيل حسب الجهاز والمتصفح.
// بينحط بس بالنسخة المنشورة (tools/build-site.js). أي زر فيه data-install بيفتح اللوحة
(function (root) {
  'use strict';
  const BASE = new URL('..', document.currentScript.src);
  const KEY = 'install';
  const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const done = () => { try { localStorage.setItem(KEY, 'seen'); } catch { /* التخزين مسكّر */ } hideBar(); };
  const track = (name) => root.dispatchEvent(new CustomEvent('raqaati:track', { detail: { name } }));

  // وين نحنا؟ المتصفح اللي جوّا تيك توك أو إنستغرام ما فيه «إضافة للشاشة الرئيسية»، فلازم نطلع منه أول
  function where(nav) {
    const ua = nav.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
    const android = /Android/.test(ua);
    const inApp = /musical_ly|Bytedance|TikTok|trill_|Instagram|FBAN|FBAV|FB_IAB|Snapchat|Twitter|; wv\)/i.test(ua) || (/iPhone|iPod/.test(ua) && !/Safari\//.test(ua));
    return (ios || android) && inApp ? 'app' : ios ? 'ios' : android ? 'android' : 'desktop';
  }
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  const key = (text) => `<bdi class="in-key">${text}</bdi>`;
  const SHARE = '<svg class="in-sign" viewBox="0 0 24 24" role="img" aria-label="زر المشاركة"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 10H5v11h14V10h-2"/></svg>';
  // الرسمة بتدلّ على الزر حتى لو الموبايل مش بالعربي
  const PLUS = '<svg class="in-sign" viewBox="0 0 24 24" role="img" aria-label="مربع فيه زائد"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/></svg>';
  const dots = (cls, label) => `<svg class="in-sign ${cls}" viewBox="0 0 24 24" role="img" aria-label="${label}"><circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/></svg>`;

  function steps(kind) {
    if (kind === 'ios') {
      return [`اكبس زر المشاركة ${SHARE}<small>ما شفته؟ اكبس ${dots('', 'التلات نقط')} أول.</small>`, `انزل شوي واختار ${key('إضافة إلى الشاشة الرئيسية')} ${PLUS}`, `اكبس ${key('إضافة')} فوق بالزاوية`];
    }
    if (kind === 'android') {
      return [`اكبس التلات نقط ${dots('up', 'التلات نقط')} بزاوية المتصفح`, `اختار ${key('إضافة إلى الشاشة الرئيسية')}`, `اكبس ${key('تثبيت')}`];
    }
    return [`اكبس ${dots('', 'التلات نقط')} أو ${SHARE} بزاوية الشاشة`, 'اختار «فتح بالمتصفح»<small>ما لقيته؟ انسخ الرابط من تحت، والصقه بـ Safari أو Chrome.</small>', 'هناك بيطلعلك زر تنزيل رقعتي'];
  }

  // شاشة الموبايل رقعة، وأيقونة رقعتي بتنزل على مربعها
  function picture() {
    let dark = '';
    for (let r = 0; r < 3; r++) for (let f = 0; f < 8; f++) if ((r + f) % 2) dark += `M${f * 40} ${r * 40}h40v40h-40z`;
    return `<svg class="in-board" viewBox="0 0 320 120" aria-hidden="true"><rect class="b-light" width="320" height="120"/><path class="b-dark" d="${dark}"/><g class="in-drop"><rect x="121" y="21" width="78" height="78" rx="19" fill="#0004"/><image href="${BASE}assets/icons/icon-192.png" x="122" y="20" width="76" height="76" clip-path="inset(0 round 18px)"/></g></svg>`;
  }

  let offer = null, bar = null, dialog = null;
  root.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; if (bar) label(); });
  root.addEventListener('appinstalled', () => { track('app_installed'); done(); if (dialog?.open) dialog.close(); for (const b of document.querySelectorAll('[data-install]')) b.hidden = true; });

  async function install() {
    const event = offer;
    offer = null; // المتصفح بيسمح بسؤال واحد لكل حدث
    event.prompt();
    const { outcome } = await event.userChoice;
    done();
    if (dialog?.open && outcome === 'accepted') dialog.close();
  }
  async function copy(button) {
    const url = BASE.href;
    try { await navigator.clipboard.writeText(url); button.textContent = 'انتسخ. الصقه بالمتصفح'; } catch { prompt('انسخ الرابط:', url); }
  }

  function open() {
    if (offer) return install();
    track('install_help');
    const kind = where(navigator);
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'install';
      dialog.tabIndex = -1;
      dialog.setAttribute('aria-labelledby', 'install-title');
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
        else if (e.target.closest('[data-copy]')) copy(e.target.closest('[data-copy]'));
      });
      document.body.append(dialog);
    }
    dialog.innerHTML = `${picture()}<div class="in-body"><h2 id="install-title">رقعتي ع موبايلك</h2>${kind === 'desktop'
      ? `<p>افتح ${key(BASE.host + BASE.pathname.replace(/\/$/, ''))} من الموبايل، وبيطلعلك كيف تنزّله تطبيق. بلا متجر وبلا حساب.</p>`
      : `<p>${kind === 'app' ? 'إنت فاتح الموقع من جوّا تطبيق تاني. اطلع للمتصفح أول:' : 'تلات كبسات، وبيصير رقعتي بين تطبيقاتك:'}</p><ol>${steps(kind).map((s) => `<li><div>${s}</div></li>`).join('')}</ol>`}
<div class="in-row">${kind === 'app' || kind === 'desktop' ? '<button type="button" class="btn primary" data-copy>انسخ الرابط</button>' : ''}<button type="button" class="btn" data-close>تمام</button></div></div>`;
    dialog.showModal();
    dialog.focus();
    done();
  }

  // ---------- الشريط ----------
  const BUSY = ['lesson', 'plan', 'play', 'online', 'puzzles', 'race', 'analysis', 'setup', 'champion', 'level']; // ما منقاطع حدا عم يلعب
  const label = () => { bar.querySelector('.btn').textContent = offer ? 'نزّله' : 'فرجيني كيف'; };
  function hideBar() { bar?.remove(); bar = null; }
  function place() { if (bar) bar.hidden = !!document.getElementById('nav') && BUSY.includes(location.hash.slice(1).split('-')[0]); }
  function showBar() {
    if (bar || get(KEY) || installed()) return;
    bar = document.createElement('aside');
    bar.className = 'install-bar';
    bar.setAttribute('aria-label', 'تنزيل التطبيق');
    bar.innerHTML = `<img src="${BASE}assets/icons/icon-180.png" alt="" width="52" height="52"><p><strong>خلّي رقعتي تطبيق</strong><span>بيفتح بكبسة، وبيشتغل بلا نت</span></p><button type="button" class="btn"></button><button type="button" class="in-close" aria-label="سكّر">×</button>`;
    label();
    bar.querySelector('.btn').addEventListener('click', open);
    bar.querySelector('.in-close').addEventListener('click', done);
    document.body.append(bar);
    place();
  }

  // أول شاشة للزائر لحاله: الشريط بيستنى ليسكرول أو يفتح صفحة تانية
  function waitForMove() {
    const go = () => { if (scrollY < 240 && location.hash === start) return; root.removeEventListener('scroll', go); root.removeEventListener('raqaati:page', go); showBar(); };
    const start = location.hash;
    root.addEventListener('scroll', go, { passive: true });
    root.addEventListener('raqaati:page', go);
  }
  root.addEventListener('raqaati:page', place);
  root.addEventListener('DOMContentLoaded', () => {
    if (installed()) return;
    for (const b of document.querySelectorAll('[data-install]')) { b.hidden = false; b.addEventListener('click', open); }
    if (where(navigator) === 'desktop' || /bot|crawl|spider|lighthouse/i.test(navigator.userAgent)) return;
    // بعد سؤال الإحصاءات، مش سوا معه
    if (get('consent')) waitForMove();
    else root.addEventListener('raqaati:consent', waitForMove, { once: true });
  });
  root.Install = { open, installed, where };
})(window);

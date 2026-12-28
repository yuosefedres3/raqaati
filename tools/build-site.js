// بيبني نسخة النشر: الموقع نفسه + صفحة عادية لكل درس وقصة ولاعب، حتى يلاقيها غوغل وتطلع بطاقتها بالمشاركة.
// الاستعمال: node tools/build-site.js dist
// العنوان بمكان واحد: SITE_URL (لازم يخلص بـ /)
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const Chess = require('../public/js/chess.js');
const Coach = require('../public/js/explain.js');
const CATEGORIES = require('../public/js/data.js');
const { GLOSSARY } = require('../public/js/encyclopedia.js');
const { TITLES, COUNTRIES } = require('../public/js/people.js');
const guide = require('./guide.js');
const SITE_URL = process.env.SITE_URL || 'https://raqaati.pages.dev/';
// إثبات ملكية الموقع بـ Google Search Console. إذا انشال، بيروح الإثبات
const GOOGLE_KEY = 'UZGAIoS0fSnrf_qImFWb9Iv7bOHS2sz6M1Bi8duDOYk';

// رقم القياس بـ Google Analytics. الكود ما بيتحمّل قبل موافقة الزائر (public/js/consent.js)
const ANALYTICS_ID = 'G-20E5RJYYZE';
// إيميل التواصل مش بالكود: بينحط بإعدادات النشر، وبدونه القسم ما بيطلع
const CONTACT = process.env.CONTACT_EMAIL || '';
const consent = (up) => `<script src="${up}js/consent.js" data-id="${ANALYTICS_ID}"></script>`;

const install = (up) => `<script src="${up}js/install.js"></script>`;
const TIKTOK = 'https://www.tiktok.com/@raqaati.chess';
const follow = `<a href="${TIKTOK}" target="_blank" rel="noopener">تيك توك</a>`;
const read = (name) => JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data', name), 'utf8'));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ltr = (s) => `<bdi dir="ltr">${esc(s)}</bdi>`;
const clip = (s, n = 155) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)) + '…');

// كل محتوى إله صفحة، بترتيب واحد بيستعملوه الصفحات والبطاقات
function content() {
  const { players } = read('champions.json');
  const lessons = CATEGORIES.flatMap((cat) => cat.lessons.map((l) => ({ ...l, cat })));
  return { lessons, stories: read('stories.json'), players: [...players].sort((a, b) => b.rating - a.rating) };
}

// وضعية بشكل SVG: مربعات الرقعة ومعها القطع من نفس ملف الموقع
function boardSvg(chess, { up = '', flip = false, last = [], live = false, label = 'وضعية على الرقعة' } = {}) {
  const at = (i) => { const v = flip ? 63 - i : i; return [v % 8, Math.floor(v / 8)]; };
  let dark = '';
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) if ((r + f) % 2) dark += `M${f * 40} ${r * 40}h40v40h-40z`;
  const marks = last.map((square) => { const [x, y] = at(Chess.squareIndex(square)); return `<rect class="b-last" x="${x * 40}" y="${y * 40}" width="40" height="40"/>`; }).join('');
  const pieces = chess.board.map((p, i) => {
    if (!p) return '';
    const [x, y] = at(i);
    return `<use href="${up}assets/pieces.svg#${p === p.toUpperCase() ? 'w' : 'b'}${p.toLowerCase()}" x="${x * 40}" y="${y * 40}"${live ? ` data-at="${i}"` : ''}/>`;
  }).join('');
  return `<svg class="fig" viewBox="0 0 320 320" role="img" aria-label="${esc(label)}"><rect class="b-light" width="320" height="320"/><path class="b-dark" d="${dark}"/>${marks}${pieces}</svg>`;
}
const pieceSvg = (up, id) => `<svg class="piece" viewBox="0 0 40 40" aria-hidden="true"><use href="${up}assets/pieces.svg#${id}"/></svg>`;

// بيلعب نقلات الدرس وبيقسمها لمقاطع: كل شرح ومعه النقلات اللي قبله
function sections(lesson) {
  const chess = new Chess(lesson.fen);
  const out = [];
  let moves = [], last = [], ply = (chess.full - 1) * 2 + (chess.turn === 'b' ? 1 : 0), spoken = '';
  const push = (text) => { out.push({ moves: moves.join(' '), text, fen: chess.fen(), last }); moves = []; };
  for (const [san, text] of lesson.steps) {
    if (san) {
      const before = chess.fen();
      const m = chess.move(san);
      moves.push(ply % 2 === 0 ? `${ply / 2 + 1}. ${san}` : moves.length ? san : `${(ply + 1) / 2}… ${san}`);
      ply++;
      last = [m.from, m.to];
      spoken = Coach.describe(before, m.uci);
    }
    if (text) push(text);
  }
  if (moves.length) push(spoken);
  return out;
}

const en = (name) => `<bdi class="en" dir="ltr" lang="en">${esc(name)}</bdi>`;
// الفرع كأنه درس صغير بيبلّش من وضعية التفرّع
function branchSections(lesson, branch) {
  const chess = new Chess(lesson.fen);
  for (const [san] of lesson.steps.slice(0, branch.from)) if (san) chess.move(san);
  return sections({ fen: chess.fen(), steps: branch.steps });
}

function build(outDir, site = SITE_URL) {
  if (!/^https?:\/\/.+\/$/.test(site)) throw new Error('SITE_URL لازم يكون رابط كامل وبيخلص بـ /');
  const out = path.resolve(outDir);
  if (out === ROOT || ROOT.startsWith(out + path.sep) || out === PUBLIC || out.startsWith(PUBLIC + path.sep)) throw new Error('مجلد البناء ما بيصير يكون المشروع نفسه');
  fs.cpSync(PUBLIC, out, { recursive: true });
  const cards = path.join(ROOT, 'cards');
  fs.cpSync(cards, path.join(out, 'cards'), { recursive: true });
  const card = (...names) => `cards/${names.find((n) => fs.existsSync(path.join(cards, n + '.jpg'))) || 'home'}.jpg`;

  const { lessons, stories, players } = content();
  const wordmark = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8').match(/<svg class="wordmark"[\s\S]*?<\/svg>/)[0];
  const urls = [''];

  const meta = ({ url, title, description, image, type = 'article', index = true }) => `<meta name="description" content="${esc(description)}">
  ${index ? '' : '<meta name="robots" content="noindex, follow">\n  '}<link rel="canonical" href="${site}${url}">
  <meta property="og:site_name" content="رقعتي">
  <meta property="og:locale" content="ar_AR">
  <meta property="og:type" content="${type}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${site}${url}">
  <meta property="og:image" content="${site}${image}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${esc(title)}">
  <meta name="twitter:card" content="summary_large_image">`;

  // trail: طريق الصفحة من الرئيسية، [العنوان، الرابط]
  function page(url, { title, description, image, trail = [], body, index = true, schema }) {
    const up = '../'.repeat(url.split('/').length - 1);
    const crumbs = [['رقعتي', ''], ...trail, [title, url]];
    const graph = [{ '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, to], i) => ({ '@type': 'ListItem', position: i + 1, name, item: site + to })) }];
    if (schema) graph.push({ ...schema, inLanguage: 'ar', url: site + url, image: site + image });
    const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl" data-board="green">
<head>
  <meta charset="utf-8">
  <title>${esc(title)} | رقعتي</title>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  ${meta({ url, title, description, image, index })}
  <link rel="icon" href="${up}assets/icons/icon-192.png">
  <link rel="apple-touch-icon" href="${up}assets/icons/icon-180.png">
  <link rel="preload" href="${up}fonts/markazi-arabic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="${up}fonts/plex-400-arabic.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${up}css/fonts.css">
  <link rel="stylesheet" href="${up}css/style.css">
  <link rel="stylesheet" href="${up}css/pages.css">
  <script src="${up}js/page.js"></script>
  ${consent(up)}
  ${install(up)}
  <link rel="manifest" href="${up}manifest.webmanifest">
  <script type="application/ld+json">${json}</script>
</head>
<body class="leaf">
  <a class="skip" href="#main">تخطّى للمحتوى</a>
  <header class="leaf-top">
    <a class="brand" href="${up}" aria-label="رقعتي">${wordmark}</a>
    <nav aria-label="الأقسام"><a href="${up}lessons/">الدروس</a><a href="${up}stories/">القصص</a><a href="${up}players/">لاعبين عرب</a></nav>
  </header>
  <main id="main" tabindex="-1">
${trail.length ? `<p class="crumb">${trail.map(([name, to]) => `<a href="${up}${to}">${esc(name)}</a>`).join('، ')}</p>` : ''}
${body(up)}
  </main>
  <footer class="leaf-foot"><p>رقعتي موقع عربي مجاني لتعلّم الشطرنج: دروس، ألغاز، ولعب ضد الكمبيوتر مع مدرب بيشرح كل نقلة.</p><p><a href="${up}guide/">شو في بالموقع؟</a> <a href="${up}news/">أخبار الشطرنج</a> <a href="${up}glossary/">قاموس الشطرنج</a> <a href="${up}privacy/">الخصوصية</a> ${follow}</p><button type="button" class="btn" data-install hidden>نزّله تطبيق</button><a class="btn" href="${up}">افتح رقعتي</a></footer>
</body>
</html>
`;
    const dir = path.join(out, url);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    if (index) urls.push(url);
  }
  const share = '<button type="button" class="btn" data-share hidden>شارك الصفحة</button>';
  const nextLink = (href, label) => `<p class="leaf-next"><a href="${href}">${esc(label)}</a></p>`;

  // ---------- الدروس ----------
  page('lessons/', {
    title: 'دروس شطرنج بالعربي', image: card('lessons'),
    description: `${lessons.length} درس شطرنج مجاني بالعربي، من حركة القطع للافتتاحيات والتكتيك والنهايات. كل درس مشروح على الرقعة.`,
    body: (up) => `<h1>دروس شطرنج بالعربي</h1><p class="lead">ابدأ من الأساسيات إذا أول مرة بتلعب. كل درس مشروح على الرقعة، وبتقدر تجرّبه بإيدك.</p>
${CATEGORIES.map((c) => `<section><h2>${esc(c.title)} ${en(c.en)}</h2><ul class="leaf-list">${c.lessons.map((l) => `<li><a href="${up}lesson/${l.id}/"><strong>${esc(l.title)}</strong>${en(l.en)}<span>${esc(l.summary)}</span></a></li>`).join('')}</ul></section>`).join('\n')}`,
  });
  const TREE = require('../public/js/answers.js').TREE;
  page('answers/', {
    title: 'كيف ترد على افتتاحيات الشطرنج', image: card('lessons'), trail: [['الدروس', 'lessons/']],
    description: 'خصمك لعب e4 أو d4 أو مناورة الوزير؟ جواب واحد سهل لكل افتتاحية، مع السبب، للأسود وللأبيض.',
    body: (up) => {
      const item = (o, before, flip) => {
        const game = new Chess();
        let last;
        for (const m of [...before, o.move, o.answer]) { const x = game.move(m); last = [x.from, x.to]; }
        return `<li><div><h3>${o.name ? `${esc(o.name)} ` : ''}${ltr(o.move)}</h3>${o.en ? `<p>${en(o.en)}</p>` : ''}<p>جاوبه ${ltr(o.answer)}. ${esc(o.why)}</p>${o.kids.length ? `${o.kids.map((k) => `<p>إذا كمّل بـ ${ltr(k.move)}، العب ${ltr(k.answer)}. ${esc(k.why)}</p>`).join('')}` : ''}</div>${boardSvg(game, { up, flip, last, label: `الجواب على ${o.move} هو ${o.answer}` })}</li>`;
      };
      const part = (side, title) => `<section><h2>${title}</h2><ol class="steps">${TREE[side].options.map((o) => item(o, TREE[side].start, side === 'b')).join('\n')}</ol></section>`;
      return `<h1>شو لعب خصمك؟ هيك بتجاوبه</h1><p class="lead">جواب واحد سهل لكل افتتاحية، مع السبب. ما بدك تحفظ كل شي.</p>
<div class="row"><a class="btn primary" href="${up}#answers">اختار نقلته من الصور</a>${share}</div>
${part('b', 'إنت الأسود')}
${part('w', `إنت الأبيض وبلّشت بـ ${ltr('e4')}`)}`;
    },
  });
  lessons.forEach((lesson, i) => {
    const flip = lesson.side === 'b';
    const start = new Chess(lesson.fen);
    const parts = sections(lesson);
    const next = lessons.slice(i + 1).find((l) => lesson.more || !l.more);
    const row = (p, up) => `<li><div>${p.moves ? `<p class="line">${ltr(p.moves)}</p>` : ''}<p>${esc(p.text)}</p></div>${boardSvg(new Chess(p.fen), { up, flip, last: p.last, label: p.moves ? `الوضعية بعد ${p.moves}` : `وضعية من درس ${lesson.title}` })}</li>`;
    const first = parts.find((p) => p.text).text;
    page(`lesson/${lesson.id}/`, {
      title: `${lesson.title} (${lesson.en})`, image: card(`lesson-${lesson.id}`),
      // الألغاز ما منكشف حلها بالوصف
      description: clip(`${lesson.summary}. ${lesson.puzzle ? lesson.hint || '' : first}`),
      trail: [['الدروس', 'lessons/']],
      schema: { '@type': 'LearningResource', name: lesson.title, alternateName: lesson.en, description: lesson.summary, learningResourceType: 'درس', isAccessibleForFree: true, about: 'الشطرنج' },
      body: (up) => {
        const steps = `<ol class="steps">${parts.map((p) => row(p, up)).join('\n')}</ol>`;
        return `<h1>${esc(lesson.title)}</h1><p>${en(lesson.en)}</p><p class="lead">${esc(lesson.summary)}</p>
<div class="row"><a class="btn primary" href="${up}#lesson-${lesson.id}">${lesson.puzzle ? 'حلّها على الرقعة' : 'جرّبه على الرقعة'}</a>${share}</div>
${lesson.puzzle ? `<div class="quiz">${boardSvg(start, { up, flip, label: `وضعية التمرين: ${lesson.title}` })}<div><h2>دور ${start.turn === 'w' ? 'الأبيض' : 'الأسود'}. شو بتلعب؟</h2>${lesson.hint ? `<p>${esc(lesson.hint)}</p>` : ''}</div></div><details><summary>شوف الحل</summary>${steps}</details>` : steps}
${(lesson.branches || []).map((b) => `<section><h2>${esc(b.title)}</h2><p>${en(b.en)}</p><ol class="steps">${branchSections(lesson, b).map((p) => row(p, up)).join('\n')}</ol></section>`).join('\n')}
${lesson.plan ? `<section><h2>شو تعمل بعد الافتتاح</h2><h3>خطتك</h3><p>${esc(lesson.plan.idea)}</p><h3>وين بتحط قطعك</h3><p>${esc(lesson.plan.pieces)}</p><h3>غلطة تجنّبها</h3><p>${esc(lesson.plan.mistake)}</p></section>` : ''}
${next ? nextLink(`${up}lesson/${next.id}/`, `الدرس الجاي: ${next.title}`) : nextLink(`${up}#puzzles`, 'خلصت الدروس. جرّب الألغاز')}`;
      },
    });
  });

  // ---------- القصص ----------
  page('stories/', {
    title: 'قصص من تاريخ الشطرنج', image: card('stories'),
    description: 'قصص قصيرة بالعربي: من الشطرنج ببغداد لمباراة القرن وDeep Blue، ومازن فندي بطل العالم تحت 13 سنة.',
    body: (up) => `<h1>قصص من تاريخ الشطرنج</h1><ul class="leaf-list wide">${stories.map((s) => `<li><a href="${up}story/${s.id}/"><strong>${esc(s.title)}</strong>${en(s.en)}<small>${esc(s.when)}</small><span>${esc(s.body[0])}</span></a></li>`).join('')}</ul>`,
  });
  stories.forEach((s, i) => {
    const next = stories[i + 1];
    page(`story/${s.id}/`, {
      title: s.title, image: card(`story-${s.id}`), description: clip(s.body[0]), trail: [['القصص', 'stories/']],
      schema: { '@type': 'Article', headline: s.title, description: clip(s.body[0]) },
      body: (up) => {
        const game = new Chess();
        let last = [];
        for (const m of s.moves ? s.moves.split(' ') : []) { const x = game.move(m); last = [x.from, x.to]; }
        const hero = s.id === 'mazen' ? `<section class="cheer full"><div class="cheer-text"><p>مبروك لسوريا وللعرب</p><h1>مازن فندي</h1><p>بطل العالم تحت 13 سنة، مرتين بأسبوع واحد. أول سوري بياخد لقب العالم بالسريع والخاطف.</p><a href="https://sana.sy/en/sport/2367507/" rel="noopener">الخبر من وكالة سانا</a></div><div class="crowns"><span class="crown light"><span class="ico">${pieceSvg(up, 'wk')}</span><b>السريع</b></span><span class="crown dark"><span class="ico">${pieceSvg(up, 'wk')}</span><b>الخاطف</b></span></div></section>` : `<h1>${esc(s.title)}</h1><p class="lead">${esc(s.when)}</p>`;
        return `${hero}<article class="reading">${s.body.map((p) => `<p>${esc(p)}</p>`).join('\n')}</article>
${s.moves ? `<figure class="final">${boardSvg(game, { up, last, label: 'آخر وضعية بالمباراة' })}<figcaption>آخر وضعية بالمباراة.</figcaption></figure>` : ''}
<div class="row"><a class="btn primary" href="${up}#${s.moves ? `story-${s.id}` : 'puzzles'}">${s.moves ? 'شوف المباراة نقلة نقلة' : 'حلّ لغز شطرنج'}</a>${share}</div>
${next ? nextLink(`${up}story/${next.id}/`, `القصة الجاية: ${next.title}`) : ''}`;
      },
    });
  });

  // ---------- اللاعبين ----------
  const nameOf = (p) => p.name || p.latin;
  const show = (p) => (p.name ? esc(p.name) : ltr(p.latin));
  const month = (d) => ltr(d.replace('-', '/'));
  const item = (p, up) => `<li><a href="${up}player/${p.id}/"><b class="title-mark">${p.title}</b><strong>${show(p)}</strong><span>${p.rating}</span></a></li>`;
  const byCountry = Object.keys(COUNTRIES).map((c) => [c, players.filter((p) => p.country === c)]).filter(([, list]) => list.length);
  page('players/', {
    title: 'لاعبين الشطرنج العرب وألقابهم', image: card('players'),
    description: `${players.length} لاعب ولاعبة من ${byCountry.length} بلد عربي عندهم لقب دولي من FIDE: غراند ماستر، أستاذ دولي، FM وCM وألقاب السيدات.`,
    body: (up) => `<h1>لاعبين الشطرنج العرب وألقابهم</h1><p class="lead">الترتيب حسب التقييم بكل بلد. القائمة من Wikidata ومو كاملة.</p>
${byCountry.map(([c, list]) => `<section id="${c}"><h2>${COUNTRIES[c]}</h2><ul class="leaf-players">${list.map((p) => item(p, up)).join('')}</ul></section>`).join('\n')}`,
  });
  for (const [country, list] of byCountry) list.forEach((p, i) => {
    const [, titleName, about, need] = TITLES.find((t) => t[0] === p.title);
    const near = list.filter((x) => x !== p).slice(Math.max(0, i - 3), Math.max(0, i - 3) + 6);
    const story = p.name === 'مازن فندي' ? 'mazen' : stories.find((s) => s.player === p.latin)?.id;
    page(`player/${p.id}/`, {
      title: `${nameOf(p)} (${p.title})`, image: card(`player-${p.id}`, `title-${p.title}`),
      description: clip(`${nameOf(p)}، لقبه ${titleName} (${p.title})، من ${COUNTRIES[country]}. التقييم ${p.rating} بشهر ${p.date.replace('-', '/')}. ${p.note || ''}`.replace('لقبه', 'اللقب').trim()),
      // اللي ما إله اسم عربي بالمصدر: صفحته موجودة، بس ما منطلب من غوغل يفهرسها
      index: !!p.name, trail: [['لاعبين عرب', 'players/']],
      schema: { '@type': 'ProfilePage', mainEntity: { '@type': 'Person', name: nameOf(p), alternateName: p.latin, sameAs: `https://ratings.fide.com/profile/${p.id}` } },
      body: (up) => `<div class="player-head"><b class="title-mark">${p.title}</b><div><h1>${show(p)}</h1>${p.name ? `<p class="lead">${ltr(p.latin)}</p>` : ''}</div></div>
${p.note ? `<p class="player-note">${esc(p.note)}</p>` : ''}
<dl class="facts"><div><dt>البلد</dt><dd>${COUNTRIES[country]}</dd></div><div><dt>التقييم</dt><dd>${p.rating} <small>بشهر ${month(p.date)}</small></dd></div><div><dt>أعلى تقييم بالقائمة</dt><dd>${p.peak}</dd></div><div><dt>الترتيب بقائمة ${COUNTRIES[country]} عنا</dt><dd>${i + 1} من ${list.length}</dd></div></dl>
<h2>شو يعني ${ltr(p.title)}؟</h2><p>${esc(titleName)}. ${esc(about)} عادةً بده ${esc(need)}.</p>
<div class="row">${story ? `<a class="btn primary" href="${up}story/${story}/">احكيلي قصته</a>` : ''}<a class="btn" href="https://ratings.fide.com/profile/${p.id}" rel="noopener">التقييم الرسمي على FIDE</a>${share}</div>
${near.length ? `<h2>كمان من ${COUNTRIES[country]}</h2><ul class="leaf-players">${near.map((x) => item(x, up)).join('')}</ul>` : ''}
<p class="muted">المعلومات من Wikidata، والتقييم الرسمي لليوم بصفحة FIDE.</p>`,
    });
  });

  // ---------- الأخبار والقاموس ----------
  const news = read('news.json');
  const day = new Date(news.updated + 'T00:00:00Z').toLocaleDateString('ar-SY-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  page('news/', {
    title: 'أخبار الشطرنج بالعربي', image: card('news', 'home'),
    description: clip(`آخر أخبار الشطرنج بالعربي، تحديث ${day}: ${news.items.slice(0, 2).map((n) => n.title).join('، ')}.`),
    body: () => `<h1>أخبار الشطرنج بالعربي</h1><p class="lead">آخر تحديث: ${day}. ملخصات قصيرة، والخبر الكامل عند المصدر.</p>
${news.items.map((n) => `<article class="news-item"><p class="muted">${esc(n.tag)}</p><h2>${esc(n.title)}</h2><p>${esc(n.body)}</p><p><a href="${esc(n.url)}" rel="noopener">الخبر الكامل على ${ltr(n.source)}</a></p></article>`).join('\n')}`,
  });
  page('glossary/', {
    title: 'قاموس مصطلحات الشطرنج بالعربي', image: card('glossary', 'home'),
    description: 'معنى مصطلحات الشطرنج بالعربي وبكلام بسيط: كش مات، تبييت، شوكة، تثبيت، غامبيت، تسوغتسفانغ، ELO وغيرها.',
    schema: { '@type': 'DefinedTermSet', name: 'قاموس مصطلحات الشطرنج', hasDefinedTerm: GLOSSARY.map(([name, description]) => ({ '@type': 'DefinedTerm', name, description })) },
    body: (up) => `<h1>قاموس مصطلحات الشطرنج</h1><p class="lead">كل كلمة بتسمعها عالرقعة، بالعربي وبكلام بسيط.</p>
<dl class="terms">${GLOSSARY.map(([term, text]) => `<div><dt>${esc(term)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl>
${nextLink(`${up}lessons/`, 'شوفهم عالرقعة: دروس الشطرنج')}`,
  });

  page('guide/', {
    title: 'شو في برقعتي؟ شرح كل قسم وكل زر', image: card('guide', 'home'),
    description: 'جولة بموقع رقعتي: كيف بتلعب وبتتعلّم، شو يعني التحليل والافتتاحيات ورتّب الرقعة، ومعنى علامات النقلات متل !! و ??.',
    schema: { '@type': 'FAQPage', name: 'شو في برقعتي؟', mainEntity: guide.ASK.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) },
    body: (up) => `${guide.render({ up, esc, boardSvg, pieceSvg, counts: { lessons: lessons.length, players: players.length } })}
<script src="${up}js/guide.js"></script>`,
  });

  page('privacy/', {
    title: 'الخصوصية', image: card('home'), index: false, description: 'شو بينحفظ على جهازك وبحسابك، وشو بيتسجّل من الزيارة إذا وافقت، وكيف بتغيّر رأيك.',
    body: () => `<article class="reading"><h1>الخصوصية</h1><p class="lead">رقعتي بلا إعلانات، والحساب اختياري. هون كل شي بيصير ببياناتك.</p>
<h2>مفتوح المصدر</h2><p>كل كود رقعتي مفتوح ${'<a href="https://github.com/yuosefedres3/raqaati">على GitHub</a>'}. فيك تشوف كيف بيشتغل، وتقترح تحسين.</p>
<h2>شو منستفيد من Google Analytics؟</h2><ul><li>منعرف أي دروس وألغاز بتفيد الناس، فمنعمل متلها أكتر.</li><li>منشوف وين الناس بتوقف، فمنصلّح الصفحة أو منبسّط الشرح.</li><li>منعرف من وين بتوصلوا لعنا ومن أي أجهزة، فمنخلّي الموقع مريح عليها.</li></ul>
<h2>شو بيتسجّل إذا وافقت؟</h2><p>الصفحات اللي فتحتها، من وين إجيت، بلدك أو مدينتك بشكل تقريبي، نوع جهازك ومتصفحك، والدروس والألغاز والمباريات والفيديوهات والتحدّيات اللي عملتها ونتايجها، وإذا كبست زر مشاركة. اسمك ما بينبعت، وما منستعمل شي للإعلانات.</p>
<p>غوغل بتميّز جهازك بملفات صغيرة (كوكيز) بتضل 6 شهور، وبتعالج البيانات عندها حسب ${'<a href="https://policies.google.com/privacy">سياسة خصوصيتها</a>'}. إذا ما وافقت، ما بيشتغل Google Analytics أبداً.</p>
<p><button type="button" class="btn primary" data-consent hidden>غيّر رأيك</button></p>
<h2>بلا حساب</h2><p>دروسك ومبارياتك وتقييمك محفوظين بمتصفحك وبس. إذا مسحت بياناته بينمسحوا.</p>
<h2>إذا دخلت بحساب Google</h2><ul><li>من غوغل مناخد رقم حسابك وبس، حتى نعرفك المرة الجاية. ما منطلب إيميلك ولا اسمك ولا صورتك.</li><li>منحفظ تقدّمك: الاسم والقطعة اللي اخترتهم، تقييمك، ألغازك، دروسك، نشاطك، أغلاطك، رقعك، وآخر 100 مباراة. هيك بيمشوا معك من جهاز لجهاز.</li><li>البيانات محفوظة بقاعدة بيانات عند Cloudflare، بالاتحاد الأوروبي. ما منبيعها وما منعطيها لحدا.</li><li>منحط كوكي وحدة ضرورية لتضل داخل، وبتخلص بعد 90 يوم.</li><li>بروفايلك ما حدا بيشوفه غيرك. إذا شغّلت «بروفايلي بينشاف برابط»، اللي معه الرابط بيشوف اسمك وصورتك وأرقامك ونشاطك، وفيك تسكّره إيمتى ما بدك.</li></ul>
<h2>إذا شغّلت الإشعارات</h2><p>منحفظ عنوان جهازك عند خدمة إشعارات متصفحك (متل غوغل أو آبل)، ومواعيد إشعاراتك، والأنواع اللي اخترتها. ما منربطهم بحسابك، ونص الإشعار بيكتبه جهازك. إذا وقّفتها من «بروفايلي» بينمسحوا، وإذا غبت كتير منوقّف لحالنا ومنمسحهم.</p>
<h2>إذا بعتّلنا لعبتك</h2><p>منحفظ النقلات أو الرابط، والاسم أو اللقب اللي كتبته، وحسابك ع تيك توك إذا حطيته، وملاحظتك. ما بيشوفهن غير صاحب الموقع، وما منربطهن بحسابك. إذا اخترنا لعبتك، منعرضها هي والاسم بفيديو ع قناتنا، وبلا اسم خصمك. ولنمنع الإغراق منحفظ بصمة مشفّرة من عنوان الإنترنت تبعك، وبتنمسح مع أول لعبة بتوصلنا بعد يوم.</p><p>فيك تسحب لعبتك من نفس الصفحة ومن نفس الجهاز، وبتنمسح دغري. وإذا ما سحبتها، منمسحها بعد حوالي 6 شهور. إذا نزل الفيديو وبدك نشيله، اكتبلنا.</p>
<h2>بدك تحذف حسابك؟</h2><p>افتح «بروفايلي» واكبس «احذف حسابي». بينمسح الحساب وكل اللي محفوظ فيه دغري. Cloudflare بتحتفظ بنسخ احتياطية لقاعدة البيانات كم يوم، وبعدها بتنمسح لحالها. وفيك من نفس الصفحة تنزّل نسخة من بياناتك.</p>
<p>إذا عمرك أقل من 16، اسأل أهلك قبل ما تدخل بحساب.</p>
<h2>الفيديوهات واللعب أونلاين</h2>
<p>الفيديوهات بتتحمّل من يوتيوب لما تشغّلها. واللعب أونلاين بيمرّ عبر خدمة عامة، فاكتب لقب بدل اسمك الكامل.</p>${CONTACT ? `\n<h2>عندك سؤال؟</h2><p>اكتبلنا على <a href="mailto:${esc(CONTACT)}"><bdi>${esc(CONTACT)}</bdi></a>.</p>` : ''}</article>`,
  });

  // رابط غلط: روابط كاملة لأن الصفحة بتطلع على أي مسار
  page('404/', {
    title: 'ما لقينا هالصفحة', image: card('home'), index: false, description: 'الرابط غلط أو الصفحة انتقلت. ارجع للرئيسية أو للدروس.',
    body: (up) => `<h1>ما لقينا هالصفحة</h1><p class="lead">الرابط غلط أو الصفحة انتقلت.</p><div class="row"><a class="btn primary" href="${up}">الصفحة الرئيسية</a><a class="btn" href="${up}lessons/">الدروس</a></div>`,
  });
  const lost = path.join(out, '404', 'index.html');
  fs.writeFileSync(path.join(out, '404.html'), fs.readFileSync(lost, 'utf8').replace(/<link rel="canonical"[^>]*>\s*/, '').replaceAll('="../', `="${site}`));
  fs.rmSync(path.join(out, '404'), { recursive: true });

  // ---------- الصفحة الرئيسية وخريطة الموقع ----------
  const homeFile = path.join(out, 'index.html');
  const home = fs.readFileSync(homeFile, 'utf8');
  const title = 'رقعتي: تعلّم الشطرنج بالعربي';
  const head = meta({ url: '', title, type: 'website', image: card('home'), description: 'موقع شطرنج عربي مجاني: دروس مشروحة على الرقعة، ألغاز، افتتاحيات، ولعب ضد الكمبيوتر مع مدرب بيشرح كل نقلة.' });
  const foot = '<footer class="site-foot"><p>رقعتي موقع شطرنج عربي مجاني ومفتوح المصدر، لتتعلّم وتلعب وتتابع الأخبار.</p><a href="guide/">شو في بالموقع؟</a><a href="lessons/">كل الدروس</a><a href="stories/">كل القصص</a><a href="players/">كل اللاعبين العرب</a><a href="news/">أخبار الشطرنج</a><a href="glossary/">قاموس الشطرنج</a><a href="privacy/">الخصوصية</a>' + follow + '<button type="button" class="quiet" data-install hidden>نزّل رقعتي تطبيق</button></footer>';
  const done = home.replace(/<title>.*?<\/title>/, `<title>${title}</title>`).replace('</head>', `  ${head}\n  <meta name="google-site-verification" content="${GOOGLE_KEY}">\n  <link rel="stylesheet" href="css/pages.css">\n  ${consent('')}\n  ${install('')}\n</head>`).replace('</main>', `</main>\n  ${foot}`);
  if (!done.includes('site-foot') || !done.includes('og:image')) throw new Error('index.html تغيّر شكله');
  fs.writeFileSync(homeFile, done);
  fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${site}${u}</loc>${u === 'news/' ? `<lastmod>${news.updated}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
  fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site}sitemap.xml\n`);
  return { pages: 1 + 7 + lessons.length + stories.length + players.length, indexed: urls.length };
}

module.exports = { build, content, boardSvg, pieceSvg, sections, esc, TITLES, COUNTRIES };
if (require.main === module) {
  const dir = process.argv[2];
  if (!dir) { console.error('node tools/build-site.js <folder>'); process.exit(1); }
  console.log(build(dir));
}

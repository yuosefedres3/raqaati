// صفحة «شو في بالموقع؟»: رقعة بتتجرّب، وبعدها شرح كل قسم وكل زر وكل علامة.
// الأيقونات والعلامات والخصوم بيجوا من كود الموقع نفسه، فما بيختلف الشرح عن الواقع.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Chess = require('../public/js/chess.js');
const Coach = require('../public/js/explain.js');
const Rating = require('../public/js/rating.js');

const source = fs.readFileSync(path.join(__dirname, '../public/js/game.js'), 'utf8').match(/const ICONS = (\{[\s\S]*?\n {2}\});/);
if (!source) throw new Error('أيقونات game.js تغيّر شكلها');
const ICONS = new Function(`return ${source[1]}`)();

// فخ ليغال. التقييمات من محرك الموقع نفسه (عمق 13)
const FEN = 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 5';
const START = 248;
const TRIES = [
  { san: 'Be2', cp: 17, grade: 'mistake', pick: 'رجّع الفيل', to: 'لـ e2', say: 'نقلة آمنة، بس كان عندك أقوى منها بكتير. راح تفوّقك.' },
  { san: 'Nxe5', cp: 264, grade: 'brilliant', pick: 'خود البيدق بالحصان', to: 'على e5', say: 'تركت الوزير للأكل عن قصد! إذا الأسود طمع فيه، بينمات بنقلتين.', line: ['Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'] },
  { san: 'Ng5', cp: -364, grade: 'blunder', pick: 'اهجم بالحصان', to: 'على g5', say: 'الوزير الأسود بياخد الحصان ببلاش، والمباراة قلبت عليك.' },
];
const chance = (cp) => Math.round(Coach.winChance(cp) * 100);
const number = (cp) => (cp > 0 ? '+' : '') + (cp / 100).toFixed(1);
// كل نقلة: من وين لوين، وشو انأكل
function steps(sans) {
  const chess = new Chess(FEN);
  const moves = sans.map((san) => {
    const m = chess.move(san);
    if (!m) throw new Error(`نقلة غلط بصفحة الشرح: ${san}`);
    return [m.from, m.to].map((s) => (typeof s === 'string' ? Chess.squareIndex(s) : s));
  });
  return { moves, end: chess.result() };
}

const PLACES = [
  ['للعب', [
    ['play', 'N', 'العب', `مباراة ضد الكمبيوتر. بتختار واحد من ${Rating.BOTS.length} خصوم، من سمسم (${Rating.BOTS[0].elo}) اللي لسا عم يتعلّم، لستوكفيش (${Rating.BOTS.at(-1).elo}). وبتختار لونك والوقت.`, 'شغّل «المدرب بيقيّم كل نقلة»، وبيقلك فوراً شو كان منيح وشو كان غلط.'],
    ['online', 'R', 'أونلاين', 'مباراة مع صاحبك. بتعمل رابط، بتبعتله ياه، وبس يفتحه بتبلّشوا. بدون حساب ولا تسجيل.', 'الساعة بتبلّش من أول نقلة.'],
    ['games', 'R', 'مبارياتي', 'آخر مبارياتك، وتقييمك كيف عم يتغيّر، ومستواك من بيدق لملك، والأوسمة اللي كسبتها.', 'من هون كمان بتنزّل نسخة احتياطية من تقدّمك.'],
  ]],
  ['للتعلّم', [
    ['learn', 'P', 'تعلّم', (n) => `${n.lessons} درس بالترتيب: الأساسيات، الافتتاحيات، التكتيك، وسط اللعبة، والنهايات. كل درس مشروح نقلة نقلة على الرقعة.`, 'بعد الشرح اكبس «جرّب بنفسك» والعب النقلات بإيدك.'],
    ['plan', 'K', 'خطة اليوم', 'درس، وتلات ألغاز، ومباراة أو مراجعة لأغلاطك. الموقع بيختارهم حسب الشي اللي عم تغلط فيه.', 'إذا ما بتعرف شو تعمل اليوم، افتحها وامشي معها.'],
    ['puzzles', 'Q', 'ألغاز', 'وضعية فيها نقلة بتربح، وعليك تلاقيها. الصعوبة بتطلع وبتنزل مع مستواك.', 'تبويب «من أغلاطك» فيه أغلاطك إنت من مبارياتك، لتتعلّم ما تعيدها.'],
    ['level', 'N', 'شو مستواك؟', 'ست وضعيات بتصعب أو بتسهل حسب جوابك. بالآخر منقلك من أي درس تبلّش، ومين الخصم المناسب إلك.', 'إذا بتعرف تلعب، ابدأ من هون بدل أول درس.'],
    ['race', 'Q', 'سباق الألغاز', 'كم لغز بتقدر تحل بتلات دقايق؟ بيبلّشوا سهلين وبيصعبوا، ومعك تلات غلطات بس.', 'بالآخر ابعت الرابط لرفيقك: بيلعب نفس ألغازك بالضبط، وبتشوفوا مين غلب.'],
    ['champion', 'K', 'العب مكان البطل', 'مباراة مشهورة بتوقف قبل كل نقلة، وعليك تحزر شو لعب البطل: لاعبين من سوريا والجزائر ومصر ولبنان والمغرب والإمارات، ومعهم فيشر ومورفي وأندرسن.', 'بتاخد نقاط حتى إذا لقيت نقلة غير نقلته، بس منيحة.'],
    ['openings', 'B', 'الافتتاحيات', 'الافتتاحية هي أول كم نقلة بالمباراة، وإلها أسماء متل «الصقلية» و«الإيطالية». هون بتمشي بأي خط، وبتشوف اسمه وفكرته والنقلات الجاية.', 'عجبك خط؟ اكبس «كمّلها ضد الكمبيوتر» وجرّبه.'],
  ]],
  ['للتحليل', [
    ['analysis', 'Q', 'حلّل', 'رقعة حرّة بتلعب عليها عن الطرفين. التحليل يعني المحرك بيقيّم كل نقلة: مين أحسن هلق، وكم خسرت بالغلطة، وشو كان الأحسن.', 'بعد أي مباراة اكبس «حلّل المباراة»، وبيطلعلك تقييم لكل نقلاتك.'],
    ['setup', 'N', 'رتّب الرقعة', 'بتحط الأحجار على كيفك: وضعية من كتاب، أو من مباراة لعبتها مع حدا. بعدها بتلعب عليها، والمدرب بيقيّم كل نقلة، أو بتخلّي Stockfish يكمّل عن الطرفين.', 'كل رقعة بتنحفظ لحالها وفيك تعمل لحد 12 رقعة. و«تراجع» بيرجّع أي تغيير.'],
  ]],
  ['للاكتشاف', [
    ['library', 'R', 'الموسوعة', 'قاموس لكل كلمة بتسمعها بالشطرنج، أبطال العالم، وكيف بتقرا النقلات.', null],
    ['videos', 'B', 'فيديوهات', 'شرح بالعربي من يوتيوب، ومع كل فيديو درس من عنا لتطبّق الفكرة.', null],
    ['people', 'K', 'لاعبين عرب', (n) => `${n.players} لاعب ولاعبة عندهم ألقاب، من كل البلاد العربية، مع تقييمهم وشرح كل لقب: GM وIM وغيرهم.`, null],
    ['stories', 'Q', 'قصص', 'حكايات من تاريخ الشطرنج، ومعها المباراة نفسها لتلعبها نقلة نقلة.', null],
    ['news', 'P', 'الأخبار', 'أخبار البطولات مختصرة بالعربي، وبتتحدّث كل يوم.', null],
  ]],
];

const BUTTONS = [
  ['hint', 'تلميح', 'بيرسملك سهم على أحسن نقلة. بالمباراة، إذا استعملته تقييمك ما بيتغيّر.'],
  ['undo', 'تراجع', 'بيرجّعك لقبل آخر نقلة لعبتها ضد الكمبيوتر. وكمان ما بيتغيّر تقييمك.'],
  ['flip', 'اقلب', 'بيقلب الرقعة لتشوفها من جهة الخصم.'],
  ['sound', 'الصوت', 'بيشغّل أصوات النقلات أو بيسكّتها.'],
  ['draw', 'تعادل', 'بالأونلاين: بتعرض على صاحبك تعادل، وهو بيقبل أو بيكمّل.'],
  ['flag', 'استسلم', 'بينهي المباراة وبتنحسب خسارة. بيسألك «أكيد؟» قبل.'],
  ['plus', 'جديدة', 'بيبلّش مباراة جديدة. وبالتحليل اسمه «من الأول».'],
];

const MARKS = {
  brilliant: 'ضحّيت بقطعة، والنقلة طلعت صح. أصعب علامة تاخدها.',
  great: 'النقلة الوحيدة القوية بهالوضعية، ولقيتها.',
  best: 'نفس النقلة اللي بيختارها المحرك.',
  excellent: 'قريبة كتير من الأحسن.',
  good: 'نقلة سليمة، بس في أحسن منها.',
  book: 'من نقلات الافتتاحيات المعروفة.',
  inaccuracy: 'خسرت شوي من أفضليتك.',
  miss: 'كان عندك كش مات، وما شفته.',
  mistake: 'خسرت جزء كبير من فرصتك.',
  blunder: 'نقلة بتقلب المباراة عليك.',
};

const ASK = [
  ['فيني اسمع الدروس؟', 'إي، إذا جهازك فيه صوت عربي. افتح أي درس وكبوس «اسمع الشرح». إذا ما طلع الزر، نزّل الصوت العربي من إعدادات اللغة أو القراءة بجهازك.'],
  ['شو هو تحدّي اليوم؟', 'لغز واحد على الصفحة الرئيسية، نفسه لكل الناس، وبيتغيّر كل يوم. إذا حلّيته كل يوم بيطلع عدد أيامك ورا بعض، وفيك تبعت نتيجتك على واتساب بدون ما تكشف الحل.'],
  ['وين بينحفظ تقدّمي؟', 'بمتصفحك، على جهازك. بدون حساب. إذا بدك تنقله لجهاز تاني، افتح «مبارياتي» واكبس «نزّل نسخة»، وعلى الجهاز التاني «رجّع نسخة».'],
  ['كيف بنزّل الموقع على الموبايل؟', 'آيفون: افتحه بسفاري، اكبس زر المشاركة، وبعدها «إضافة إلى الشاشة الرئيسية». أندرويد: من قائمة كروم (التلات نقط) اختار الإضافة للشاشة الرئيسية أو التثبيت. وبيصير متل أي تطبيق. وإذا فاتح الموقع من جوّا تيك توك أو إنستغرام، افتحه أول بالمتصفح.'],
  ['بيشتغل بدون نت؟', 'إي، بعد أول فتحة: اللعب ضد الكمبيوتر، والدروس، والألغاز، والتحليل. بس الأونلاين والفيديوهات بدهم نت.'],
  ['شو يعني العداد اللي جنب الرقعة؟', 'الأبيض فيه بيكبر لما الأبيض يكون أحسن. الرقم تقريباً بقيمة البيادق: ‎+3 يعني الأبيض متفوق بقيمة تلات بيادق، وM3 يعني كش مات بتلات نقلات.'],
  ['شو يعني تقييمي؟', `رقم بيقيس مستواك. بتبلّش من 800، وبيطلع لما تربح وبينزل لما تخسر. تقييمات خصوم الكمبيوتر تقريبية.`],
  ['لازم أدفع أو سجّل؟', 'لا. كله مجاني، وبدون حساب وبدون إعلانات.'],
];

function render({ up, esc, boardSvg, pieceSvg, counts }) {
  const start = new Chess(FEN);
  const svg = boardSvg(start, { up, live: true, label: 'وضعية من فخ ليغال، والدور للأبيض' });
  const tries = TRIES.map((t) => {
    const g = Coach.GRADES[t.grade];
    const played = steps([t.san]), full = steps([t.san, ...(t.line || [])]);
    if (t.line && full.end?.type !== 'mate') throw new Error('خط صفحة الشرح لازم يخلص بكش مات');
    return { t, g, data: { moves: played.moves, line: full.moves.slice(1), level: chance(t.cp), number: number(t.cp), mark: g.mark, label: g.label, color: g.color, say: t.say } };
  });
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const text = (x) => esc(typeof x === 'function' ? x(counts) : x);
  return `<section class="g-try" data-level="${chance(START)}" data-number="${number(START)}">
<div class="g-text"><h1>شو في بالموقع؟</h1><p class="lead">كل شي بيدور حوالين فكرة وحدة: بتلعب نقلة، ومنقلك فوراً إذا كانت منيحة وليش. جرّب هون. إنت الأبيض، شو بتلعب؟</p>
<div class="g-picks" role="group" aria-label="اختار نقلة">${tries.map(({ t, g, data }) => `<button type="button" class="g-pick" aria-pressed="false" style="--grade:${g.color}" data-try="${esc(JSON.stringify(data))}"><b aria-hidden="true">${g.mark}</b><span><strong>${esc(t.pick)}</strong> ${esc(t.to)}</span></button>`).join('')}</div>
<div class="g-say" aria-live="polite"><p class="muted">اختار نقلة من فوق.</p></div>
<button type="button" class="btn primary g-more" hidden>شوف كيف بينمات</button></div>
<div class="g-stage" dir="ltr"><div class="g-bar" aria-hidden="true"><i style="--level:${chance(START)}%"></i></div><div class="g-board">${svg}<span class="g-mark" aria-hidden="true" hidden></span></div><output class="g-num">${number(START)}</output></div>
</section>
<section><h2>من وين ببلّش؟</h2><div class="g-doors">
<a href="${up}#learn">${pieceSvg(up, 'wp')}<strong>ما بعرف العب</strong><span>أول درس بيعلّمك كيف بتتحرك كل قطعة.</span></a>
<a href="${up}#play">${pieceSvg(up, 'bn')}<strong>بعرف العب</strong><span>العب مباراة والمدرب شغّال، وشوف مستواك.</span></a>
<a href="${up}#plan">${pieceSvg(up, 'wq')}<strong>بدي أتحسّن</strong><span>خطة كل يوم حسب أغلاطك إنت.</span></a></div></section>
<section><h2>كل الأقسام</h2>
${PLACES.map(([group, rows]) => `<h3>${esc(group)}</h3><ul class="g-places">${rows.map(([to, piece, name, what, tip]) => `<li>${pieceSvg(up, 'w' + piece.toLowerCase())}<div><h4>${esc(name)}</h4><p>${text(what)}</p>${tip ? `<p class="g-tip">${esc(tip)}</p>` : ''}</div><a class="btn" href="${up}#${to}" aria-label="افتح ${esc(name)}">افتح</a></li>`).join('')}</ul>`).join('\n')}</section>
<section><h2>الأزرار تحت الرقعة</h2><dl class="g-buttons">${BUTTONS.map(([id, name, what]) => `<div><dt>${icon(ICONS[id])}<span>${esc(name)}</span></dt><dd>${esc(what)}</dd></div>`).join('')}</dl></section>
<section><h2>شو يعني العلامات؟</h2><p class="lead">بعد كل نقلة بيطلع عليها علامة. من الأحلى للأسوأ:</p><dl class="g-marks">${Object.entries(Coach.GRADES).map(([id, g]) => `<div style="--grade:${g.color}"><dt><b>${g.mark}</b><span>${esc(g.label)}</span></dt><dd>${esc(MARKS[id])}</dd></div>`).join('')}</dl></section>
<section class="g-ask"><h2>أسئلة بتنسأل</h2>${ASK.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
}

module.exports = { render, PLACES, MARKS, TRIES, ASK, FEN };

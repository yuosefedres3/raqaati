// قراءة شرح الدروس بصوت الجهاز نفسه. منستعمل بس الأصوات المحلية، فالنص ما بيطلع من الجهاز
(function (root) {
  'use strict';
  const PIECE = { K: 'الملك', Q: 'الوزير', R: 'القلعة', B: 'الفيل', N: 'الحصان' };
  const LETTER = { K: 'كيه', Q: 'كيو', R: 'آر', B: 'بي', N: 'إن' };
  const FILE = { a: 'إيه', b: 'بي', c: 'سي', d: 'دي', e: 'إي', f: 'إف', g: 'جي', h: 'إتش' };
  const NUMBER = ['', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية'];
  const square = (file, rank) => `${FILE[file]} ${NUMBER[rank]}`;
  // "Nf3" بتصير «الحصان على إف تلاتة»، حتى ما يلفظها الصوت حروف إنكليزية
  const speakable = (text) => text
    .replace(/ \([KQRBN]\)/g, '')
    .replace(/O-O-O( تبييت طويل)?/g, 'تبييت طويل').replace(/O-O( تبييت قصير)?/g, 'تبييت قصير')
    // الرموز لحالها بدرس كتابة النقلات
    .replace(/(^|\s)x(?=\s)/g, '$1حرف إكس').replace(/(^|\s)\+(?=\s)/g, '$1إشارة زائد').replace(/(^|\s)#(?=\s)/g, '$1إشارة المربّع')
    .replace(/([a-h][1-8])-(?=[a-h][1-8])/g, '$1، ')
    .replace(/([KQRBN])([a-h]?[1-8]?)(x?)([a-h])([1-8])([+#]?)(?![a-z0-9])/g, (_, p, from, x, f, r, end) => `${PIECE[p]} ${x ? 'بياكل على' : 'على'} ${square(f, r)}${end === '#' ? '، كش مات' : end ? '، كش' : ''}`)
    .replace(/\b([a-h])x([a-h])([1-8])([+#]?)/g, (_, a, f, r, end) => `بيدق ${FILE[a]} بياكل على ${square(f, r)}${end === '#' ? '، كش مات' : end ? '، كش' : ''}`)
    .replace(/\b([a-h])([1-8])([+#]?)/g, (_, f, r, end) => square(f, r) + (end === '#' ? '، كش مات' : end ? '، كش' : ''))
    // "K الملك" بدرس الرموز: منقرا اسم الحرف، مش القطعة مرتين
    .replace(/\b([KQRBN])(?= (?:الملك|الوزير|القلعة|الفيل|الحصان))/g, (_, p) => `حرف ${LETTER[p]}،`)
    .replace(/\b[KQRBN]\b/g, (p) => PIECE[p]).replace(/\b[a-h]\b/g, (f) => FILE[f])
    .replace(/8×8/g, 'تمانية بتمانية').replace(/[«»()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (typeof module !== 'undefined') { module.exports = { speakable }; return; }

  const synth = root.speechSynthesis;
  let voice = null, on = false, waiting = [];
  function look() {
    voice = synth?.getVoices().find((v) => v.localService && /^ar\b/i.test(v.lang)) || null;
    if (voice) waiting.splice(0).forEach((fn) => fn());
  }
  look();
  synth?.addEventListener?.('voiceschanged', look);
  const stop = () => { on = false; synth?.cancel(); };
  root.addEventListener('raqaati:page', stop);
  root.addEventListener('pagehide', stop);

  root.Speech = {
    get ready() { return !!voice; },
    get on() { return on; },
    // الأصوات أحياناً بتوصل بعد ما تنفتح الصفحة
    whenReady(fn) { if (!voice) waiting = [fn]; },
    start() { on = true; },
    stop,
    say(text) {
      if (!on || !voice) return;
      synth.cancel();
      const words = new SpeechSynthesisUtterance(speakable(text));
      Object.assign(words, { voice, lang: voice.lang, rate: 0.95 });
      synth.speak(words);
    },
  };
})(this);

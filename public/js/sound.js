// أصوات اللعبة: بتتولّد بالمتصفح، بدون ملفات
(function (root) {
  'use strict';
  let ctx = null, noise = null;
  const on = () => root.Store.pref('sound', true);

  function ready() {
    if (!ctx) {
      ctx = new (root.AudioContext || root.webkitAudioContext)();
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function fade(source, at, length, volume, through) {
    const gain = ctx.createGain(), start = ctx.currentTime + at;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    (through ? source.connect(through) : source).connect(gain).connect(ctx.destination);
    source.start(start);
    source.stop(start + length);
  }
  // طقّة خشب: ضجة قصيرة مفلترة
  function knock(freq, at, volume) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 2.5;
    fade(source, at, 0.09, volume, filter);
  }
  function tone(freq, at, length, volume, type = 'sine') {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    fade(osc, at, length, volume);
  }

  const SOUNDS = {
    move: () => { knock(900, 0, 1); tone(190, 0, 0.08, 0.3, 'triangle'); },
    capture: () => { knock(1800, 0, 1.2); knock(600, 0.045, 1.1); tone(120, 0, 0.14, 0.45, 'triangle'); },
    check: () => { knock(900, 0, 0.9); tone(740, 0.03, 0.12, 0.22); tone(988, 0.13, 0.2, 0.22); },
    end: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.15 + i * 0.11, 0.32, 0.16)),
  };

  // أسماء إضافية بتستعمل نفس الأصوات الأساسية
  SOUNDS.castle = () => { SOUNDS.move(); setTimeout(SOUNDS.move, 130); };
  SOUNDS.promote = SOUNDS.move;
  SOUNDS.win = SOUNDS.loss = SOUNDS.draw = SOUNDS.end;
  SOUNDS.tick = () => tone(880, 0, 0.12, 0.2);

  // المتصفح ما بيطلّع صوت قبل أول لمسة
  root.addEventListener('pointerdown', () => { try { ready(); } catch { /* بدون صوت */ } }, { once: true });

  // رجّة خفيفة بالموبايل (أندرويد)، وبتسكت مع الصوت
  const BUZZ = { good: 18, bad: [35, 45, 35] };

  root.Sound = {
    on,
    buzz(name) { if (on()) try { root.navigator.vibrate?.(BUZZ[name]); } catch { /* ما في رجّاج */ } },
    toggle() { root.Store.setPref('sound', !on()); return on(); },
    play(name) {
      if (!on()) return;
      try { ready(); SOUNDS[name]?.(); } catch { /* الجهاز ما بيدعم الصوت */ }
    },
  };
})(this);

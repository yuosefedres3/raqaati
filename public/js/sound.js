// أصوات اللعبة: خشب وأجراس بتتولّد بالمتصفح، بدون ملفات
(function (root) {
  'use strict';
  let ctx = null, out = null, buffers = null;
  const on = () => root.Store.pref('sound', true);

  // [تردد، مدة الخفوت، القوة] لكل رنّة من رنّات القطعة
  const WOOD = [[190, 0.028, 1], [430, 0.022, 0.6], [1180, 0.011, 0.45], [2350, 0.006, 0.3]];
  const HARD = [[150, 0.045, 1], [520, 0.025, 0.8], [1650, 0.012, 0.6], [3300, 0.006, 0.45]];
  const bell = (f) => [[f, 0.16, 1], [f * 2.01, 0.09, 0.35], [f * 3.02, 0.05, 0.12]];

  // hits: [وقت البداية، الرنّات، القوة، ضجة الصدمة]
  function render(hits, seconds) {
    const rate = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    for (const [at, modes, gain, click = 0] of hits) {
      for (let i = 0, start = Math.floor(at * rate); start + i < data.length; i++) {
        const t = i / rate;
        let v = click ? (Math.random() * 2 - 1) * click * Math.exp(-t / 0.0022) : 0;
        for (const [f, decay, amp] of modes) v += amp * Math.sin(2 * Math.PI * f * t) * Math.exp(-t / decay);
        data[start + i] += v * gain * Math.min(1, t / 0.0006);
      }
    }
    let peak = 0;
    for (const v of data) peak = Math.max(peak, Math.abs(v));
    if (peak) for (let i = 0; i < data.length; i++) data[i] /= peak;
    return buffer;
  }

  // [الصوت، علو الصوت]
  function build() {
    const make = (hits, seconds, volume) => [render(hits, seconds), volume];
    return {
      move: make([[0, WOOD, 1, 0.9]], 0.14, 0.75),
      capture: make([[0, HARD, 1, 1.4], [0.042, WOOD, 0.75, 0.8]], 0.2, 0.95),
      castle: make([[0, WOOD, 1, 0.9], [0.13, WOOD, 0.85, 0.8]], 0.28, 0.75),
      promote: make([[0, WOOD, 1, 0.9], [0.05, bell(784), 0.6], [0.14, bell(1175), 0.6]], 0.6, 0.65),
      check: make([[0, HARD, 1, 1.1], [0.03, bell(988), 0.7], [0.11, bell(1319), 0.55]], 0.55, 0.7),
      start: make([[0, bell(523), 0.7], [0.12, bell(784), 0.8]], 0.6, 0.45),
      win: make([523, 659, 784, 1047].map((f, i) => [i * 0.11, bell(f), 0.8]), 0.95, 0.6),
      loss: make([440, 370, 294].map((f, i) => [i * 0.17, bell(f), 0.8]), 0.95, 0.55),
      draw: make([[0, bell(523), 0.8], [0.2, bell(523), 0.7]], 0.75, 0.5),
      tick: make([[0, [[1900, 0.008, 1]], 1, 0.5]], 0.05, 0.4),
    };
  }

  function ready() {
    if (!ctx) {
      ctx = new (root.AudioContext || root.webkitAudioContext)();
      out = ctx.createDynamicsCompressor();
      out.connect(ctx.destination);
      buffers = build();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  // المتصفح ما بيطلّع صوت قبل أول لمسة
  root.addEventListener('pointerdown', () => { try { ready(); } catch { /* بدون صوت */ } }, { once: true });

  root.Sound = {
    on,
    toggle() { root.Store.setPref('sound', !on()); return on(); },
    play(name) {
      if (!on()) return;
      try {
        ready();
        const [buffer, volume] = buffers[name];
        const source = ctx.createBufferSource(), gain = ctx.createGain();
        source.buffer = buffer;
        // فرق بسيط بكل مرة حتى ما تطلع النقلات نسخة طبق الأصل
        if (name === 'move' || name === 'capture') source.playbackRate.value = 0.95 + Math.random() * 0.1;
        gain.gain.value = volume;
        source.connect(gain).connect(out);
        source.start();
      } catch { /* الجهاز ما بيدعم الصوت */ }
    },
  };
})(this);

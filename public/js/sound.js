// أصوات اللعبة: مجموعة sfx من Lichess (الرخصة بملف assets/sound/LICENSE.txt)
(function (root) {
  'use strict';
  let ctx = null;
  const on = () => root.Store.pref('sound', true);

  // [الملف، مرات تكراره]
  const SOUNDS = {
    move: ['Move'], castle: ['Move', 2], promote: ['Move'], capture: ['Capture'], check: ['Check'],
    start: ['GenericNotify'], win: ['Victory'], loss: ['Defeat'], draw: ['Draw'], tick: ['LowTime'],
  };
  const files = {}, buffers = {};
  // منجيب الملفات من أول ما يفتح الموقع، ومنفكّها بعد أول لمسة
  for (const [name] of Object.values(SOUNDS)) {
    files[name] = files[name] || fetch(`assets/sound/${name}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  }

  function ready() {
    if (!ctx) {
      ctx = new (root.AudioContext || root.webkitAudioContext)();
      for (const [name, file] of Object.entries(files)) {
        buffers[name] = file.then((data) => data && new Promise((done, fail) => ctx.decodeAudioData(data, done, fail))).catch(() => null);
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  // المتصفح ما بيطلّع صوت قبل أول لمسة
  root.addEventListener('pointerdown', () => { try { ready(); } catch { /* بدون صوت */ } }, { once: true });

  root.Sound = {
    on,
    toggle() { root.Store.setPref('sound', !on()); return on(); },
    async play(sound) {
      if (!on()) return;
      try {
        ready();
        const [name, times = 1] = SOUNDS[sound];
        const buffer = await buffers[name];
        if (!buffer) return;
        for (let i = 0; i < times; i++) {
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.start(ctx.currentTime + i * 0.13);
        }
      } catch { /* الجهاز ما بيدعم الصوت */ }
    },
  };
})(this);

// بيرسم بطاقات المشاركة (1200×630) بمجلد cards/ باستعمال Edge أو Chrome المنزّل عالجهاز.
// الاستعمال: node tools/make-cards.js          (الناقصة بس)
//           node tools/make-cards.js --all      (كلها من جديد)
//           node tools/make-cards.js story-mazen (وحدة)
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const Chess = require('../public/js/chess.js');
const { content, boardSvg, pieceSvg, esc, sections, TITLES, COUNTRIES } = require('./build-site.js');
const OUT = path.join(__dirname, '..', 'cards');
const PUBLIC = path.join(__dirname, '..', 'public');
const BROWSER = process.env.BROWSER_PATH || ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => fs.existsSync(p));

const wordmark = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8').match(/<svg class="wordmark"[\s\S]*?<\/svg>/)[0];
const CSS = `*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;display:grid;grid-template-columns:1fr 630px;background:#141b23;color:#eef0ea;font-family:'IBM Plex Sans Arabic'}
.t{padding:52px 56px 44px 40px;display:flex;flex-direction:column}.t h1{font:700 88px/1.02 'Markazi Text';text-wrap:balance}.t h1.long{font-size:70px}.t h1 bdi{font-size:.8em}.t p{font-size:30px;line-height:1.55;color:#c3cbd3;margin-top:18px}
.wordmark{height:84px;width:auto;color:#e9b949;margin-top:auto;align-self:flex-start}
.fig{width:630px;height:630px;display:block}.b-light{fill:#e9ebdf}.b-dark{fill:#6f8f6d}.b-last{fill:#f7ec4a80}
.one{background:#6f8f6d;display:grid;place-items:center}.one .piece{width:520px;height:520px}
.mark{background:#e9b949;color:#1d1606;display:grid;place-items:center;align-content:center;font:600 210px/1 'IBM Plex Sans Arabic';direction:ltr}.mark.w{font-size:170px}
.gold{background:#f4c553;color:#1d1606}.gold .t p{color:#1d1606}.gold .wordmark{color:#1d1606}
.kings{display:grid;grid-template-columns:1fr 1fr}.kings div{display:grid;align-content:center;justify-items:center;font-size:40px;font-weight:600;background:#e9ebdf}.kings div+div{background:#1f4a3a;color:#fff}.kings .piece{width:300px;height:300px}`;

function list() {
  const { lessons, stories, players } = content();
  const text = (title, sub) => `<div class="t"><h1${title.length > 19 ? ' class="long"' : ''}>${esc(title)}</h1><p>${esc(sub)}</p>${wordmark}</div>`;
  const board = (chess, o) => boardSvg(chess, { ...o, up: '/' });
  const one = (id) => `<div class="one">${pieceSvg('/', id)}</div>`;
  const mark = (code) => `<div class="mark${code.length > 2 ? ' w' : ''}">${code}</div>`;
  const start = new Chess();
  const cards = {
    home: text('تعلّم الشطرنج بالعربي', 'دروس، ألغاز، ومدرب بيشرحلك كل نقلة. مجاناً.') + board(start),
    lessons: text('دروس شطرنج بالعربي', 'من حركة القطع للنهايات، كله على الرقعة.') + one('wp'),
    stories: text('قصص من تاريخ الشطرنج', 'من بغداد العباسية لبطل العالم مازن فندي.') + one('bn'),
    news: text('أخبار الشطرنج بالعربي', 'بطولات ونتائج من كل العالم، مختصرة كل يوم.') + one('wn'),
    glossary: text('قاموس الشطرنج', 'شو يعني غامبيت وتبييت وشوكة؟ بكلام بسيط.') + one('br'),
    players: text('لاعبين الشطرنج العرب', 'ألقابهم وتقييماتهم، بلد بلد.') + one('wk'),
  };
  for (const l of lessons) {
    // اللغز بيطلع قبل الحل، والافتتاحية بعد نقلاتها
    const parts = sections(l), end = parts[parts.length - 1];
    const quiz = l.puzzle || l.fen;
    cards[`lesson-${l.id}`] = text(l.title, l.summary) + board(new Chess(quiz ? l.fen : end.fen), { flip: l.side === 'b', last: quiz ? [] : end.last });
  }
  const emblem = { shatranj: 'wk', turk: 'bn', fischer72: 'wr', polgar: 'wq', deepblue: 'bb' };
  for (const s of stories) {
    const game = new Chess();
    let last = [];
    for (const m of s.moves ? s.moves.split(' ') : []) { const x = game.move(m); last = [x.from, x.to]; }
    cards[`story-${s.id}`] = text(s.title, s.when) + (s.moves ? board(game, { last }) : one(emblem[s.id] || 'wk'));
  }
  const mazen = text('مازن فندي', 'بطل العالم تحت 13 سنة، مرتين بأسبوع واحد. من سوريا.') + `<div class="kings"><div>${pieceSvg('/', 'wk')}السريع</div><div>${pieceSvg('/', 'wk')}الخاطف</div></div>`;
  cards['story-mazen'] = { gold: true, html: mazen };
  for (const [code, name, about] of TITLES) cards[`title-${code}`] = text(name, about) + mark(code);
  for (const p of players) if (p.name && (p.title === 'GM' || p.note)) {
    const title = TITLES.find((t) => t[0] === p.title)[1];
    cards[`player-${p.id}`] = p.name === 'مازن فندي' ? { gold: true, html: mazen } : text(p.name, `${title} من ${COUNTRIES[p.country]}`) + mark(p.title);
  }
  return cards;
}

async function main() {
  const args = process.argv.slice(2);
  const all = list();
  const names = Object.keys(all).filter((n) => (args.includes('--all') || args.includes(n) || (!args.length && !fs.existsSync(path.join(OUT, n + '.jpg')))));
  if (!names.length) return console.log('ما في شي ناقص');
  if (!BROWSER) throw new Error('ما لقيت Edge ولا Chrome. حط مكانه بـ BROWSER_PATH');
  fs.mkdirSync(OUT, { recursive: true });
  const server = http.createServer((req, res) => {
    if (req.url === '/assets/pieces.svg') { res.setHeader('Content-Type', 'image/svg+xml'); return res.end(fs.readFileSync(path.join(PUBLIC, 'assets/pieces.svg'))); }
    if (req.url === '/css/fonts.css' || /^\/fonts\/[\w-]+\.woff2$/.test(req.url)) { res.setHeader('Content-Type', req.url.endsWith('.css') ? 'text/css' : 'font/woff2'); return res.end(fs.readFileSync(path.join(PUBLIC, req.url))); }
    const c = all[req.url.slice(1)];
    if (!c) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<!DOCTYPE html><html lang="ar" dir="rtl"><link href="/css/fonts.css" rel="stylesheet"><style>${CSS}</style><body class="${c.gold ? 'gold' : ''}">${c.html || c}</body></html>`);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'raqaati-cards-'));
  const browser = spawn(BROWSER, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const port = await new Promise((resolve, reject) => {
      let log = '';
      browser.stderr.on('data', (d) => { log += d; const m = log.match(/ws:\/\/127\.0\.0\.1:(\d+)/); if (m) resolve(m[1]); });
      browser.on('exit', () => reject(new Error('المتصفح سكّر')));
      setTimeout(() => reject(new Error('المتصفح ما رد')), 20000).unref();
    });
    const queue = [...names];
    // تبويب واحد وقدّام: المتصفح ما بيحمّل الخطوط للتبويبات المخفية
    {
      const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
      const ws = new WebSocket(tab.webSocketDebuggerUrl);
      await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; });
      let id = 0;
      const waiting = new Map();
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { waiting.get(m.id)?.(m.result || {}); waiting.delete(m.id); } };
      const call = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
      await call('Page.bringToFront');
      await call('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
      for (let name; (name = queue.shift());) {
        await call('Page.navigate', { url: base + name });
        // منستنى الخطوط، ومنتأكد إن النص ما طلع برّا البطاقة
        // سؤال قصير كل شوي بدل انتظار جوا الصفحة، لأن الانتقال بيلغي أي انتظار قديم
        let state;
        for (const end = Date.now() + 10000; !state && Date.now() < end; await new Promise((r) => setTimeout(r, 30))) {
          const check = await call('Runtime.evaluate', { returnByValue: true, expression: `(() => { const t = document.querySelector('.t'); if (location.pathname !== '/${name}' || document.readyState !== 'complete' || !t || !t.scrollHeight || document.fonts.status !== 'loaded' || !document.fonts.check("700 80px 'Markazi Text'", 'شطرنج') || !document.fonts.check("400 30px 'IBM Plex Sans Arabic'", 'شطرنج')) return null; return { over: t.scrollHeight > 630 || t.scrollWidth > t.clientWidth }; })()` });
          state = check.result?.value;
        }
        if (!state) throw new Error(`${name}: الخط ما تحمّل`);
        if (state.over) throw new Error(`${name}: النص أكبر من البطاقة`);
        const shot = await call('Page.captureScreenshot', { format: 'jpeg', quality: 84 });
        fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(shot.data, 'base64'));
      }
      ws.close();
    }
    console.log(`${names.length} بطاقة`);
  } finally {
    server.close();
    server.closeAllConnections();
    // المتصفح ممكن يكون سكّر قبل، فما منستنى أكتر من 5 ثواني
    await Promise.race([new Promise((r) => { if (browser.exitCode !== null) return r(); browser.once('exit', r); browser.kill(); }), new Promise((r) => setTimeout(r, 5000))]);
    browser.stderr.destroy();
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 }); } catch { /* مجلد مؤقت */ }
  }
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });

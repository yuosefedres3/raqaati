// نسخة النشر: كل صفحة إلها عنوان ووصف وبطاقة، وكل رابط داخلي بيوصل
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build, content, sections } = require('../tools/build-site.js');
const SITE = 'https://example.test/chess/';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'raqaati-pages-'));
build(dir, SITE);
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const { lessons, stories, players } = content();
const urls = ['', 'lessons/', 'answers/', 'stories/', 'players/', 'news/', 'glossary/', 'guide/', 'privacy/', ...lessons.map((l) => `lesson/${l.id}/`), ...stories.map((s) => `story/${s.id}/`), ...players.map((p) => `player/${p.id}/`)];
const html = new Map(urls.map((u) => [u, fs.readFileSync(path.join(dir, u, 'index.html'), 'utf8')]));
const one = (page, re, url) => { const all = [...page.matchAll(re)]; assert.equal(all.length, 1, `${url}: ${re}`); return all[0][1]; };

test('every page has its own title, description, canonical and an existing share card', () => {
  const titles = new Map();
  for (const [url, page] of html) {
    const title = one(page, /<title>([^<]+)<\/title>/g, url);
    assert.ok(!titles.has(title), `${url} و ${titles.get(title)}: نفس العنوان`);
    titles.set(title, url);
    assert.ok(one(page, /<meta name="description" content="([^"]+)">/g, url).length >= 20, url);
    assert.equal(one(page, /<link rel="canonical" href="([^"]+)">/g, url), SITE + url);
    const image = one(page, /<meta property="og:image" content="([^"]+)">/g, url);
    assert.ok(image.startsWith(SITE) && fs.existsSync(path.join(dir, image.slice(SITE.length))), `${url}: ${image}`);
    if (url) JSON.parse(one(page, /<script type="application\/ld\+json">(.+?)<\/script>/g, url));
    assert.ok(!/undefined|NaN|\[object/.test(page), url);
  }
});

test('every internal link and file works', () => {
  const seen = new Map();
  for (const [url, page] of html) for (const [, link] of page.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|#)/.test(link)) continue;
    const file = path.join(dir, url, link.split('#')[0]);
    if (!seen.has(file)) seen.set(file, fs.existsSync(file) && (!fs.statSync(file).isDirectory() || fs.existsSync(path.join(file, 'index.html'))));
    assert.ok(seen.get(file), `${url} -> ${link}`);
  }
});

test('the not-found page works from any path', () => {
  const lost = fs.readFileSync(path.join(dir, '404.html'), 'utf8');
  assert.ok(lost.includes('noindex') && !lost.includes('canonical'));
  for (const [, link] of lost.matchAll(/(?:href|src)="([^"]*)"/g)) assert.ok(/^(https:|#)/.test(link), link);
});

test('sitemap lists every page meant for search, and only those', () => {
  const listed = [...fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(SITE.length));
  assert.deepEqual(listed.sort(), urls.filter((u) => !html.get(u).includes('noindex')).sort());
});

test('lesson pages keep every explanation and every move', () => {
  for (const l of lessons) {
    const parts = sections(l), moves = parts.map((p) => p.moves).join(' ').replace(/\d+[.…]\s?/g, '').split(/\s+/).filter(Boolean);
    assert.deepEqual(moves, l.steps.map((s) => s[0]).filter(Boolean), l.id);
    for (const [, text] of l.steps) if (text) assert.ok(parts.some((p) => p.text === text), l.id);
  }
});

test('puzzle pages do not give the solution away in the share text', () => {
  for (const l of lessons.filter((x) => x.puzzle)) {
    const d = html.get(`lesson/${l.id}/`).match(/name="description" content="([^"]+)"/)[1];
    const first = l.steps.find((s) => s[0])[0];
    assert.ok(!d.includes(first), `${l.id}: ${first}`);
  }
});

// pages.css بيتحمّل كمان بالصفحة الرئيسية، فما لازم يغيّر شي بالموقع نفسه
test('page styles stay inside the plain pages', () => {
  const css = fs.readFileSync(path.join(__dirname, '../public/css/pages.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{[^}]*\}\s*\}/g, '').replace(/@media[^{]+\{/g, '');
  for (const [, selectors] of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const s of selectors.split(',')) assert.match(s.trim(), /^\.leaf|site-foot|^\.consent|^(body:not\(\.leaf\) )?\.install/);
});

// الإحصاءات: ولا اتصال بغوغل قبل الموافقة، ولا رمز غرفة بعدها
function visit(choice, { hash = '', host = 'raqaati.pages.dev', agent = 'Chrome', path: pathname = '/' } = {}) {
  const added = [], on = {}, node = () => ({ dataset: {}, setAttribute() {}, addEventListener(k, f) { this[k] = f; }, showModal() { this.open = true; }, close() { this.open = false; }, focus() {} });
  const store = new Map(choice ? [['consent', choice]] : []);
  const location = { hash, search: '', pathname, hostname: host, origin: 'https://' + host, reload() { on.reloaded = true; } };
  const window = { addEventListener: (k, f) => { on[k] = f; }, dispatchEvent() {} };
  const document = { currentScript: { dataset: { id: 'G-TEST' }, src: 'https://' + host + '/js/consent.js' }, title: 't', cookie: '', createElement: node, getElementById: (id) => (id === 'nav' ? {} : null),
    querySelector: () => null, querySelectorAll: () => [], head: { append: (x) => added.push(x.src) }, body: { append: (x) => { on.dialog = x; } } };
  new Function('window', 'document', 'location', 'navigator', 'localStorage', 'setTimeout', fs.readFileSync(path.join(__dirname, '../public/js/consent.js'), 'utf8'))(window, document, location, { userAgent: agent },
    { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }, (f) => f());
  on.DOMContentLoaded();
  return { added, on, store, location, sent: () => JSON.stringify((window.dataLayer || []).map((a) => [...a])), press: (v) => on.dialog.click({ target: { dataset: { answer: v } } }) };
}
test('analytics loads only after the visitor agrees', () => {
  const first = visit(null);
  assert.ok(first.on.dialog.open);
  assert.deepEqual(first.added, []);
  first.press('no');
  assert.deepEqual([first.added, first.store.get('consent'), first.on.dialog.open], [[], 'no', false]);
  const yes = visit(null);
  yes.press('yes');
  assert.equal(yes.added.length, 1);
  for (const v of [visit('no'), visit('yes', { host: 'localhost' }), visit(null, { agent: 'Googlebot/2.1' })]) assert.deepEqual([v.added, v.on.dialog], [[], undefined]);
  assert.equal(visit(null, { path: '/privacy/' }).on.dialog, undefined);
});
test('each visit is counted once', () => {
  const v = visit('yes', { hash: '#learn' });
  const views = () => v.sent().split('"page_view"').length - 1;
  v.on['raqaati:page']();
  assert.equal(views(), 0); // الأولى من config
  v.location.hash = '#news'; v.on['raqaati:page'](); v.on['raqaati:page']();
  assert.equal(views(), 1);
});
test('analytics never receives an online room code', () => {
  const v = visit('yes', { hash: '#online-abcd1234-w-10_0' });
  assert.ok(v.sent().includes('/app/online') && !v.sent().includes('abcd1234'));
  v.location.hash = '#lesson-italian'; v.on['raqaati:page']();
  v.location.hash = '#online-zzzz9999-b-none'; v.on['raqaati:page']();
  assert.ok(v.sent().includes('/app/lesson-italian') && !v.sent().includes('zzzz9999'));
});

test('no page asks Google for fonts', () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..');
  for (const f of ['public/index.html', 'public/css/style.css', 'public/css/pages.css', 'public/css/fonts.css', 'tools/build-site.js', 'tools/make-cards.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(root, f), 'utf8'), /fonts\.(googleapis|gstatic)\.com/, f);
  }
  const css = fs.readFileSync(path.join(root, 'public/css/fonts.css'), 'utf8');
  for (const [, file] of css.matchAll(/url\(\.\.\/([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(root, 'public', file)), file);
});

// صفحة الشرح لازم تلحق الموقع: كل قسم بالقائمة، وكل علامة، وكل زر
test('the guide covers every section and every grade', () => {
  const guide = require('../tools/guide.js'), Coach = require('../public/js/explain.js');
  const app = fs.readFileSync(path.join(__dirname, '../public/js/app.js'), 'utf8');
  const pages = [...app.match(/const PAGES = \[([\s\S]*?)\n  \];/)[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]).filter((id) => id !== 'home');
  const shown = guide.PLACES.flatMap(([, rows]) => rows.map((r) => r[0]));
  for (const id of [...pages, 'setup', 'plan']) assert.ok(shown.includes(id), id);
  assert.deepEqual(Object.keys(guide.MARKS), Object.keys(Coach.GRADES));
  const buttons = new Set([...fs.readFileSync(path.join(__dirname, '../public/js/game.js'), 'utf8').matchAll(/tool\((?:Sound\.on\(\) \? )?'(\w+)'/g)].map((m) => m[1]));
  for (const id of buttons) assert.ok(html.get('guide/').includes('g-buttons') && fs.readFileSync(path.join(__dirname, '../tools/guide.js'), 'utf8').includes(`['${id}', `), id);
});

// الشرح لازم يناسب المتصفح اللي الزائر فاتح منه، خصوصاً المتصفح اللي جوّا تيك توك
test('the install guide knows which browser the visitor is in', () => {
  const window = { addEventListener() {} };
  const document = { currentScript: { src: 'https://raqaati.pages.dev/js/install.js' } };
  new Function('window', 'document', fs.readFileSync(path.join(__dirname, '../public/js/install.js'), 'utf8'))(window, document);
  const at = (userAgent, maxTouchPoints = 0) => window.Install.where({ userAgent, maxTouchPoints });
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
  const android = 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) ';
  assert.equal(at(iphone + 'Version/18.5 Mobile/15E148 Safari/604.1'), 'ios');
  assert.equal(at(iphone + 'CriOS/140.0 Mobile/15E148 Safari/604.1'), 'ios');
  assert.equal(at(iphone + 'Mobile/15E148 musical_ly_38.1.0 BytedanceWebview/d8a21c6'), 'app');
  assert.equal(at(iphone + 'Mobile/15E148 Instagram 350.0'), 'app');
  assert.equal(at(android + 'Chrome/140.0 Mobile Safari/537.36'), 'android');
  assert.equal(at('Mozilla/5.0 (Linux; Android 15; Pixel 8 Build/AP4A; wv) AppleWebKit/537.36 Version/4.0 Chrome/140.0 Mobile Safari/537.36 trill_380'), 'app');
  assert.equal(at('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15', 5), 'ios');
  assert.equal(at('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36'), 'desktop');
});

test('defense pages carry the branches and the plan', () => {
  for (const l of lessons.filter((x) => x.branches)) {
    const page = html.get(`lesson/${l.id}/`);
    for (const b of l.branches) assert.ok(page.includes(b.title) && page.includes(b.steps.at(-1)[1]), `${l.id}: ${b.title}`);
    assert.ok(page.includes(l.plan.mistake), l.id);
  }
});

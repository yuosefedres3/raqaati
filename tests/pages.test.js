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
const urls = ['', 'lessons/', 'stories/', 'players/', 'news/', 'glossary/', ...lessons.map((l) => `lesson/${l.id}/`), ...stories.map((s) => `story/${s.id}/`), ...players.map((p) => `player/${p.id}/`)];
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
    if (/^(https?:|#)/.test(link)) continue;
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
  const css = fs.readFileSync(path.join(__dirname, '../public/css/pages.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]+\{/g, '');
  for (const [, selectors] of css.matchAll(/([^{}]+)\{[^{}]*\}/g)) for (const s of selectors.split(',')) assert.match(s.trim(), /^\.leaf|site-foot/);
});

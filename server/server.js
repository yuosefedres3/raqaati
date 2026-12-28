// الباك اند: بيقدّم الموقع وبيحفظ التقدّم والمباريات بقاعدة بيانات SQLite. بدون أي حزم خارجية.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const ROOT = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.mp3': 'audio/mpeg', '.json': 'application/json; charset=utf-8' };
const LEVELS = ['1', '2', '3', '4', '5', '6'];

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE IF NOT EXISTS progress (lesson TEXT PRIMARY KEY, done_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT, played_at TEXT NOT NULL,
      level TEXT NOT NULL, color TEXT NOT NULL, result TEXT NOT NULL, moves TEXT NOT NULL);
  `);
  return db;
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  res.end(Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 100_000) { reject(new Error('too large')); req.destroy(); }
    });
    req.on('end', () => { try { resolve(JSON.parse(data)); } catch (e) { reject(e); } });
  });
}

async function api(db, req, res, route) {
  if (route === '/api/progress' && req.method === 'GET') {
    return send(res, 200, db.prepare('SELECT lesson FROM progress').all().map((r) => r.lesson));
  }
  if (route === '/api/games' && req.method === 'GET') {
    return send(res, 200, db.prepare('SELECT * FROM games ORDER BY id DESC LIMIT 30').all());
  }
  if (req.method !== 'POST') return send(res, 404, { error: 'not found' });
  // طلبات الكتابة لازم تكون JSON، وهيك ما بيقدر موقع تاني يبعتها من المتصفح
  if (!String(req.headers['content-type']).startsWith('application/json')) return send(res, 415, { error: 'json only' });
  let body;
  try { body = await readJson(req); } catch { return send(res, 400, { error: 'bad json' }); }

  if (route === '/api/progress') {
    if (typeof body?.lesson !== 'string' || !/^[a-z0-9-]{1,60}$/.test(body.lesson)) return send(res, 400, { error: 'bad lesson' });
    db.prepare('INSERT OR IGNORE INTO progress VALUES (?, ?)').run(body.lesson, new Date().toISOString());
    return send(res, 201, { ok: true });
  }
  if (route === '/api/games') {
    const { level, color, result, moves } = body || {};
    if (!(LEVELS.includes(level) || level === 'online') || !['w', 'b'].includes(color) || !['win', 'loss', 'draw'].includes(result) ||
        typeof moves !== 'string' || moves.length > 10_000) return send(res, 400, { error: 'bad game' });
    db.prepare('INSERT INTO games (played_at, level, color, result, moves) VALUES (?, ?, ?, ?, ?)')
      .run(new Date().toISOString(), level, color, result, moves);
    return send(res, 201, { ok: true });
  }
  return send(res, 404, { error: 'not found' });
}

// الحسابات بالتجربة المحلية وبس: RAQAATI_ACCOUNTS=1، وبدون غوغل
async function account(env, req, res) {
  const { handle } = await import(`../accounts/${{ push: 'push', send: 'send' }[req.url.split('/')[2]] || 'api'}.mjs`);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  const answer = await handle(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env);
  res.writeHead(answer.status, { ...Object.fromEntries(answer.headers), 'Set-Cookie': answer.headers.getSetCookie() });
  res.end(Buffer.from(await answer.arrayBuffer()));
}

function createServer(dbFile, accounts = null) {
  const db = openDb(dbFile);
  const server = http.createServer((req, res) => {
    // منع DNS rebinding: الخادم محلي وبس
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return send(res, 403, { error: 'forbidden' });
    let route;
    try { route = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { return send(res, 400, { error: 'bad url' }); }
    if (accounts && /^\/api\/(account|push|send)\//.test(route)) return account(accounts, req, res).catch(() => send(res, 500, { error: 'server error' }));
    if (route.startsWith('/api/')) return api(db, req, res, route).catch(() => send(res, 500, { error: 'server error' }));
    const file = path.join(ROOT, route === '/' ? 'index.html' : route);
    if (!file.startsWith(ROOT + path.sep)) return send(res, 403, { error: 'forbidden' });
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, { error: 'not found' });
      send(res, 200, data, TYPES[path.extname(file)] || 'application/octet-stream');
    });
  });
  server.on('close', () => db.close());
  return server;
}

module.exports = { createServer };

if (require.main === module) {
  const port = Number(process.env.PORT) || 4173;
  const { openD1, fakeGoogle } = require('./d1.js');
  const accounts = process.env.RAQAATI_ACCOUNTS ? { DB: openD1(':memory:'), provider: fakeGoogle() } : null;
  createServer(path.join(__dirname, '..', 'data', 'chess.db'), accounts)
    .on('error', (e) => console.error(e.code === 'EADDRINUSE' ? `الموقع شغال أصلاً على http://localhost:${port}` : e.message))
    .listen(port, '127.0.0.1', () => {
    console.log(`مدرسة الشطرنج شغالة على http://localhost:${port}`);
  });
}

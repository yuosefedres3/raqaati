// نفس واجهة Cloudflare D1 فوق node:sqlite، للتجربة المحلية والاختبارات
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function openD1(file) {
  const db = new DatabaseSync(file);
  db.exec(fs.readFileSync(path.join(__dirname, '..', 'accounts', 'schema.sql'), 'utf8'));
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ success: true, results: db.prepare(sql).all(...args) }),
    run: async () => ({ success: true, meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return {
    prepare,
    async batch(list) {
      db.exec('BEGIN');
      try { const out = []; for (const s of list) out.push(await s.run()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    close: () => db.close(),
  };
}
// بديل غوغل للتجربة المحلية: بيدخّل دغري بلا سؤال. ما بيوصل للموقع المنشور
const fakeGoogle = (who = () => 'dev') => ({
  start: (env, { redirect, state }) => `${redirect}?state=${state}&code=${encodeURIComponent(who())}`,
  finish: async (env, { code }) => 'dev-' + code,
});
module.exports = { openD1, fakeGoogle };

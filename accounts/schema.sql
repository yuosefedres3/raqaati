-- قاعدة بيانات الحسابات (Cloudflare D1). من غوغل منحفظ رقم الحساب وبس: لا إيميل ولا اسم ولا صورة
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google TEXT NOT NULL UNIQUE,
  slug TEXT UNIQUE,
  data TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  updated INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);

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
-- التذكير اليومي: عنوان الجهاز عند خدمة الإشعارات والوقت الجاي وبس، بلا أي ربط بالحساب. at: إيمتى التذكير الجاي، sent: كم تذكير انبعت من آخر زيارة
CREATE TABLE IF NOT EXISTS push (endpoint TEXT PRIMARY KEY, at INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS push_at ON push(at);
-- مفتاح توقيع الإشعارات: الخادم بيعمله لحاله أول مرة
CREATE TABLE IF NOT EXISTS push_key (id INTEGER PRIMARY KEY CHECK (id = 1), pub TEXT NOT NULL, jwk TEXT NOT NULL);

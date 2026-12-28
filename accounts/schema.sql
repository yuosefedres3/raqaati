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
-- الإشعارات: عنوان الجهاز عند خدمة الإشعارات والمواعيد وبس، بلا أي ربط بالحساب.
-- at: الموعد الجاي (مرة باليوم)، topics: شو اختار (1 تذكير، 2 ملخص الأسبوع، 4 دروس، 8 أخبار)، since: أول موعد للتذكير، week: موعد الملخص، seen: آخر جديد شافه
CREATE TABLE IF NOT EXISTS reminders (endpoint TEXT PRIMARY KEY, at INTEGER NOT NULL, topics INTEGER NOT NULL DEFAULT 1, since INTEGER NOT NULL, week INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS reminders_at ON reminders(at);
-- «ابعتلنا لعبتك»: who بصمة يومية لمنع الإغراق وبتنمسح بعدها، token بصمة رمز السحب
CREATE TABLE IF NOT EXISTS sent (id INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT NOT NULL UNIQUE, at INTEGER NOT NULL, who TEXT, moves TEXT NOT NULL, link TEXT NOT NULL, side TEXT NOT NULL, name TEXT NOT NULL, tiktok TEXT NOT NULL, note TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS sent_at ON sent(at);
-- مفتاح توقيع الإشعارات: الخادم بيعمله لحاله أول مرة
CREATE TABLE IF NOT EXISTS push_key (id INTEGER PRIMARY KEY CHECK (id = 1), pub TEXT NOT NULL, jwk TEXT NOT NULL);

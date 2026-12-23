# رقعتي: تعلّم الشطرنج

موقع عربي مفتوح المصدر لتعلّم الشطرنج: لعب ضد Stockfish مع مدرب بيقيّم كل نقلة، لعب أونلاين مع صاحبك برابط، ساعة وقت، تقييم للاعب وللروبوتات، «جرّب مرة تانية» على أغلاطك، وبيتنزّل عالموبايل وبيشتغل بدون نت، ألغاز تكتيكية بتقييم وسلسلة يومية، دروس، موسوعة افتتاحيات، قصص وأخبار.

**الموقع:** https://raqaati.pages.dev/

## التشغيل على جهازك
لازم Node.js 24 أو أحدث. على ويندوز دبل كليك على `start.bat`، أو:

```
node server/server.js
```

بعدها افتح http://localhost:4173

## اللعب أونلاين
بدون خادم خاص: النقلات بتمرق عن طريق وسيط MQTT العام `broker.emqx.io` (مجاني وبدون ضمانات)، بغرفة اسمها رمز عشوائي. اللي بيعرف الرمز بيقدر يشوف المباراة.

## المحتويات
- `public/` الموقع نفسه (بدون خطوة بناء)
- `tools/build-site.js` وقت النشر بس: بيعمل صفحة عادية لكل درس وقصة ولاعب، وخريطة الموقع. العنوان بالمتغيّر `SITE_URL`
- `cards/` بطاقات المشاركة، وبتنرسم بـ `node tools/make-cards.js`
- `server/` باك اند محلي اختياري بيحفظ التقدّم بـ SQLite
- `tests/` للفحص: `node --test tests/*.test.js`
- `tools/` بناء ملف الافتتاحيات

بدك تضيف درس أو قصة؟ شوف [CONTRIBUTING.md](CONTRIBUTING.md).

## الرخص
- كود الموقع: GPL-3.0 (ملف `LICENSE`).
- المحرك: [Stockfish.js](https://github.com/nmrugg/stockfish.js) 19.0.2، GPL-3.0، بدون تعديل.
- القطع: Staunty من Lichess وتعديل cm-chessboard، [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). **غير تجارية**، فإذا حدا بده يستعمل المشروع تجارياً لازم يبدّلها.
- بيانات اللاعبين: [Wikidata](https://www.wikidata.org/)، CC0.
- الفيديوهات: لأصحابها، وبتشتغل من يوتيوب مع اسم القناة. ما في فيديو منسوخ بالمشروع.
- الخطوط: Markazi Text وIBM Plex Sans Arabic، SIL OFL 1.1 (الرخص بـ `public/fonts/`).
- الألغاز: [قاعدة ألغاز Lichess](https://database.lichess.org/#puzzles)، CC0. الاختيار بـ `node tools/pick-puzzles.js <الملف>`.
- الافتتاحيات: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings)، CC0.

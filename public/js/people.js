// صفحتين بالموسوعة: لاعبين البلاد العربية وألقابهم، والفيديوهات
(function (root) {
  const TITLES = [
    ['GM', 'غراند ماستر', 'أستاذ دولي كبير. أعلى لقب بالشطرنج.', 'تقييم 2500 وتلات نورمات'],
    ['IM', 'أستاذ دولي', 'تاني أعلى لقب مفتوح للكل.', 'تقييم 2400 وتلات نورمات'],
    ['FM', 'أستاذ فيدي', 'تالت لقب، وما بده نورمات.', 'تقييم 2300'],
    ['CM', 'مرشح أستاذ', 'أول لقب بالسلّم.', 'تقييم 2200'],
    ['WGM', 'غراند ماستر سيدات', 'أعلى لقب خاص بالسيدات.', 'تقييم 2300 وتلات نورمات'],
    ['WIM', 'أستاذة دولية', 'تاني لقب للسيدات.', 'تقييم 2200 وتلات نورمات'],
    ['WFM', 'أستاذة فيدي', 'تالت لقب للسيدات.', 'تقييم 2100'],
    ['WCM', 'مرشحة أستاذة', 'أول لقب للسيدات.', 'تقييم 2000'],
  ];
  const COUNTRIES = { eg: 'مصر', dz: 'الجزائر', ma: 'المغرب', tn: 'تونس', ly: 'ليبيا', sd: 'السودان', ae: 'الإمارات', qa: 'قطر', bh: 'البحرين', kw: 'الكويت', sa: 'السعودية', om: 'عُمان', ye: 'اليمن', iq: 'العراق', sy: 'سوريا', jo: 'الأردن', lb: 'لبنان', ps: 'فلسطين', mr: 'موريتانيا' };
  const plain = (s) => s.toLowerCase().replace(/[\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  function filter(players, { title, country, text }) {
    const words = plain(text || '').split(/\s+/).filter(Boolean);
    return players.filter((p) => (!title || p.title === title) && (!country || p.country === country)
      && words.every((w) => plain(p.name + ' ' + p.latin).includes(w)));
  }
  if (typeof module !== 'undefined') { module.exports = { TITLES, COUNTRIES, filter }; return; }

  const { UI } = root;
  const { h, fill, btn } = UI;
  const cache = {};
  const load = (name) => (cache[name] ||= fetch(`data/${name}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch((e) => { delete cache[name]; throw e; }));
  const out = (href, text, cls) => h('a', { href, class: cls, target: '_blank', rel: 'noopener' }, text);
  const page = (title, name, draw) => {
    const token = UI.view;
    fill(UI.main, h('h1', {}, title), h('p', {}, 'عم حمّل…'));
    load(name).then((data) => { if (UI.alive(token)) draw(data); })
      .catch(() => { if (UI.alive(token)) fill(UI.main, h('h1', {}, title), h('p', { class: 'bad' }, 'ما قدرت حمّل الصفحة. تأكد من النت وحدّثها.')); });
  };

  // احتفال ببطل: ملكين بالدهبي، ملك لكل لقب
  const HERO = { name: 'مازن فندي', until: '2027-02-01', source: 'https://sana.sy/en/sport/2367507/' };
  function celebrate(full) {
    const crown = (label, cls) => h('span', { class: 'crown ' + cls }, UI.icon('K'), h('b', {}, label));
    return h('section', { class: 'cheer' + (full ? ' full' : '') },
      full ? h('div', { class: 'confetti', 'aria-hidden': 'true' }, Array.from({ length: 28 }, (_, i) => h('i', { style: `--x:${(i * 37) % 100}%;--d:${(i % 9) * 0.16}s;--r:${(i % 5) * 80 - 160}deg` }))) : null,
      h('div', { class: 'cheer-text' },
        h('p', {}, 'مبروك لسوريا وللعرب'),
        h(full ? 'h1' : 'h2', {}, HERO.name),
        h('p', {}, 'بطل العالم تحت 13 سنة، مرتين بأسبوع واحد. أول سوري بياخد لقب العالم بالسريع والخاطف.'),
        full ? out(HERO.source, 'الخبر من وكالة سانا') : h('a', { class: 'btn', href: '#story-mazen' }, 'احكيلي قصته'), ' ',
        h('a', { class: 'btn', href: '#champion-samarkand' }, 'العب مكانه')),
      h('div', { class: 'crowns' }, crown('السريع', 'light'), crown('الخاطف', 'dark')));
  }

  const STEP = 40;
  function people(id) {
    page('لاعبين من البلاد العربية', 'champions', ({ players }) => {
      const state = { title: TITLES.some((t) => t[0] === id) ? id : 'GM', country: '', text: '', show: STEP };
      const list = h('ol', { class: 'players' });
      const count = h('p', { class: 'muted', role: 'status' });
      const about = h('p', { class: 'title-about' });
      const more = btn('كمان', () => { state.show += STEP; draw(); }, 'btn');
      const tabs = h('div', { class: 'title-tabs', role: 'group', 'aria-label': 'اللقب' });
      const row = (p) => h('li', {},
        h('b', { class: 'title-mark' }, p.title),
        h('div', { class: 'who' },
          h('strong', {}, UI.pageUrl('') ? h('a', { href: UI.pageUrl(`player/${p.id}/`) }, p.name || h('bdi', { dir: 'ltr' }, p.latin)) : p.name || h('bdi', { dir: 'ltr' }, p.latin)),
          h('small', {}, COUNTRIES[p.country], p.name ? [' ', h('bdi', { dir: 'ltr' }, p.latin)] : null),
          p.note ? h('p', {}, p.note) : null),
        h('div', { class: 'elo' }, h('b', {}, p.rating), h('small', {}, 'بشهر ', h('bdi', { dir: 'ltr' }, p.date.replace('-', '/'))), h('small', {}, `أعلى شي ${p.peak}`)),
        out(`https://ratings.fide.com/profile/${p.id}`, 'الصفحة على FIDE', 'fide'));
      function draw() {
        // البحث بالاسم بيمشي على كل الألقاب
        const found = filter(players, { ...state, title: state.text.trim() ? '' : state.title });
        const [code, name, text, need] = TITLES.find((t) => t[0] === state.title);
        fill(tabs, TITLES.map(([t, title]) => h('button', { type: 'button', class: 'chip' + (t === state.title ? ' on' : ''), title, 'aria-pressed': String(t === state.title), onclick: () => { state.title = t; state.show = STEP; draw(); } }, t)));
        fill(about, h('strong', {}, `${name} (${code}). `), `${text} عادةً بده ${need}.`);
        count.textContent = found.length ? `${found.length} بالقائمة` : 'ما في حدا بهالاختيار. جرّب لقب أو بلد تاني.';
        fill(list, found.slice(0, state.show).map(row));
        more.hidden = found.length <= state.show;
      }
      const countries = Object.keys(COUNTRIES).filter((c) => players.some((p) => p.country === c));
      fill(UI.main,
        h('h1', {}, 'لاعبين من البلاد العربية'),
        h('p', { class: 'muted' }, 'اللقب من الاتحاد الدولي (FIDE) وبيضل معك طول العمر. اختار لقب لتعرف شو يعني ومين عنده ياه. النورم هو نتيجة قوية ببطولة رسمية قدّام لاعبين عندهم ألقاب.'),
        celebrate(),
        tabs, about,
        h('div', { class: 'people-find' },
          h('input', { type: 'search', placeholder: 'ابحث بالاسم، عربي أو إنكليزي', 'aria-label': 'ابحث عن لاعب', oninput: (e) => { state.text = e.target.value; state.show = STEP; draw(); } }),
          h('select', { 'aria-label': 'البلد', onchange: (e) => { state.country = e.target.value; state.show = STEP; draw(); } },
            h('option', { value: '' }, 'كل البلاد'), countries.map((c) => h('option', { value: c }, COUNTRIES[c])))),
        count, list, more,
        h('h2', {}, 'من تاريخ العرب مع الشطرنج'),
        h('ul', { class: 'elders' },
          h('li', {}, h('strong', {}, 'العدلي'), h('p', {}, 'لاعب ومؤلف من القرن التاسع. كتب واحد من أول الكتب عن الشطرنج (الشطرنج القديم) حوالي سنة 842. الكتاب ضاع، بس مسائله وصلت عن طريق اللي بعده.'), out('https://en.wikipedia.org/wiki/Al-Adli', 'المصدر: ويكيبيديا')),
          h('li', {}, h('strong', {}, 'أبو بكر الصولي'), h('p', {}, 'أديب ولاعب ببلاط تلات خلفاء عباسيين، وألّف «كتاب الشطرنج».'), out('https://en.wikipedia.org/wiki/Abu_Bakr_bin_Yahya_al-Suli', 'المصدر: ويكيبيديا'))),
        h('p', {}, 'من هالزمن كمان: ', h('a', { href: '#lesson-arabian' }, 'تعلّم المات العربي'), '.'),
        h('h2', {}, 'من وين المعلومات'),
        h('p', { class: 'muted' }, 'الأسماء والألقاب والتقييمات من ', out('https://www.wikidata.org/', 'Wikidata'), '، وكل تقييم جنبه تاريخه. القائمة مو كاملة، والتقييم الرسمي لليوم بصفحة اللاعب على FIDE. الأسماء اللي ما إلها كتابة عربية بالمصدر تركناها بالإنكليزي.'));
      draw();
    });
  }

  function videos() {
    page('فيديوهات بالعربي', 'videos', (groups) => {
      const card = (v) => {
        const url = `https://www.youtube.com/watch?v=${v.id}`;
        const stage = h('div', { class: 'video-stage' });
        const cover = root.People.cover(v.next[0]);
        const inside = [h('span', { class: 'play-mark', 'aria-hidden': 'true' }), h('span', {}, `${v.minutes} دقيقة`)];
        // جوا claude.ai ما بيشتغل فيديو خارجي، فمنفتحه على يوتيوب
        if (root.claude) fill(stage, cover, h('a', { href: url, target: '_blank', rel: 'noopener', 'aria-label': `افتح على يوتيوب: ${v.title}` }, inside));
        else fill(stage, cover, h('button', { type: 'button', 'aria-label': `شغّل: ${v.title}`, onclick: () => {
          UI.track('video_play', { item_id: v.id, title: v.title });
          const frame = h('iframe', { src: `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`, title: v.title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
          fill(stage, frame);
          frame.focus();
        } }, inside));
        return h('li', {}, stage, h('h3', {}, v.title),
          h('p', { class: 'muted' }, h('bdi', {}, v.by), v.cc ? '، رخصة مفتوحة (CC BY)' : '، حقوقه لصاحبه'),
          h('p', { class: 'video-links' }, h('a', { href: '#' + v.next[0] }, `بعده: ${v.next[1]}`), root.claude ? null : out(url, 'على يوتيوب')));
      };
      fill(UI.main,
        h('h1', {}, 'فيديوهات بالعربي'),
        h('p', { class: 'muted' }, 'احضر فيديو، وبعده طبّق الفكرة بدرس من عنا. الفيديوهات لأصحابها وبتشتغل من يوتيوب، وما بينحمّل منها شي قبل ما تكبس.'),
        groups.map((g) => [h('h2', {}, g.group), h('ul', { class: 'videos' }, g.videos.map(card))]));
    });
  }
  root.People = { people, videos, celebrate, hero: () => (new Date() < new Date(HERO.until) ? celebrate() : null) };
})(this);

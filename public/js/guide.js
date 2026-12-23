// رقعة صفحة «شو في بالموقع؟»: كبسة على نقلة بتحرّك القطعة، والعداد، وبتعطي العلامة
(function () {
  'use strict';
  const host = document.querySelector('.g-try');
  if (!host) return;
  const board = host.querySelector('.g-board'), svg = board.querySelector('svg'), fill = host.querySelector('.g-bar i');
  const number = host.querySelector('.g-num'), mark = host.querySelector('.g-mark'), say = host.querySelector('.g-say'), more = host.querySelector('.g-more');
  const picks = [...host.querySelectorAll('.g-pick')];
  const pieces = [...svg.querySelectorAll('use')].map((el) => ({ el, home: +el.dataset.at }));
  const lit = ['', ''].map(() => { const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect'); r.setAttribute('class', 'b-last'); r.setAttribute('width', 40); r.setAttribute('height', 40); r.style.display = 'none'; svg.querySelector('.b-dark').after(r); return r; });
  let timer, chosen = null;

  const spot = (i) => [(i % 8) * 40, Math.floor(i / 8) * 40];
  function reset() {
    clearTimeout(timer);
    for (const p of pieces) { p.at = p.home; p.el.style.transform = ''; p.el.style.opacity = ''; }
  }
  function move([from, to]) {
    const taken = pieces.find((p) => p.at === to), p = pieces.find((x) => x.at === from);
    if (taken) { taken.at = -1; taken.el.style.opacity = 0; }
    p.at = to;
    const [x0, y0] = spot(p.home), [x, y] = spot(to);
    p.el.parentNode.append(p.el); // فوق باقي القطع وهي عم تمشي
    p.el.getBoundingClientRect();
    p.el.style.transform = `translate(${x - x0}px, ${y - y0}px)`;
    [from, to].forEach((s, k) => { const [a, b] = spot(s); lit[k].setAttribute('x', a); lit[k].setAttribute('y', b); lit[k].style.display = 'block'; });
  }
  function level(percent, text) { fill.style.setProperty('--level', percent + '%'); number.textContent = text; }
  function badge(square, text, color) {
    mark.hidden = false;
    mark.textContent = text;
    mark.style.setProperty('--grade', color);
    mark.style.left = `${((square % 8) + 1) * 12.5}%`;
    mark.style.top = `${Math.floor(square / 8) * 12.5}%`;
    mark.classList.remove('pop');
    mark.getBoundingClientRect();
    mark.classList.add('pop');
  }
  function tell(strong, text, color) {
    const p = document.createElement('p'), b = document.createElement('strong');
    b.textContent = strong;
    p.textContent = text;
    say.style.setProperty('--grade', color);
    say.classList.add('on');
    say.replaceChildren(b, p);
  }
  function choose(button) {
    chosen = JSON.parse(button.dataset.try);
    picks.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
    reset();
    move(chosen.moves[0]);
    level(chosen.level, chosen.number);
    badge(chosen.moves[0][1], chosen.mark, chosen.color);
    tell(chosen.label, chosen.say, chosen.color);
    more.hidden = !chosen.line.length;
    button.classList.add('seen');
  }
  more.addEventListener('click', () => {
    reset();
    move(chosen.moves[0]);
    mark.hidden = true;
    more.hidden = true;
    const queue = chosen.line.slice(), color = chosen.color;
    const next = () => {
      const m = queue.shift();
      move(m);
      if (queue.length) { timer = setTimeout(next, 950); return; }
      level(100, 'كش مات');
      badge(m[1], '#', color);
      tell('كش مات!', 'خسر الأبيض الوزير، وربح المباراة. اسمه «فخ ليغال»، وعمره أكتر من 250 سنة.', color);
    };
    timer = setTimeout(next, 700);
  });
  picks.forEach((b) => b.addEventListener('click', () => choose(b)));
})();

/* ترتيب الكلمات — كلمات الجملة مبعثرة في بطاقات باهتة؛ يسحبها الطالب لترتيبها (أو يضغط كلمة ثم جانب كلمة أخرى).
   السحب يُدخل الكلمة في الفراغ بين كلمتين، وتنزاح البقية بترتيبها.
   الكلمة التي وصلت مكانها الصحيح تُقفل فيه: لا تُسحب ولا تُضغط ولا تزيحها الكلمات الأخرى.
   كل كلمة تقف في مكانها الصحيح تأخذ لونها الحقيقي فورًا، وحين تكتمل الجملة تُحسب النقطة. */
'use strict';

const wordsOf = it => it.text.trim().split(/\s+/);

Play.register({
  settings: ['timer'],
  label: it => it.hint || wordsOf(it).slice(0, 3).join(' ') + '…',
  answer: it => it.text,
  round(it) {
    const words = wordsOf(it);
    Play.head(it.hint || '');
    const row = el('div', 'word-row');
    const order = scramble(words.map((w, i) => i), (a, b) => words[a] === words[b]);
    let selected = null, placedBefore = 0;

    /* الفراغات بين الكلمات: قبل كل كلمة وبعد آخر كلمة في كل سطر */
    let boxes = null, gap = null;
    const caret = el('div', 'word-gap');
    const measure = () => {
      const o = row.getBoundingClientRect();
      boxes = [...row.children].map(c => { const r = c.getBoundingClientRect(); return { c, l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, h: r.height }; });
    };
    const findGap = ev => {
      const o = row.getBoundingClientRect(), x = ev.clientX - o.left, y = ev.clientY - o.top;
      if (y < -90 || y > o.height + 90 || x < -120 || x > o.width + 120) return undefined;
      const mid = b => b.t + b.h / 2;
      const near = boxes.reduce((a, b) => Math.abs(mid(b) - y) < Math.abs(mid(a) - y) ? b : a);
      const line = boxes.filter(b => Math.abs(mid(b) - mid(near)) < near.h / 2);
      const k = line.findIndex(b => x > (b.l + b.r) / 2);
      const after = k < 0 ? null : line[k], before = k < 0 ? line[line.length - 1] : line[k - 1];
      return after ? after.c : (boxes[boxes.indexOf(before) + 1] || { c: null }).c;
    };
    /* نقل c إلى ما قبل ref (أو الآخر): الكلمات المقفلة ثابتة، والحرّة وحدها تنزاح في الأماكن الباقية */
    const plan = (c, ref) => {
      const chips = [...row.querySelectorAll('.word-chip')], free = chips.filter(k => !k.classList.contains('locked'));
      const at = ref ? chips.indexOf(ref) : chips.length, rest = free.filter(k => k !== c);
      const from = free.indexOf(c), to = rest.filter(k => chips.indexOf(k) < at).length;
      if (from === to) return null;
      rest.splice(to, 0, c);
      return { near: free[to], later: to > from, order: chips.map(k => k.classList.contains('locked') ? k : rest.shift()) };
    };
    const clearGap = () => {
      caret.remove();
      if (boxes) boxes.forEach(b => { b.c.style.translate = ''; });
    };
    const showGap = () => {
      clearGap();
      if (!gap) return;
      /* الخط عند المكان الذي ستستقر فيه الكلمة فعلًا */
      const i = boxes.findIndex(b => b.c === gap.near), n = boxes[i], o = boxes[gap.later ? i + 1 : i - 1];
      const same = o && Math.abs(o.t - n.t) < n.h / 2 ? o : null;
      const x = gap.later ? (same ? (n.l + same.r) / 2 : n.l - 8) : (same ? (n.r + same.l) / 2 : n.r + 8);
      Object.assign(caret.style, { left: x + 'px', top: n.t - 14 + 'px', height: n.h + 28 + 'px' });
      n.c.style.translate = gap.later ? '12px 0' : '-12px 0';
      if (same && !same.c.classList.contains('locked')) same.c.style.translate = gap.later ? '-12px 0' : '12px 0';
      row.appendChild(caret);
    };
    /* إدخال الكلمة في مكانها الجديد، وتنزلق البقية إليه */
    const insert = (c, order) => {
      const from = new Map([...row.children].map(k => [k, k.getBoundingClientRect()]));
      order.forEach(k => row.appendChild(k));
      from.forEach((a, k) => {
        const b = k.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (k !== c && (dx || dy)) k.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' });
      });
    };

    /* تلوين لحظي: البطاقة في موضعها الصحيح ملوّنة، وغيرها باهتة */
    const check = (silent) => {
      const chips = [...row.children];
      let placed = 0;
      chips.forEach((c, k) => {
        const ok = c.textContent === words[k];
        if (ok && !c.classList.contains('placed')) c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300 });
        c.classList.toggle('placed', ok);
        c.classList.toggle('locked', ok);
        if (ok) placed++;
      });
      if (!silent && placed > placedBefore && placed < words.length) FX.play('good');
      placedBefore = placed;
      if (placed !== words.length) return;
      row.classList.add('solved');
      chips.forEach(c => c.classList.add('locked'));
      Play.good(row);
      Play.finish(1, { delay: 1800 });
    };
    order.forEach(i => {
      const c = el('div', 'word-chip');
      c.textContent = words[i];
      c.style.setProperty('--c', CHIP_COLORS[i % CHIP_COLORS.length]);
      dragItem(c, {
        onMove(ev) {
          if (!boxes) measure();
          const ref = findGap(ev);
          clearGap();
          gap = ref === undefined ? null : plan(c, ref);
          showGap();
        },
        onDrop() {
          const g = gap;
          clearGap();
          gap = boxes = null;
          if (!g) return;
          insert(c, g.order);
          check();
        },
        onTap(ev) {
          if (!selected) { selected = c; c.classList.add('sel'); return; }
          if (selected !== c) {
            /* يمين الكلمة المضغوطة = قبلها، ويسارها = بعدها */
            const r = c.getBoundingClientRect();
            const sides = [c, c.nextSibling];
            if (ev.clientX <= r.left + r.width / 2) sides.reverse();
            const go = plan(selected, sides[0]) || plan(selected, sides[1]);
            if (go) insert(selected, go.order);
          }
          selected.classList.remove('sel');
          selected = null;
          check();
        },
      });
      row.appendChild(c);
    });
    Play.board.appendChild(row);
    check(true);
  },
});

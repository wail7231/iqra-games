/* ترتيب الكلمات — كلمات الجملة مبعثرة في بطاقات باهتة؛ يسحبها الطالب لترتيبها (أو يضغط كلمة ثم جانب كلمة أخرى).
   السحب يُدخل الكلمة في الفراغ بين كلمتين، وتنزاح البقية بترتيبها.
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
      if (y < -90 || y > o.height + 90 || x < -120 || x > o.width + 120) return null;
      const mid = b => b.t + b.h / 2;
      const near = boxes.reduce((a, b) => Math.abs(mid(b) - y) < Math.abs(mid(a) - y) ? b : a);
      const line = boxes.filter(b => Math.abs(mid(b) - mid(near)) < near.h / 2);
      const k = line.findIndex(b => x > (b.l + b.r) / 2);
      const after = k < 0 ? null : line[k], before = k < 0 ? line[line.length - 1] : line[k - 1];
      return { before, after, ref: after ? after.c : (boxes[boxes.indexOf(before) + 1] || { c: null }).c, t: near.t, h: near.h };
    };
    const clearGap = () => {
      caret.remove();
      if (boxes) boxes.forEach(b => { b.c.style.translate = ''; });
    };
    const showGap = c => {
      clearGap();
      if (!gap || gap.ref === c || gap.ref === c.nextSibling) { gap = null; return; }
      const { before, after } = gap;
      const x = before && after ? (before.l + after.r) / 2 : after ? after.r + 8 : before.l - 8;
      Object.assign(caret.style, { left: x + 'px', top: gap.t - 14 + 'px', height: gap.h + 28 + 'px' });
      if (before) before.c.style.translate = '12px 0';
      if (after) after.c.style.translate = '-12px 0';
      row.appendChild(caret);
    };
    /* إدخال الكلمة في مكانها الجديد، وتنزلق البقية إليه */
    const insert = (c, ref) => {
      const from = new Map([...row.children].map(k => [k, k.getBoundingClientRect()]));
      row.insertBefore(c, ref);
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
          gap = findGap(ev);
          showGap(c);
        },
        onDrop() {
          const g = gap;
          clearGap();
          gap = boxes = null;
          if (!g) return;
          insert(c, g.ref);
          check();
        },
        onTap(ev) {
          if (!selected) { selected = c; c.classList.add('sel'); return; }
          if (selected !== c) {
            /* يمين الكلمة المضغوطة = قبلها، ويسارها = بعدها */
            const r = c.getBoundingClientRect();
            let ref = ev.clientX > r.left + r.width / 2 ? c : c.nextSibling;
            if (ref === selected || ref === selected.nextSibling) ref = ref === c ? c.nextSibling : c;
            insert(selected, ref);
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

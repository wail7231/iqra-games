/* أدوات مشتركة بين صفحات الاختبارات — IQRA Network */
'use strict';

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const toAr = n => String(n).replace(/[0-9]/g, d => AR_DIGITS[+d]);

/* نسخة الطالب (موقع GitHub): تختفي أزرار الرجوع إلى القوائم وأداة التحفيظ ونسخ الرابط */
const TESTS_SITE = 'https://wail7231.github.io/iqra-games/';
const IS_STUDENT_COPY = /[?&]student(=|&|$)/.test(location.search) || (location.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(location.hostname));
if (IS_STUDENT_COPY) document.documentElement.classList.add('student-copy');
/* زر «نسخ رابط الطالب» في صفحتي اختبار السورة والجزء */
document.addEventListener('click', e => {
  const b = e.target.closest('.btn-share-test');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const page = b.dataset.page || location.pathname.split('/').pop(), n = b.dataset.n || new URLSearchParams(location.search).get('n');
  const m = !b.dataset.n && new URLSearchParams(location.search).get('m');
  const url = TESTS_SITE + 'tests/' + page + '?n=' + n + (m ? '&m=' + m : '');
  const done = () => toast('نُسخ رابط الطالب');
  if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => prompt('رابط الطالب', url));
  else prompt('رابط الطالب', url);
});

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
  json(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } },
};

/* خلط لا يترك عنصرًا في موضعه الصحيح (same: متى يُعدّ عنصران متطابقين، كالكلمة المكررة) */
function scramble(arr, same = (a, b) => a === b) {
  const home = s => s.filter((x, k) => same(x, arr[k])).length;
  let best = null, left = Infinity;
  for (let i = 0; i < 60 && left; i++) {
    const s = shuffle(arr);
    /* ما بقي في مكانه يُبدَّل مع موضع يُخرج الاثنين من مكانيهما */
    s.forEach((x, k) => {
      if (!same(s[k], arr[k])) return;
      const j = shuffle(s.map((_, m) => m)).find(m => m !== k && !same(s[m], arr[k]) && !same(s[k], arr[m]));
      if (j !== undefined) [s[k], s[j]] = [s[j], s[k]];
    });
    const n = home(s);
    if (n < left) { left = n; best = s; }
  }
  return best || arr.slice();
}
/* ============================================================
   صف «ترتيب الكلمات» (لعبة ترتيب الكلمات واختبار ترتيب كلمات الآيات):
   الكلمات مخلوطة ولا تبدأ أيٌّ منها في مكانها؛ السحب يُدخل الكلمة في الفراغ بين كلمتين،
   والضغط على كلمة ثم على جانب كلمة أخرى يضعها بجانبها. الكلمة التي تصل مكانها الصحيح
   تُقفل فيه: لا تُسحب ولا تُضغط ولا تزيحها الكلمات الأخرى.
   wordRow(words, { color(i), canMove(), onMove(), onCheck(placed, total, silent) })
   → { row, check(silent), hint(), placed(), done() }
   ============================================================ */
function wordRow(words, { color, canMove = () => true, onMove, onCheck } = {}) {
  const row = document.createElement('div');
  row.className = 'word-row';
  const caret = document.createElement('div');
  caret.className = 'word-gap';
  let selected = null, boxes = null, gap = null, placedNow = 0;
  const chips = () => [...row.querySelectorAll('.word-chip')];
  const locked = k => k.classList.contains('locked');

  const measure = () => {
    const o = row.getBoundingClientRect();
    boxes = chips().map(c => { const r = c.getBoundingClientRect(); return { c, l: r.left - o.left, r: r.right - o.left, t: r.top - o.top, h: r.height }; });
  };
  /* الفراغ تحت المؤشر: الكلمة التي يُدخَل قبلها (null = بعد الأخيرة)، أو undefined بعيدًا عن الصف */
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
  /* نقل c إلى ما قبل ref: المقفلة ثابتة، والحرّة وحدها تنزاح في الأماكن الباقية */
  const plan = (c, ref) => {
    const all = chips(), free = all.filter(k => !locked(k));
    const at = ref ? all.indexOf(ref) : all.length, rest = free.filter(k => k !== c);
    const from = free.indexOf(c), to = rest.filter(k => all.indexOf(k) < at).length;
    if (from === to) return null;
    rest.splice(to, 0, c);
    return { near: free[to], later: to > from, order: all.map(k => locked(k) ? k : rest.shift()) };
  };
  const clearGap = () => {
    caret.remove();
    if (boxes) boxes.forEach(b => { b.c.style.translate = ''; });
  };
  const showGap = () => {
    clearGap();
    if (!gap) return;
    const i = boxes.findIndex(b => b.c === gap.near), n = boxes[i], o = boxes[gap.later ? i + 1 : i - 1];
    const same = o && Math.abs(o.t - n.t) < n.h / 2 ? o : null;
    const x = gap.later ? (same ? (n.l + same.r) / 2 : n.l - 8) : (same ? (n.r + same.l) / 2 : n.r + 8);
    Object.assign(caret.style, { left: x + 'px', top: n.t - 14 + 'px', height: n.h + 28 + 'px' });
    n.c.style.translate = gap.later ? '12px 0' : '-12px 0';
    if (same && !locked(same.c)) same.c.style.translate = gap.later ? '-12px 0' : '12px 0';
    row.appendChild(caret);
  };
  /* الترتيب الجديد، وتنزلق الكلمات إلى أماكنها */
  const apply = (c, order) => {
    const from = new Map(chips().map(k => [k, k.getBoundingClientRect()]));
    order.forEach(k => row.appendChild(k));
    from.forEach((a, k) => {
      const b = k.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      if (k !== c && (dx || dy)) k.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 200, easing: 'ease-out' });
    });
    if (onMove) onMove();
    check();
  };
  /* الكلمة في مكانها الصحيح تتلوّن وتُقفل */
  const check = silent => {
    /* تتلوّن الكلمة فقط إذا كانت كل الكلمات قبلها في أماكنها الصحيحة */
    let placed = 0, run = true;
    chips().forEach((c, k) => {
      const ok = run = run && c.textContent === words[k];
      if (ok && !c.classList.contains('placed') && !silent) c.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 300 });
      c.classList.toggle('placed', ok);
      c.classList.toggle('locked', ok);
      if (ok) placed++;
    });
    const was = placedNow;
    placedNow = placed;
    if (placed === words.length) row.classList.add('solved');
    if (onCheck) onCheck(placed, words.length, silent, placed - was);
  };
  const drag = c => c.addEventListener('pointerdown', e => {
    if (e.button > 0 || locked(c) || !canMove()) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, r = c.getBoundingClientRect();
    let ghost = null;
    const move = ev => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        ghost = c.cloneNode(true);
        ghost.classList.add('drag-ghost');
        Object.assign(ghost.style, { width: r.width + 'px', height: r.height + 'px' });
        document.body.appendChild(ghost);
        c.classList.add('drag-src');
        measure();
      }
      ghost.style.transform = `translate(${ev.clientX - sx + r.left}px, ${ev.clientY - sy + r.top}px) rotate(-2.5deg) scale(1.06)`;
      const ref = findGap(ev);
      clearGap();
      gap = ref === undefined ? null : plan(c, ref);
      showGap();
    };
    const up = ev => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      if (!ghost) { tap(c, ev); return; }
      ghost.remove();
      c.classList.remove('drag-src');
      const g = gap;
      clearGap();
      gap = boxes = null;
      if (g) apply(c, g.order);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  });
  /* الضغط: كلمة ثم كلمة أخرى؛ يمين الثانية = قبلها، ويسارها = بعدها */
  const tap = (c, ev) => {
    if (!selected) { selected = c; c.classList.add('sel'); return; }
    const s = selected;
    s.classList.remove('sel');
    selected = null;
    if (s === c || !s.isConnected || locked(s)) return;
    const r = c.getBoundingClientRect(), sides = [c, c.nextElementSibling];
    if (ev.clientX <= r.left + r.width / 2) sides.reverse();
    const go = plan(s, sides[0]) || plan(s, sides[1]);
    if (go) apply(s, go.order);
  };
  /* التلميح: أول مكان غير صحيح يأخذ كلمته */
  const hint = () => {
    const all = chips(), k = all.findIndex((c, i) => c.textContent !== words[i]);
    if (k < 0) return false;
    const c = all.find((x, i) => i > k && !locked(x) && x.textContent === words[k]);
    const go = c && plan(c, all[k]);
    if (!go) return false;
    apply(c, go.order);
    return true;
  };

  scramble(words.map((w, i) => i), (a, b) => words[a] === words[b]).forEach(i => {
    const c = document.createElement('div');
    c.className = 'word-chip';
    c.textContent = words[i];
    if (color) c.style.setProperty('--c', color(i));
    drag(c);
    row.appendChild(c);
  });
  return { row, check, hint, placed: () => placedNow, done: () => placedNow === words.length };
}

function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* الثيم — يُطبَّق مبكرًا من سكربت صغير في <head> ثم يُربط الزر هنا */
function bindTheme() {
  $$('.btn-theme').forEach(b => b.addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    store.set('iqra_theme', dark ? 'dark' : 'light');
  }));
}
/* يتبع الوضع الليلي إن تغيّر من صفحة أخرى مفتوحة */
window.addEventListener('storage', e => { if (e.key === 'iqra_theme' && e.newValue) document.documentElement.classList.toggle('dark', e.newValue === 'dark'); });

/* رقم السورة/الجزء من الرابط ‎?n= */
function queryNum(max) {
  const n = Number(new URLSearchParams(location.search).get('n'));
  return Number.isInteger(n) && n >= 1 && n <= max ? n : null;
}

/* تحميل ملف البيانات بوسم <script> ليعمل أيضًا عند فتح الملف مباشرة (file://) */
function loadTestData(kind, n) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `data/${kind}/${n}.js`;
    s.onload = () => window.__TEST_DATA__ ? resolve(window.__TEST_DATA__) : reject(new Error('empty'));
    s.onerror = () => reject(new Error('load'));
    document.head.appendChild(s);
  });
}

function showFatal(msg, backHref) {
  const main = $('#main');
  main.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'fatal';
  box.innerHTML = `<h2>تعذّر فتح الاختبار</h2><p></p><a class="btn btn-primary">العودة إلى قائمة الاختبارات</a>`;
  box.querySelector('p').textContent = msg;
  box.querySelector('a').href = backHref;
  main.appendChild(box);
}

let toastTimer;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* خط الآيات — ثلاثة خيارات تُحفظ في المتصفح */
const QURAN_FONTS = [
  { id: 'amiri', name: 'الأميري', css: "'Amiri Quran', 'Amiri', serif" },
  { id: 'scheherazade', name: 'شهرزاد', css: "'Scheherazade New', 'Amiri Quran', serif" },
  { id: 'naskh', name: 'النسخ', css: "'Noto Naskh Arabic', 'Amiri Quran', serif" },
];
function applyFont(id) {
  const f = QURAN_FONTS.find(x => x.id === id) || QURAN_FONTS[0];
  document.documentElement.style.setProperty('--font-quran', f.css);
  return f.id;
}
let currentFont = applyFont(store.get('iqra_tests_font'));

function bindFont() {
  let menu = null;
  const close = () => { if (menu) { menu.remove(); menu = null; } };
  const open = btn => {
    menu = document.createElement('div');
    menu.className = 'font-menu';
    for (const f of QURAN_FONTS) {
      const b = document.createElement('button');
      b.className = f.id === currentFont ? 'on' : '';
      b.innerHTML = '<span class="sample">بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ</span><span class="name"></span>';
      b.firstChild.style.fontFamily = f.css;
      b.lastChild.textContent = f.name;
      b.addEventListener('click', () => {
        currentFont = applyFont(f.id);
        store.set('iqra_tests_font', f.id);
        close();
      });
      menu.appendChild(b);
    }
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    menu.style.top = (r.bottom + 8) + 'px';
    menu.style.left = Math.max(8, Math.min(r.left, window.innerWidth - menu.offsetWidth - 8)) + 'px';
  };
  $$('.btn-font').forEach(btn => btn.addEventListener('click', e => {
    e.stopPropagation();
    if (menu) close(); else open(btn);
  }));
  document.addEventListener('click', e => { if (menu && !menu.contains(e.target)) close(); });
  window.addEventListener('scroll', close, { passive: true });
}

/* اختبارات السورة صفحةً صفحة — surah.html?n=رقم السورة[&m=verses|words]
   عند الفتح بلا m يختار الطالب: «ترتيب الآيات» أو «ترتيب الكلمات».
   ترتيب الكلمات: بالتقسيمات نفسها، كل بطاقة (آية أو جزء آية) سطرٌ كلماته مخلوطة يرتّبها الطالب
   كلعبة ترتيب الكلمات (wordRow في tests-common.js)، والكلمة الصحيحة تُقفل في مكانها.
   البيانات من data/surah/N.js: { num, name, ayahs, pages:[{ page, from, to, cards:[{ a, t }] }] }
   كل بطاقة آية، والآيات الطويلة مقسّمة عند علامات الوقف.
   طريقة اللعب مثل «ترتيب الجمل»: الآيات مبعثرة على اليمين وخانات مرقّمة على اليسار،
   يضع الطالب كل آية في خانتها (سحبًا أو ضغطًا) ثم «تأكيد»: أخضر للصحيحة وأحمر للخاطئة والصحيح تحتها. */
'use strict';

const HINT_LIMIT = 2;
let SURAH = null, PAGES = [];
let state = null, timerId = null;
let MODE = null;   // 'verses' | 'words'
const isWords = () => MODE === 'words';

const pad3 = n => String(n).padStart(3, '0');
const bestKey = page => `iqra_test_s${isWords() ? 'w' : ''}${SURAH.num}_p${page}`;
const rangeText = pg => pg.from === pg.to ? 'الآية ' + toAr(pg.from) : 'الآيات ' + toAr(pg.from) + ' – ' + toAr(pg.to);
const STAR_SVG = '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.9L22 10l-5.5 4.8L18 22l-6-3.5L6 22l1.5-7.2L2 10l7.1-1.1z"/></svg>';
const SOUND_SVG = `<svg class="ic-sound" viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>
  <svg class="ic-muted" viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4V5z"/><path d="M17 9l4 6M21 9l-4 6"/></svg>`;

/* البطاقتان المتطابقتان نصًّا (آية مكررة) تصحّ كل منهما في موضع الأخرى */
const fits = (idx, pos) => state.cards[idx].t === state.cards[pos].t;

function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function show(screenId) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === screenId));
  window.scrollTo({ top: 0 });
}
const mk = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

/* ============================================================
   الصوت — تلاوة العفاسي (الآية كاملة)
   ============================================================ */
let audioEl = null, currentPlayingCard = null;
let soundMuted = store.get('iqra_tests_muted') === '1';

function stopCurrentAudio() {
  if (audioEl) { audioEl.pause(); audioEl = null; }
  if (currentPlayingCard) currentPlayingCard.classList.remove('playing');
  currentPlayingCard = null;
}
function playVerse(ayah, cardEl) {
  stopCurrentAudio();
  if (soundMuted) { toast('الصوت مكتوم'); return; }
  const a = new Audio(`https://everyayah.com/data/Alafasy_128kbps/${pad3(SURAH.num)}${pad3(ayah)}.mp3`);
  audioEl = a;
  a.play().then(() => {
    if (audioEl !== a) return;
    cardEl.classList.add('playing');
    currentPlayingCard = cardEl;
  }).catch(() => { if (audioEl === a) toast('تعذّر تشغيل الصوت — تحقق من الاتصال'); });
  a.addEventListener('ended', () => { if (audioEl === a) stopCurrentAudio(); });
}

/* ============================================================
   قائمة الصفحات (التقسيمات كما هي)
   ============================================================ */
function pickMode(m) {
  MODE = m;
  const u = new URL(location.href);
  u.searchParams.set('m', m);
  history.replaceState(null, '', u);
  document.title = `${isWords() ? 'ترتيب كلمات' : 'ترتيب'} سورة ${SURAH.name} · IQRA Network`;
  $('#modeTitle').textContent = isWords() ? 'اختبار ترتيب الكلمات' : 'اختبار ترتيب الآيات';
  muteBtnFor();
  renderHome();
  show('home');
}
function backToPick() {
  MODE = null;
  const u = new URL(location.href);
  u.searchParams.delete('m');
  history.replaceState(null, '', u);
  show('pick');
}

function renderHome() {
  $('#homeName').textContent = 'سورة ' + SURAH.name;
  let done = 0;
  const wrap = $('#levels');
  wrap.innerHTML = '';
  for (const pg of PAGES) {
    const best = store.json(bestKey(pg.page));
    if (best) done++;
    const stars = best ? (best.stars || 1) : 0;
    const btn = document.createElement('button');
    btn.className = 'page-tile' + (best ? ' done' : '');
    btn.innerHTML = `
      <span class="star-num">${toAr(pg.page)}</span>
      <span class="info">
        <strong>صفحة ${toAr(pg.page)}</strong>
        <small>${rangeText(pg)}</small>
        <span class="mini-stars">${[1, 2, 3].map(i => `<span class="${i <= stars ? 'on' : ''}">★</span>`).join('')}</span>
      </span>`;
    btn.addEventListener('click', () => startPage(pg.page));
    wrap.appendChild(btn);
  }
  $('#homeChips').innerHTML = `
    <span class="chip">${toAr(SURAH.ayahs)} ${SURAH.ayahs <= 10 ? "آيات" : "آية"}</span>
    <span class="chip">${PAGES.length === 1 ? 'صفحة واحدة' : PAGES.length === 2 ? 'صفحتان' : toAr(PAGES.length) + (PAGES.length <= 10 ? ' صفحات' : ' صفحة')}</span>
    <span class="chip">أُنجز ${toAr(done)} من ${toAr(PAGES.length)}</span>`;
  $('#homeBar').style.width = Math.round(done / PAGES.length * 100) + '%';
}

/* ============================================================
   الصفحة: آيات على اليمين وخانات مرقّمة على اليسار
   ============================================================ */
function startPage(pageNum) {
  stopCurrentAudio();
  const pg = PAGES.find(p => p.page === pageNum);
  state = { pg, cards: pg.cards, moves: 0, hints: 0, startTime: Date.now(), graded: false, right: 0, sel: null };
  $('#hudTitle').innerHTML = `${SURAH.name} · صفحة ${toAr(pg.page)}<small>${rangeText(pg)} · ${toAr(pg.cards.length)} ${pg.cards.length <= 10 ? 'بطاقات' : 'بطاقة'}</small>`;
  if (isWords()) buildWords(); else buildBoard();
  startTimer();
  updateHud();
  updateHintButton();
  updatePeekButton();
  show('game');
}

function buildBoard() {
  const board = $('#lboard');
  board.innerHTML = '';
  const wrap = mk('div', 'lines-wrap');
  const pool = mk('div', 'line-pool');
  const slots = mk('div', 'line-slots');
  wrap.append(pool, slots);
  board.appendChild(wrap);
  state.wrap = wrap; state.pool = pool;

  state.slotEls = state.cards.map((_, k) => {
    const s = mk('div', 'line-slot', `<span class="ls-num">${toAr(k + 1)}</span><div class="ls-drop"></div>`);
    s.dataset.k = k;
    slots.appendChild(s);
    s.addEventListener('click', e => {
      /* ضغطة على خانة فارغة تحددها، فتذهب إليها الآية التالية المضغوطة */
      if (state.graded || dropOf(s).firstChild || e.target.closest('.line-card')) return;
      if (state.sel) state.sel.classList.remove('sel');
      state.sel = state.sel === s ? null : s;
      if (state.sel) s.classList.add('sel');
    });
    return s;
  });
  scramble(state.cards.map((_, i) => i)).forEach(i => pool.appendChild(makeCard(i)));

  const bar = mk('div', 'round-actions');
  const confirm = mk('button', 'btn btn-primary', 'تأكيد');
  confirm.addEventListener('click', grade);
  bar.appendChild(confirm);
  board.appendChild(bar);
  state.confirm = confirm; state.bar = bar;
  refresh();
}
const dropOf = s => s.querySelector('.ls-drop');

/* ============================================================
   ترتيب الكلمات: كل بطاقة سطر برقم آيتها، وكلماتها مخلوطة
   ============================================================ */
function buildWords() {
  const board = $('#lboard');
  board.innerHTML = '';
  const wrap = mk('div', 'vw-wrap');
  board.appendChild(wrap);
  state.wrap = wrap;
  state.total = 0;
  state.rows = state.cards.map((card, i) => {
    const words = card.t.trim().split(/\s+/);
    state.total += words.length;
    const line = mk('div', 'vw-line', `<span class="ls-num">${toAr(card.a)}</span>`);
    const wr = wordRow(words, {
      canMove: () => !state.graded,
      onMove: () => { state.moves++; updateHud(); },
      onCheck: (placed, total, silent) => {
        line.classList.toggle('solved', placed === total);
        if (!silent) wordsProgress();
      },
    });
    /* بلا زر تلاوة هنا، حتى لا يُسمع ترتيب الكلمات */
    line.append(wr.row);
    wrap.appendChild(line);
    return { line, wr };
  });
  state.rows.forEach(r => r.wr.check(true));
  wordsProgress(true);
}
function wordsProgress(first) {
  const placed = state.rows.reduce((n, r) => n + r.wr.placed(), 0);
  $('#gameBar').style.width = Math.round(placed / state.total * 100) + '%';
  if (first) state.free = state.total - placed;
  if (first || state.graded || !state.rows.every(r => r.wr.done())) return;
  state.graded = true;
  stopTimer(); stopCurrentAudio();
  setTimeout(showWin, 1100);
}

function makeCard(i) {
  const c = mk('div', 'line-card verse-line', `<span class="vl-text"></span><button class="chip-sound" type="button" title="اسمع الآية" aria-label="اسمع الآية">${SOUND_SVG}</button>`);
  c.querySelector('.vl-text').textContent = state.cards[i].t;
  c.dataset.i = i;
  c.querySelector('.chip-sound').addEventListener('click', e => { e.stopPropagation(); playVerse(state.cards[i].a, c); });
  dragCard(c, {
    onDrop(t) {
      if (!t) return;
      if (t.classList.contains('line-pool')) toPool(c); else toSlot(c, t);
    },
    onTap() {
      if (c.closest('.line-slot')) { toPool(c); return; }
      const s = state.sel || state.slotEls.find(s => !dropOf(s).firstChild);
      if (s) toSlot(c, s);
      if (state.sel) { state.sel.classList.remove('sel'); state.sel = null; }
    },
  });
  return c;
}

function refresh() {
  const filled = state.slotEls.filter(s => dropOf(s).firstChild).length;
  state.confirm.disabled = filled < state.slotEls.length;
  state.slotEls.forEach(s => s.classList.toggle('filled', !!dropOf(s).firstChild));
  $('#gameBar').style.width = Math.round(filled / state.slotEls.length * 100) + '%';
}
function toPool(c) { state.pool.appendChild(c); state.moves++; refresh(); updateHud(); }
function toSlot(c, s) {
  if (s.classList.contains('hinted')) return;
  const old = dropOf(s).firstChild, from = c.closest('.line-slot');
  if (from && from.classList.contains('hinted')) return;
  if (old && old !== c) { if (from) dropOf(from).appendChild(old); else state.pool.appendChild(old); }
  dropOf(s).appendChild(c);
  state.moves++;
  refresh(); updateHud();
}

/* السحب بالإصبع أو الفأرة: ضغطة بلا سحب = نقل بالضغط؛ سحب = نسخة طافية ثم إفلات على خانة أو على صندوق الآيات */
function dragCard(el, { onDrop, onTap }) {
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || el.classList.contains('locked') || state.graded || e.target.closest('.chip-sound')) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, r = el.getBoundingClientRect();
    let ghost = null, over = null;
    const move = ev => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        ghost = el.cloneNode(true);
        ghost.classList.add('drag-ghost');
        Object.assign(ghost.style, { width: r.width + 'px', height: r.height + 'px' });
        document.body.appendChild(ghost);
        el.classList.add('drag-src');
      }
      ghost.style.transform = `translate(${ev.clientX - sx + r.left}px, ${ev.clientY - sy + r.top}px) rotate(-2.5deg) scale(1.06)`;
      if (ev.clientY < 90) window.scrollBy(0, -14);
      else if (ev.clientY > window.innerHeight - 60) window.scrollBy(0, 14);
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      const t = under ? under.closest('.line-slot, .line-pool') : null;
      if (t !== over) { if (over) over.classList.remove('drop-over'); over = t; if (over) over.classList.add('drop-over'); }
    };
    const up = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      if (over) over.classList.remove('drop-over');
      if (!ghost) { if (onTap) onTap(); return; }
      ghost.remove();
      el.classList.remove('drag-src');
      if (onDrop) onDrop(over);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  });
}

/* التصحيح خانةً بعد خانة: أخضر للصحيحة وأحمر للخاطئة مع الصحيح تحتها */
async function grade() {
  if (!state || state.graded) return;
  state.graded = true;
  updatePeekButton();
  stopTimer(); stopCurrentAudio();
  state.wrap.classList.add('grading', 'graded');
  state.confirm.remove();
  $$('.line-card', state.wrap).forEach(c => c.classList.add('locked'));
  let right = 0;
  for (let k = 0; k < state.slotEls.length; k++) {
    const s = state.slotEls[k], ok = fits(+dropOf(s).firstChild.dataset.i, k);
    s.classList.add(ok ? 'right' : 'wrong', 'revealed');
    if (ok) right++;
    else { const fix = mk('div', 'ls-fix'); fix.textContent = state.cards[k].t; s.appendChild(fix); }
    if (k < 40) await new Promise(r => setTimeout(r, 260));
  }
  state.right = right;
  $('#gameBar').style.width = Math.round(right / state.slotEls.length * 100) + '%';
  const next = mk('button', 'btn btn-primary', 'النتيجة');
  next.addEventListener('click', showWin);
  state.bar.appendChild(next);
  next.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/* ============================================================
   عرض آيات الصفحة مرة واحدة: نافذة لا تُغلق إلا بزرها، ثم يختفي الزر
   لهذه الصفحة 24 ساعة (في ترتيب الآيات والكلمات معًا) — يُسجَّل لحظة الفتح.
   القفل في رابط الطالب فقط؛ نسخة المعلم تعرض الآيات متى شاء
   ============================================================ */
const PEEK_MS = 24 * 60 * 60 * 1000;
const peekKey = pg => `iqra_peek_s${SURAH.num}_p${pg.page}`;
const peekUsed = pg => IS_STUDENT_COPY && Date.now() - (+store.get(peekKey(pg)) || 0) < PEEK_MS;
function updatePeekButton() { $('#btnPeek').hidden = !state || state.graded || peekUsed(state.pg); }
function openPeek() {
  if (!state || peekUsed(state.pg)) { updatePeekButton(); return; }
  if (IS_STUDENT_COPY) store.set(peekKey(state.pg), String(Date.now()));
  updatePeekButton();
  /* الآيات كاملة بترتيبها: تُجمع أجزاء الآية الواحدة، وبعد كل آية رقمها */
  const ayahs = [];
  state.pg.cards.forEach(c => { const last = ayahs[ayahs.length - 1]; if (last && last.a === c.a) last.t += ' ' + c.t; else ayahs.push({ a: c.a, t: c.t }); });
  const ov = mk('div', 'peek-overlay', `<div class="peek-card" role="dialog" aria-modal="true">
      <div class="peek-head"><strong>سورة ${SURAH.name}</strong><small>${rangeText(state.pg)}</small></div>
      <div class="peek-text quran"></div>
      <button class="btn btn-primary peek-close" type="button">إغلاق</button>
    </div>`);
  const text = ov.querySelector('.peek-text');
  ayahs.forEach(x => { const s = mk('span', 'peek-ayah'); s.textContent = x.t + ' '; s.appendChild(mk('span', 'peek-num', '﴿' + toAr(x.a) + '﴾')); text.append(s, ' '); });
  const block = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } };
  const close = () => { ov.remove(); document.removeEventListener('keydown', block, true); document.body.classList.remove('peek-open'); };
  ov.querySelector('.peek-close').addEventListener('click', close);
  document.addEventListener('keydown', block, true);
  document.body.classList.add('peek-open');
  document.body.appendChild(ov);
}

/* ============================================================
   HUD والمؤقت والتلميح
   ============================================================ */
function updateHud() {
  if (!state) return;
  $('#statTime').textContent = formatTime(Date.now() - state.startTime);
  $('#statMoves').textContent = toAr(state.moves);
}
function startTimer() {
  stopTimer();
  timerId = setInterval(() => { if (state && !state.graded) updateHud(); }, 500);
}
function stopTimer() {
  if (timerId) clearInterval(timerId);
  timerId = null;
}
function updateHintButton() {
  const btn = $('#btnHint');
  const remaining = HINT_LIMIT - state.hints;
  btn.disabled = remaining <= 0;
  btn.title = remaining <= 0 ? 'استنفدت التلميحات' : `متبقٍ ${toAr(remaining)} من التلميحات`;
}
/* التلميح: أول خانة فارغة أو خاطئة تأخذ آيتها الصحيحة وتُقفل */
function useHint() {
  if (!state || state.graded) return;
  if (state.hints >= HINT_LIMIT) { toast('استنفدت التلميحات المتاحة في هذه الصفحة'); return; }
  if (isWords()) {
    const r = state.rows.find(r => !r.wr.done());
    if (!r) return;
    state.moves--;
    if (!r.wr.hint()) { state.moves++; return; }
    r.line.classList.remove('hint-flash'); void r.line.offsetWidth; r.line.classList.add('hint-flash');
    r.line.scrollIntoView({ behavior: 'smooth', block: 'center' });
    state.hints++;
    updateHintButton();
    return;
  }
  const k = state.slotEls.findIndex((s, k) => { const c = dropOf(s).firstChild; return !c || !fits(+c.dataset.i, k); });
  if (k < 0) return;
  const s = state.slotEls[k];
  const cards = $$('.line-card', state.wrap);
  const c = cards.find(c => fits(+c.dataset.i, k) && !(c.closest('.line-slot') && fits(+c.dataset.i, +c.closest('.line-slot').dataset.k)));
  if (!c) return;
  const old = dropOf(s).firstChild;
  if (old && old !== c) state.pool.appendChild(old);
  dropOf(s).appendChild(c);
  c.classList.add('locked');
  s.classList.add('hinted');
  s.classList.remove('hint-flash'); void s.offsetWidth; s.classList.add('hint-flash');
  s.scrollIntoView({ behavior: 'smooth', block: 'center' });
  state.hints++;
  updateHintButton();
  refresh();
}

/* ============================================================
   النتيجة
   ============================================================ */
function nextPage() {
  return PAGES[PAGES.indexOf(state.pg) + 1] || null;
}
function showWin() {
  const elapsed = Date.now() - state.startTime;
  const n = state.cards.length, right = state.right, ratio = right / n;
  let stars = 1, score;
  if (isWords()) {
    /* كل الكلمات تُرتَّب حتى النهاية: النجوم بالتلميحات، والنقاط تنقص بالتلميح وبالحركات الزائدة */
    stars = 3 - Math.min(2, state.hints);
    score = Math.max(100, 1000 - state.hints * 150 - Math.max(0, state.moves - state.free) * 5);
  } else {
    if (right === n && state.hints === 0) stars = 3;
    else if (ratio >= .7) stars = 2;
    score = Math.max(0, Math.round(ratio * 1000) - state.hints * 100);
  }

  const best = store.json(bestKey(state.pg.page));
  if (!best || score > best.score) store.set(bestKey(state.pg.page), JSON.stringify({ score, stars, time: elapsed }));

  $('#winStars').innerHTML = [1, 2, 3].map(i => `<div class="star ${i <= stars ? 'on' : ''}">${STAR_SVG}</div>`).join('');
  $('#winEmoji').textContent = stars === 3 ? '🌟' : stars === 2 ? '🎉' : '👍';
  $('#winTitle').textContent = stars === 3 ? 'ما شاء الله!' : stars === 2 ? 'أحسنت!' : 'أكملت!';
  $('#winMsg').textContent = isWords() ? `سورة ${SURAH.name} · ${rangeText(state.pg)}` : `${toAr(right)} من ${toAr(n)} في مكانها الصحيح`;
  $('#winTime').textContent = formatTime(elapsed);
  $('#winScore').textContent = toAr(score);
  $('#btnNextLevel').style.display = nextPage() ? '' : 'none';
  show('win');
}

/* ============================================================
   الربط والبدء
   ============================================================ */
/* زر كتم القارئ لا معنى له في ترتيب الكلمات */
const muteBtnFor = () => { $('#btnMute').style.display = isWords() ? 'none' : ''; };
function bindUi() {
  bindTheme();
  bindFont();
  document.body.classList.add('quran-font');
  $('#btnBack').addEventListener('click', () => { stopTimer(); stopCurrentAudio(); renderHome(); show('home'); });
  $('#btnRestart').addEventListener('click', () => startPage(state.pg.page));
  $('#btnHint').addEventListener('click', useHint);
  $('#btnPeek').addEventListener('click', openPeek);
  $('#btnMute').addEventListener('click', () => {
    soundMuted = !soundMuted;
    store.set('iqra_tests_muted', soundMuted ? '1' : '0');
    if (soundMuted) stopCurrentAudio();
    document.body.classList.toggle('muted-all', soundMuted);
    toast(soundMuted ? 'تم كتم صوت القارئ' : 'تم تشغيل صوت القارئ');
  });
  $('#btnNextLevel').addEventListener('click', () => { const p = nextPage(); if (p) startPage(p.page); });
  $('#btnReplay').addEventListener('click', () => startPage(state.pg.page));
  $('#btnHome').addEventListener('click', () => { renderHome(); show('home'); });
  $('#btnPick').addEventListener('click', backToPick);
  $$('#pick [data-mode]').forEach(b => b.addEventListener('click', () => pickMode(b.dataset.mode)));
  document.body.classList.toggle('muted-all', soundMuted);
}

(function init() {
  const n = queryNum(114);
  if (!n) { bindTheme(); showFatal('لم يُحدَّد رقم السورة في الرابط.', 'index.html#surahs'); return; }
  loadTestData('surah', n).then(data => {
    SURAH = data;
    PAGES = data.pages;
    document.title = `ترتيب سورة ${SURAH.name} · IQRA Network`;
    $('#pickName').textContent = 'سورة ' + SURAH.name;
    bindUi();
    const m = new URLSearchParams(location.search).get('m');
    if (m === 'verses' || m === 'words') pickMode(m);
  }).catch(() => { bindTheme(); showFatal('ملف بيانات السورة غير موجود.', 'index.html#surahs'); });
})();

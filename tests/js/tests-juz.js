/* عجلة اختبار الأجزاء — juz.html?n=رقم الجزء
   البيانات من data/juz/N.js:
   { num, title, sub, mode:'surah'|'page', items:[{ label, title, qs:[{ prompt?, correct, wrong, csrc, wsrc }] }] }
   mode=surah: «أي الآيتين من هذه السورة؟»   mode=page: «ما الآية التي تليها؟»
   الخيار الخاطئ دائمًا آية متشابهة من موضع آخر في القرآن.
   إذا كان للقطاع أكثر من سؤال (تبارك: ٢، قد سمع: ٣) تُعرض كلها متتابعةً ثم يخرج القطاع من العجلة. */
'use strict';

let JUZ = null, TOTAL = 0;
let state;

/* ============================================================
   بناء العجلة — نص شعاعي
   ============================================================ */
const SECTOR = [
  { fill: '#AB3920', text: '#FFFFFF' },
  { fill: '#FBF0EC', text: '#7E2A17' },
  { fill: '#56452E', text: '#FFFFFF' },   // للقطاع الأخير عند العدد الفردي
];

function buildWheel(list) {
  const n = list.length;
  if (n === 0) return '';
  const rInner = 58, rOuter = 186, rRim = 197;
  const rText = (rInner + rOuter) / 2 + 4;
  let parts = `<circle r="${rRim}" fill="#7E2A17"/><circle r="${rRim - 3}" fill="none" stroke="#C9A96A" stroke-width="2"/>`;

  if (n === 1) {
    parts += `<circle r="${rOuter}" fill="${SECTOR[0].fill}"/>`
           + `<text y="-${rText}" text-anchor="middle" dominant-baseline="middle" font-size="26" font-weight="700" fill="#fff">${list[0].label}</text>`;
  } else {
    const step = 360 / n;
    const digits = JUZ.mode === 'page';
    const fontSize = digits ? 19 : n >= 30 ? 12.5 : n >= 22 ? 14 : n >= 16 ? 16 : n >= 10 ? 18 : n >= 6 ? 21 : 24;
    const pt = (r, deg) => {
      const a = (deg - 90) * Math.PI / 180;
      return (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2);
    };
    for (let i = 0; i < n; i++) {
      const a1 = i * step - step / 2, a2 = i * step + step / 2;
      const large = step > 180 ? 1 : 0;
      /* عند العدد الفردي يأخذ القطاع الأخير لونًا ثالثًا حتى لا يتجاور قطاعان بلون واحد */
      const c = (n % 2 === 1 && i === n - 1) ? SECTOR[2] : SECTOR[i % 2];
      parts += `<path d="M${pt(rInner, a1)} L${pt(rOuter, a1)} A${rOuter} ${rOuter} 0 ${large} 1 ${pt(rOuter, a2)} L${pt(rInner, a2)} A${rInner} ${rInner} 0 ${large} 0 ${pt(rInner, a1)}Z" fill="${c.fill}" stroke="#C9A96A" stroke-width=".7"/>`;

      const deg = i * step;
      /* أرقام الصفحات تُكتب قائمة قرب الإطار، وأسماء السور شعاعية مقروءة في نصفي العجلة */
      const rot = digits ? (deg > 90 && deg < 270 ? deg + 180 : deg)
        : deg > 0 && deg < 180 ? deg - 90 : deg + 90;
      parts += `<text transform="translate(${pt(digits ? rOuter - 34 : rText, deg)}) rotate(${rot})" text-anchor="middle" dominant-baseline="middle" font-size="${fontSize}" font-weight="700" fill="${c.text}">${list[i].label}</text>`;
    }
  }
  /* مسامير ذهبية على الإطار */
  for (let k = 0; k < 24; k++) {
    const a = k * 15 * Math.PI / 180;
    parts += `<circle cx="${(191.5 * Math.cos(a)).toFixed(2)}" cy="${(191.5 * Math.sin(a)).toFixed(2)}" r="2.4" fill="#E9DBBB"/>`;
  }
  return `<svg class="wheel-svg" viewBox="-200 -200 400 400" xmlns="http://www.w3.org/2000/svg">${parts}</svg>`;
}

/* ============================================================
   الحالة
   ============================================================ */
function resetState() {
  state = {
    remaining: JUZ.items.slice(),
    history: [], score: 0, asked: 0,
    current: null, queue: [], q: null, answered: false,
    dirty: true,          // العجلة تحتاج إعادة رسم (خرج منها قطاع)
  };
}
function updateStats() {
  $('#scoreVal').textContent = toAr(state.score);
  $('#remainVal').textContent = toAr(TOTAL - state.asked);
}
function renderWheel() {
  $('#wheel').innerHTML = buildWheel(state.remaining);
  state.dirty = false;
}

/* ============================================================
   حركة العجلة — تدور آليًا أو تُسحب باليد، والنقر عليها أثناء الدوران يهدّئ سرعتها
   ============================================================ */
const wheel = {
  angle: 0,             // بالدرجات
  vel: 0,               // درجة/ثانية
  mode: 'idle',         // idle | spin | drag | locked (سؤال معروض)
  raf: 0, last: 0,
};
const FRICTION = 0.9, DRAG_DECEL = 14, STOP_VEL = 7, BRAKE = 0.5, MAX_VEL = 1700;

function setAngle(a) {
  wheel.angle = a;
  $('#wheel').style.transform = `rotate(${a}deg)`;
}
function canStart() {
  return wheel.mode === 'idle' && state.remaining.length > 0;
}
function prepare() {
  if (state.dirty) renderWheel();
  $('#questionPanel').classList.add('hidden');
  $('#spinBtn').disabled = true;
}
function startSpin(vel) {
  prepare();
  wheel.vel = Math.max(-MAX_VEL, Math.min(MAX_VEL, vel));
  wheel.mode = 'spin';
  wheel.last = performance.now();
  cancelAnimationFrame(wheel.raf);
  wheel.raf = requestAnimationFrame(tick);
}
function autoSpin() {
  if (!canStart()) return;
  $('#wheelSection').scrollIntoView({ behavior: 'smooth', block: 'center' });
  startSpin(900 + Math.random() * 600);
}
function tick(now) {
  if (wheel.mode !== 'spin') return;
  const dt = Math.min(0.05, (now - wheel.last) / 1000);
  wheel.last = now;
  setAngle(wheel.angle + wheel.vel * dt);
  const sign = Math.sign(wheel.vel);
  let v = Math.abs(wheel.vel) * Math.exp(-FRICTION * dt) - DRAG_DECEL * dt;
  if (v <= STOP_VEL) { wheel.vel = 0; land(); return; }
  wheel.vel = v * sign;
  wheel.raf = requestAnimationFrame(tick);
}
function land() {
  const n = state.remaining.length;
  const step = 360 / n;
  const R = ((wheel.angle % 360) + 360) % 360;
  const idx = Math.round(((-R / step) % n + n) % n) % n;
  wheel.mode = 'locked';
  state.current = state.remaining[idx];
  state.queue = shuffle(state.current.qs);
  nextQuestion();
}

function bindWheel() {
  const el = $('#wheel');
  let drag = null;
  const pointerAngle = e => {
    const r = el.getBoundingClientRect();
    return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
  };
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (wheel.mode === 'spin') {                    // نقرة أثناء الدوران: تهدئة
      wheel.vel *= BRAKE;
      el.classList.remove('brake'); void el.offsetWidth; el.classList.add('brake');
      return;
    }
    if (!canStart()) return;
    prepare();
    wheel.mode = 'drag';
    drag = { last: pointerAngle(e), moved: 0, samples: [{ t: performance.now(), a: wheel.angle }] };
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const a = pointerAngle(e);
    let d = a - drag.last;
    if (d > 180) d -= 360; else if (d < -180) d += 360;
    drag.last = a;
    drag.moved += Math.abs(d);
    setAngle(wheel.angle + d);
    drag.samples.push({ t: performance.now(), a: wheel.angle });
    if (drag.samples.length > 6) drag.samples.shift();
  });
  const release = () => {
    if (!drag) return;
    const d = drag; drag = null;
    wheel.mode = 'idle';
    if (d.moved < 4) { autoSpin(); return; }        // نقرة بلا سحب: دوران آلي
    const first = d.samples[0], last = d.samples[d.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    const stale = performance.now() - last.t > 120;  // توقفت اليد قبل الإفلات
    const vel = dt > 0 && !stale ? (last.a - first.a) / dt : 0;
    if (Math.abs(vel) < 40) land();                 // وُضعت باليد على قطاع بعينه
    else startSpin(vel);
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
}

/* ============================================================
   السؤال
   ============================================================ */
function nextQuestion() {
  state.q = state.queue.shift();
  state.answered = false;
  const item = state.current, q = state.q;
  const pageMode = JUZ.mode === 'page';
  const many = item.qs.length > 1;
  const nth = item.qs.length - state.queue.length;

  /* وضع السور: «أيّ الآيتين من سورة كذا» — وضع الصفحات: الصفحة وسورتها ثم الآية ثم السؤال */
  $('#qKicker').textContent = pageMode ? 'موضع السؤال' : 'أيّ الآيتين من';
  $('#qTitle').textContent = item.title;
  $('#qTitle').classList.toggle('small', pageMode);
  $('#qNote').textContent = pageMode ? 'قال الله تعالى:' : '';
  $('#qCount').classList.toggle('hidden', !many);
  $('#qCount').textContent = many ? `السؤال ${toAr(nth)} من ${toAr(item.qs.length)}` : '';
  $('#qPrompt').classList.toggle('hidden', !pageMode);
  $('#qAsk').classList.toggle('hidden', !pageMode);
  $('#qPrompt').textContent = pageMode ? q.prompt : '';

  const opts = shuffle([{ text: q.correct, ok: true }, { text: q.wrong, ok: false }]);
  [$('#opt1'), $('#opt2')].forEach((el, i) => {
    el.textContent = opts[i].text;
    el.dataset.correct = opts[i].ok ? '1' : '0';
    el.disabled = false;
    el.classList.remove('correct', 'wrong', 'dim');
    el.onclick = () => handleAnswer(el);
  });

  $('#feedback').textContent = '';
  $('#feedback').className = 'feedback';
  $('#nextBtn').classList.add('hidden');
  const panel = $('#questionPanel');
  panel.classList.remove('hidden');
  panel.style.animation = 'none'; void panel.offsetWidth; panel.style.animation = '';
  setTimeout(() => panel.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100);
}

function addTag(el, text) {
  const tag = document.createElement('span');
  tag.className = 'tag';
  tag.textContent = text;
  el.appendChild(tag);
}

function handleAnswer(clicked) {
  if (state.answered) return;
  state.answered = true;
  const q = state.q;
  const isCorrect = clicked.dataset.correct === '1';
  state.history.push({ item: state.current, q, isCorrect });
  state.asked++;
  if (isCorrect) state.score++;

  /* بعد الإجابة يظهر موضع كل آية من الآيتين */
  [$('#opt1'), $('#opt2')].forEach(el => {
    el.disabled = true;
    if (el.dataset.correct === '1') {
      el.classList.add('correct');
      addTag(el, '✓ ' + q.csrc);
    } else {
      el.classList.add(el === clicked ? 'wrong' : 'dim');
      addTag(el, '✗ ' + q.wsrc);
    }
  });

  $('#feedback').textContent = isCorrect ? 'أحسنت! إجابة صحيحة' : 'خطأ — الآية الصحيحة مُعلّمة بالأخضر';
  $('#feedback').className = 'feedback ' + (isCorrect ? 'ok' : 'bad');

  if (state.queue.length > 0) {
    $('#nextBtn').textContent = 'السؤال التالي من ' + state.current.title;
  } else {
    /* انتهت أسئلة القطاع: يخرج من العجلة عند الدورة القادمة */
    state.remaining = state.remaining.filter(it => it !== state.current);
    state.dirty = true;
    wheel.mode = 'idle';
    $('#spinBtn').disabled = state.remaining.length === 0;
    $('#nextBtn').textContent = state.remaining.length === 0 ? 'عرض النتائج' : 'أدر العجلة مرة أخرى';
  }
  $('#nextBtn').classList.remove('hidden');
  updateStats();
}

function onNext() {
  if (state.queue.length > 0 && wheel.mode === 'locked') nextQuestion();
  else if (state.remaining.length === 0) showSummary();
  else autoSpin();
}

/* ============================================================
   النتائج
   ============================================================ */
function showSummary() {
  $('#wheelSection').classList.add('hidden');
  $('#questionPanel').classList.add('hidden');
  $('#summaryPanel').classList.remove('hidden');

  const total = state.history.length;
  const correct = state.history.filter(h => h.isCorrect).length;
  $('#sumCorrect').textContent = toAr(correct);
  $('#sumTotal').textContent = toAr(total);
  const ratio = correct / total;
  $('#sumEmoji').textContent = ratio === 1 ? '🌟' : ratio >= 0.8 ? '🏆' : ratio >= 0.5 ? '🎉' : '💪';

  const best = store.json(`iqra_test_j${JUZ.num}`);
  if (!best || correct > best.score) store.set(`iqra_test_j${JUZ.num}`, JSON.stringify({ score: correct, total }));

  const list = $('#summaryList');
  list.innerHTML = '';
  for (const h of state.history) {
    const row = (label, text, cls) => {
      const r = document.createElement('div');
      r.className = 'sum-row';
      r.innerHTML = `<span class="sum-label">${label}</span><span class="sum-verse ${cls}"></span>`;
      r.lastChild.textContent = text;
      return r;
    };
    const item = document.createElement('div');
    item.className = 'sum-item ' + (h.isCorrect ? 'correct' : 'wrong');
    item.innerHTML = `<div class="sum-head-row"><span class="sum-name"></span><span class="sum-badge">${h.isCorrect ? '✓' : '✗'}</span></div>`;
    item.querySelector('.sum-name').textContent = h.item.title;
    if (h.q.prompt) item.appendChild(row('بعد:', h.q.prompt, ''));
    if (!h.isCorrect) item.appendChild(row('اخترت:', h.q.wrong, 'wrong-verse'));
    item.appendChild(row('الصحيح:', h.q.correct, 'correct-verse'));
    list.appendChild(item);
  }
  setTimeout(() => $('#summaryPanel').scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
}

function restartGame() {
  resetState();
  wheel.mode = 'idle';
  updateStats();
  $('#summaryPanel').classList.add('hidden');
  $('#questionPanel').classList.add('hidden');
  $('#wheelSection').classList.remove('hidden');
  $('#spinBtn').disabled = false;
  renderWheel();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ============================================================
   البدء
   ============================================================ */
(function init() {
  bindTheme();
  bindFont();
  const n = queryNum(30);
  if (!n) { showFatal('لم يُحدَّد رقم الجزء في الرابط.', 'index.html#juz'); return; }
  loadTestData('juz', n).then(data => {
    JUZ = data;
    TOTAL = JUZ.items.reduce((s, it) => s + it.qs.length, 0);
    document.title = `عجلة ${JUZ.title} · IQRA Network`;
    $('#juzTitle').textContent = JUZ.title;
    $('#juzSub').textContent = `${JUZ.sub} · ${toAr(TOTAL)} سؤالًا`;

    $('#spinBtn').addEventListener('click', autoSpin);
    $('#nextBtn').addEventListener('click', onNext);
    $('#restartBtn').addEventListener('click', restartGame);
    bindWheel();

    resetState();
    renderWheel();
    updateStats();
  }).catch(() => showFatal('ملف بيانات الجزء غير موجود.', 'index.html#juz'));
})();

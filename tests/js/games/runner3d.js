/* الجري الخاطف (ثلاثي الأبعاد) — رجل عصا أسود يجري بسرعة جنونية في طبيعة تتجدد بلا نهاية.
   الحركة بيد اللاعب: أعلى = يجري ويتسارع، أسفل = يكبح (لا رجوع للخلف)، يمين ويسار بحرية.
   مسافة = قفزة عالية، ومسافة مرة ثانية في الهواء = قفزة مزدوجة بشقلبة، والضغط عليها أثناء النزول = طيران انسيابي.
   F (أو زر الإطلاق) = طلقة طاقة على الروبوتات. الطبيعة تتبدل: مروج خضراء، ساكورا، خريف، وادي الأزهار، شتاء.
   الإجابات حلقات ذهبية: يدخل حلقة الصحيحة جريًا أو قفزًا. الصحيحة دفعة سرعة، والخاطئة تنكسر وتنقص قلبًا. */
'use strict';

let RUN = null;
const RUN_W = 13;             // نصف عرض المنطقة التي تظهر فيها الإجابات والعقبات
const RUN_FREE = 18.5;        // أقصى ما يبتعد إليه البطل يمينًا ويسارًا (بعدها تبدأ التلال)
const RUN_FAR = 170;          // أبعد نقطة تظهر فيها الأشياء
const RING_R = 2.05;          // نصف قطر حلقة الإجابة
/* ارتفاع الأرض عند (x، المسافة المقطوعة w): تلال ووديان ناعمة، وجوانب ترتفع كالسفوح */
function runH(x, w) {
  const ax = Math.abs(x);
  let h = 4.2 * Math.sin(w * .017) + 2.3 * Math.sin(w * .043 + x * .035 + 1.7) + .8 * Math.sin(w * .11 + 2.3) * Math.cos(x * .13);
  const e = Math.min(1, Math.max(0, ax - 16) / 26);
  h += 11 * (1 - Math.cos(e * Math.PI)) / 2;
  if (ax > 30) h += Math.min(1, (ax - 30) / 30) * (3 + 3 * Math.sin(w * .03 + x * .07));
  return h;
}
const RUN_MAX = 52;           // أقصى سرعة للجري
const RUN_BOOST = 74;
const MAN_S = .8;             // حجم البطل: قصير كأبطال ألعاب الجري، فيبقى الطريق أمامه واضحًا
const MAN_K = MAN_S / 1.15;         // سرعة الدفعة

/* ---------- الطبيعة: كل واحدة بسمائها وأرضها وأشجارها وما يتطاير فيها ---------- */
const RUN_BIOMES = [
  { id: 'meadow', name: 'المروج', sky: ['#4FAEEB', '#DDF2FF'], ground: '#62B548', ground2: '#4E9C3A', path: '#D8B577', trees: ['#3E9A3A', '#58B848', '#2F7F33', '#7CC95A'], trunk: '#7A5230', flowers: ['#FFFFFF', '#F7C948', '#E5559A', '#B98AF0'], fx: '#F4F1A8', kind: 'round' },
  { id: 'sakura', name: 'ساكورا', sky: ['#7FC0EE', '#FCE6F0'], ground: '#7EC062', ground2: '#68AA50', path: '#E6C9A0', trees: ['#F7A8C8', '#F48FB8', '#FBC6DA', '#F5B5CF'], trunk: '#5A3A2A', flowers: ['#FBC6DA', '#FFFFFF', '#F48FB8'], fx: '#F9B4CF', kind: 'sakura' },
  { id: 'autumn', name: 'الخريف', sky: ['#F0A055', '#FCE4C4'], ground: '#C8924A', ground2: '#AE7838', path: '#E9CFA0', trees: ['#E8761E', '#C93D1E', '#E9B02B', '#D45A1A'], trunk: '#5E3A1E', flowers: ['#E8761E', '#E9B02B', '#A8432A'], fx: '#E8761E', kind: 'round' },
  { id: 'valley', name: 'وادي الأزهار', sky: ['#62BDE6', '#EAF8EE'], ground: '#55AE55', ground2: '#438F45', path: '#D9C08A', trees: ['#9C6ADE', '#B48CF0', '#58B848', '#8A5BD0'], trunk: '#6A4A30', flowers: ['#E5559A', '#F7C948', '#9C6ADE', '#FFFFFF', '#FF7A45'], fx: '#FFF3B0', kind: 'round', lakes: true },
  { id: 'winter', name: 'الشتاء', sky: ['#90AEDA', '#EEF4FA'], ground: '#F4F8FC', ground2: '#DCE7F2', path: '#C9D8EA', trees: ['#2F6B55', '#3B7D63', '#285C49'], trunk: '#4A3424', flowers: ['#FFFFFF', '#C0392B'], fx: '#FFFFFF', kind: 'pine' },
];
const RUN_START = { garden: 'meadow', autumn: 'autumn', winter: 'winter', ice: 'winter', summer: 'valley', ocean: 'valley', night: 'sakura', space: 'sakura' };

/* أنماط تُحقن مرة واحدة: عدّاد السرعة وأزرار اللمس */
function runStyles() {
  if (document.getElementById('run3dCss')) return;
  const st = document.createElement('style');
  st.id = 'run3dCss';
  st.textContent = `
  .r3-hud { position: absolute; left: 12px; bottom: 12px; z-index: 3; display: flex; align-items: center; gap: 8px; pointer-events: none; direction: ltr; }
  .r3-speed { width: 140px; height: 12px; border-radius: 99px; background: rgba(0,0,0,.28); overflow: hidden; box-shadow: inset 0 0 0 2px rgba(255,255,255,.6); }
  .r3-speed i { display: block; height: 100%; width: 0; border-radius: 99px; background: linear-gradient(90deg, #4FC3F7, #FFD54F, #FF7043); transition: width .08s linear; }
  .r3-speed.boost i { background: linear-gradient(90deg, #7DF9FF, #FFFFFF, #7DF9FF); box-shadow: 0 0 12px #7DF9FF; }
  .r3-kmh { min-width: 64px; font: 800 15px 'IBM Plex Sans Arabic', sans-serif; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.5); }
  .r3-biome { position: absolute; top: 58px; left: 50%; z-index: 3; transform: translateX(-50%); padding: 6px 18px; border-radius: 99px; background: rgba(0,0,0,.35); color: #fff; font: 800 16px 'IBM Plex Sans Arabic', sans-serif; opacity: 0; transition: opacity .5s; pointer-events: none; }
  .r3-biome.on { opacity: 1; }
  .r3-btns { position: absolute; right: 12px; bottom: 12px; z-index: 4; display: flex; gap: 10px; }
  .r3-btn { width: 64px; height: 64px; border-radius: 50%; border: 3px solid rgba(255,255,255,.9); background: rgba(0,0,0,.28); color: #fff; display: grid; place-items: center; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; }
  .r3-btn svg { width: 30px; height: 30px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
  .r3-btn.fire { background: rgba(255,112,67,.45); }
  .r3-btn:active { transform: scale(.94); background: rgba(255,255,255,.3); }
  .r3-pad { position: absolute; left: 12px; bottom: 40px; z-index: 4; display: none; }
  @media (hover: none) { .r3-hud { bottom: 92px; } }
  `;
  document.head.appendChild(st);
}

function runScene() {
  runStyles();
  const S = K3.create({ fov: 62, fogNear: 80, fogFar: RUN_FAR + 25, ratio: .6 });
  const { scene, camera } = S;
  const joy = K3.joystick(S);
  const P = S.P = { x: 0, y: 0, vy: 0, vx: 0, v: 0, boost: 0, air: 0, jumps: 0, flip: 0, glide: false, stagger: 0, phase: 0, dist: 0, fireCd: 0, hitFlash: 0, accS: 0, lastV: 0, land: 0, side: 0, brake: 0 };
  S.q = null; S.collected = []; S.need = 1; S.missed = false; S.answered = false;
  const items = [], decos = [], shots = [], orbs = [], parts = [], ghosts = [];
  S.items = () => items; S.fire = () => fire(); S.jump = () => jump();
  let world, sky, groundMat, groundTex, groundGeo, man, legsBlur, shadow, lines = [], lineG, petals, biome, nextBiome = 0, biomeAt = 0, scarf = null, shield = null;
  const gc1 = new THREE.Color(), gc2 = new THREE.Color();
  /* ارتفاع الأرض عند نقطة في المشهد (z سالب = أمام البطل) */
  const gy = (x, z) => runH(x, P.dist - z);
  const cache = {};

  /* ---------- واجهة: عدّاد السرعة، اسم الطبيعة، أزرار اللمس ---------- */
  const hud = document.createElement('div');
  hud.className = 'r3-hud';
  hud.innerHTML = '<div class="r3-speed"><i></i></div><div class="r3-kmh"></div>';
  const bName = document.createElement('div'); bName.className = 'r3-biome';
  const btns = document.createElement('div'); btns.className = 'r3-btns';
  btns.innerHTML = '<button class="r3-btn fire" data-b="fire" aria-label="إطلاق"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button><button class="r3-btn" data-b="jump" aria-label="قفز"><svg viewBox="0 0 24 24"><path d="M6 14l6-6 6 6M6 20l6-6 6 6"/></svg></button>';
  S.wrap.append(hud, bName, btns);
  const speedBar = hud.querySelector('.r3-speed'), speedFill = hud.querySelector('i'), kmh = hud.querySelector('.r3-kmh');
  let btnJump = false;
  btns.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-b]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (!S.started) { S.begin(); return; }
    if (b.dataset.b === 'jump') { btnJump = true; jump(); } else fire();
  });
  const upBtn = () => { btnJump = false; };
  btns.addEventListener('pointerup', upBtn); btns.addEventListener('pointercancel', upBtn); btns.addEventListener('pointerleave', upBtn);

  /* ---------- مواد وأشكال مشتركة (تُبنى مرة) ---------- */
  const M = (c, o) => { const k = c + JSON.stringify(o || {}); return cache[k] || (cache[k] = K3.mat(c, o)); };
  const G = (k, f) => cache['g' + k] || (cache['g' + k] = f());
  const sprite = (c, s, o = 1, add = false) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.scale.set(s, s, 1); return m;
  };

  /* ---------- رجل العصا: مفاصل حقيقية (ورك، ركبة، كاحل، كتف، مرفق) ---------- */
  function stickman(material) {
    const mt = material || new THREE.MeshPhongMaterial({ color: '#16161B', shininess: 70, specular: new THREE.Color('#5A5A6A') });
    /* أطراف ناعمة كالكبسولة: تبدأ عريضة عند المفصل وتستدق برفق */
    const capsule = (len, r1, r2) => G('cap' + len + r1 + r2, () => {
      const pts = [];
      for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r2, -len - Math.cos(a) * r2 * .9 + r2 * .9)); }
      for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r1, -Math.cos(a) * r1 * .9)); }
      pts.sort((p, q) => p.y - q.y);
      return new THREE.LatheGeometry(pts, 14);
    });
    const limb = (len, r1, r2) => new THREE.Mesh(capsule(len, r1, r2), mt);
    const ball = r => new THREE.Mesh(G('ball' + r, () => new THREE.SphereGeometry(r, 16, 12)), mt);
    const root = new THREE.Group(), hips = new THREE.Group(), spine = new THREE.Group();
    hips.position.y = 1.0; root.add(hips); hips.add(spine);
    /* جذع انسيابي: حوض، خصر أنحف، صدر أعرض، ثم كتفان مستديرتان */
    const torsoGeo = G('torso', () => {
      const prof = [[0, -.04], [.085, -.02], [.095, .06], [.078, .2], [.1, .36], [.118, .48], [.105, .58], [.06, .64], [0, .655]];
      return new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 16);
    });
    const torso = new THREE.Mesh(torsoGeo, mt); torso.scale.z = .72; spine.add(torso);
    const neck = new THREE.Group(); neck.position.y = .62; spine.add(neck);
    const nk = limb(.14, .036, .044); nk.rotation.x = Math.PI; neck.add(nk);
    const head = ball(.165); head.position.set(0, .25, -.01); head.scale.set(.94, 1.1, 1); neck.add(head);
    /* الوشاح الأحمر: لفّتان حول الرقبة وعقدة خلفها، ومنها يتطاير الذيلان */
    const sm = material || new THREE.MeshPhongMaterial({ color: '#D62828', shininess: 35, specular: new THREE.Color('#5A1010') });
    const wrap1 = new THREE.Mesh(G('scw1', () => new THREE.TorusGeometry(.078, .038, 8, 20)), sm); wrap1.rotation.x = Math.PI / 2; wrap1.position.y = .05; neck.add(wrap1);
    const wrap2 = new THREE.Mesh(G('scw2', () => new THREE.TorusGeometry(.092, .036, 8, 20)), sm); wrap2.rotation.set(Math.PI / 2 - .25, 0, 0); wrap2.position.set(0, -.01, .005); neck.add(wrap2);
    const knot = new THREE.Mesh(G('sck', () => new THREE.SphereGeometry(.05, 10, 8)), sm); knot.scale.set(1.1, .8, .8); knot.position.set(0, .01, .11); neck.add(knot);
    const J = { root, hips, spine, neck, knot };
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R';
      /* الذراع */
      const sh = new THREE.Group(); sh.position.set(s * .165, .555, 0); spine.add(sh);
      sh.add(limb(.3, .05, .04));
      const el = new THREE.Group(); el.position.y = -.3; sh.add(el);
      el.add(limb(.27, .04, .032));
      const hand = ball(.05); hand.scale.set(.85, 1.15, .8); hand.position.y = -.31; el.add(hand);
      /* الساق */
      const hp = new THREE.Group(); hp.position.set(s * .085, 0, 0); hips.add(hp);
      hp.add(limb(.46, .07, .05));
      const kn = new THREE.Group(); kn.position.y = -.46; hp.add(kn);
      kn.add(limb(.44, .05, .036));
      const an = new THREE.Group(); an.position.y = -.44; kn.add(an);
      const foot = ball(.07); foot.scale.set(.85, .6, 1.75); foot.position.set(0, -.035, -.06); an.add(foot);
      Object.assign(J, { ['sh' + side]: sh, ['el' + side]: el, ['hp' + side]: hp, ['kn' + side]: kn, ['an' + side]: an });
    }
    root.userData.J = J;
    return root;
  }
  /* ---------- البطل: عدّاء ممتلئ قصير بلا وجه — غطاء رأس فيروزي بذيل، وشاح أحمر، قفازان وحذاء أبيض كبير.
     نفس مفاصل رجل العصا (فتعمل عليه كل الحركات)، وكرة يتكوّر فيها عند القفز ---------- */
  const HERO_HIP = .8;            // ارتفاع الورك (الساقان أقصر من رجل العصا)
  /* نعل الحذاء بشكل القدم الحقيقي: كعب مستدير، تقوّس داخلي عند منتصف القدم، مقدّمة أعرض، وطرف مستدير ينحني للأعلى.
     s = 1 للقدم اليمنى، -1 لليسرى (التقوّس دائمًا من جهة الداخل) */
  function soleGeo(s) {
    return G('hsole' + s, () => {
      const X = x => x * s, sh = new THREE.Shape();
      sh.moveTo(0, -.13);
      sh.bezierCurveTo(X(.09), -.13, X(.1), -.06, X(.085), 0);
      sh.bezierCurveTo(X(.075), .06, X(.112), .12, X(.112), .18);
      sh.bezierCurveTo(X(.112), .26, X(.05), .305, 0, .305);
      sh.bezierCurveTo(X(-.06), .305, X(-.1), .25, X(-.1), .18);
      sh.bezierCurveTo(X(-.1), .11, X(-.052), .07, X(-.058), 0);
      sh.bezierCurveTo(X(-.064), -.07, X(-.08), -.13, 0, -.13);
      const g = new THREE.ExtrudeGeometry(sh, { depth: .045, bevelEnabled: true, bevelThickness: .014, bevelSize: .014, bevelSegments: 3, curveSegments: 18 });
      g.rotateX(-Math.PI / 2);
      /* انحناء المقدّمة والكعب للأعلى (كما في أحذية الجري) */
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i);
        let y = p.getY(i);
        if (z < -.17) y += Math.pow((-.17 - z) / .14, 2) * .06;
        if (z > .07) y += Math.pow((z - .07) / .07, 2) * .018;
        p.setY(i, y);
      }
      g.computeVertexNormals();
      return g;
    });
  }
  function hero(material) {
    const P3 = (c, sh) => material || new THREE.MeshPhongMaterial({ color: c, shininess: sh || 40, specular: new THREE.Color('#3A4450') });
    const suit = P3('#18A999', 30), dark = P3('#26303D', 60), white = P3('#F4F4EE', 20), stripe = P3('#0E7D71', 25);
    const capsule = (len, r1, r2) => G('hcap' + len + r1 + r2, () => {
      const pts = [];
      for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r2, -len - Math.cos(a) * r2 * .9 + r2 * .9)); }
      for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 + i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.sin(a) * r1, -Math.cos(a) * r1 * .9)); }
      pts.sort((p, q) => p.y - q.y);
      return new THREE.LatheGeometry(pts, 16);
    });
    const limb = (len, r1, r2, m) => new THREE.Mesh(capsule(len, r1, r2), m);
    const sph = (r, m, key) => new THREE.Mesh(G('hs' + (key || r), () => new THREE.SphereGeometry(r, 20, 14)), m);
    const root = new THREE.Group(), hips = new THREE.Group(), spine = new THREE.Group();
    hips.position.y = HERO_HIP; root.add(hips); hips.add(spine);
    /* جذع ممتلئ قصير، وحزام داكن */
    const torso = new THREE.Mesh(G('htorso', () => new THREE.LatheGeometry(
      [[0, -.08], [.15, -.06], [.19, .04], [.2, .18], [.215, .32], [.2, .42], [.14, .5], [0, .52]].map(([r, y]) => new THREE.Vector2(r, y)), 20)), suit);
    torso.scale.z = .82; spine.add(torso);
    const belt = new THREE.Mesh(G('hbelt', () => new THREE.TorusGeometry(.19, .035, 8, 24)), dark); belt.rotation.x = Math.PI / 2; belt.scale.y = .82; belt.position.y = .02; spine.add(belt);
    const zip = new THREE.Mesh(G('hzip', () => new THREE.BoxGeometry(.03, .34, .02)), stripe); zip.position.set(0, .22, -.175); spine.add(zip);
    /* الرأس: كرة داكنة ملساء (بلا وجه)، وغطاء فيروزي يلفّها من الخلف وله ذيل يطير */
    const neck = new THREE.Group(); neck.position.y = .5; spine.add(neck);
    const head = sph(.25, dark, 'head'); head.position.set(0, .24, -.02); head.scale.set(1, 1.02, 1); neck.add(head);
    const hood = new THREE.Mesh(G('hhood', () => new THREE.SphereGeometry(.275, 22, 16, 0, Math.PI * 2, 0, 2.0)), suit);
    hood.position.set(0, .25, .02); hood.rotation.x = 1.25; neck.add(hood);
    const rim = new THREE.Mesh(G('hrim', () => new THREE.TorusGeometry(.235, .03, 8, 28)), stripe); rim.position.set(0, .27, -.13); rim.rotation.x = -.35; neck.add(rim);
    const tail = new THREE.Mesh(G('htail', () => new THREE.ConeGeometry(.12, .42, 14)), suit); tail.position.set(0, .36, .3); tail.rotation.x = 1.9; tail.scale.z = .55; neck.add(tail);
    /* الوشاح الأحمر حول الرقبة */
    const sm = material || new THREE.MeshPhongMaterial({ color: '#D62828', shininess: 35, specular: new THREE.Color('#5A1010') });
    const wrap1 = new THREE.Mesh(G('hscw1', () => new THREE.TorusGeometry(.13, .05, 8, 22)), sm); wrap1.rotation.x = Math.PI / 2; wrap1.position.y = .03; neck.add(wrap1);
    const wrap2 = new THREE.Mesh(G('hscw2', () => new THREE.TorusGeometry(.145, .045, 8, 22)), sm); wrap2.rotation.set(Math.PI / 2 - .25, 0, 0); wrap2.position.set(0, -.03, .005); neck.add(wrap2);
    const knot = new THREE.Mesh(G('hsck', () => new THREE.SphereGeometry(.07, 10, 8)), sm); knot.scale.set(1.1, .8, .8); knot.position.set(0, 0, .16); neck.add(knot);
    const J = { root, hips, spine, neck, knot, head, hOff: 0 };
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'L' : 'R';
      /* ذراع قصيرة ممتلئة وقفاز أبيض بكفّة فيروزية */
      const sh = new THREE.Group(); sh.position.set(s * .225, .42, 0); spine.add(sh);
      sh.add(sph(.075, suit, 'shp'));
      sh.add(limb(.22, .065, .055, dark));
      const el = new THREE.Group(); el.position.y = -.22; sh.add(el);
      el.add(limb(.2, .055, .05, dark));
      const cuff = new THREE.Mesh(G('hcuff', () => new THREE.CylinderGeometry(.07, .062, .06, 14)), suit); cuff.position.y = -.2; el.add(cuff);
      const glove = sph(.085, white, 'glove'); glove.scale.set(.95, 1.1, .95); glove.position.y = -.27; el.add(glove);
      /* ساق قصيرة وحذاء رياضي كبير */
      const hp = new THREE.Group(); hp.position.set(s * .1, 0, 0); hips.add(hp);
      hp.add(limb(.34, .085, .07, dark));
      const kn = new THREE.Group(); kn.position.y = -.34; hp.add(kn);
      kn.add(limb(.32, .07, .06, dark));
      const sock = new THREE.Mesh(G('hsock', () => new THREE.CylinderGeometry(.075, .07, .07, 14)), suit); sock.position.y = -.31; kn.add(sock);
      const an = new THREE.Group(); an.position.y = -.33; kn.add(an);
      const shoe = sph(.12, white, 'shoe'); shoe.scale.set(.95, .7, 1.75); shoe.position.set(0, -.04, -.08); an.add(shoe);
      const sole = new THREE.Mesh(soleGeo(s), stripe); sole.position.set(0, -.15, 0); an.add(sole);
      /* وسادتا المشي تحت النعل: عند مقدّمة القدم وعند الكعب */
      const padG = G('hpad', () => new THREE.CylinderGeometry(1, 1, .014, 18));
      const ballPad = new THREE.Mesh(padG, dark); ballPad.scale.set(.075, 1, .085); ballPad.position.set(s * .005, -.163, -.17); an.add(ballPad);
      const heelPad = new THREE.Mesh(padG, dark); heelPad.scale.set(.06, 1, .06); heelPad.position.set(0, -.161, .06); an.add(heelPad);
      /* كعب مقوّى من الخلف */
      const counter = new THREE.Mesh(G('hcounter', () => new THREE.SphereGeometry(.09, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)), stripe); counter.rotation.x = Math.PI / 2; counter.scale.set(1, .6, .8); counter.position.set(0, -.06, .07); an.add(counter);
      const strap = new THREE.Mesh(G('hstrap', () => new THREE.TorusGeometry(.1, .025, 6, 18, Math.PI)), stripe); strap.position.set(0, -.02, -.12); strap.rotation.y = Math.PI / 2; an.add(strap);
      Object.assign(J, { ['sh' + side]: sh, ['el' + side]: el, ['hp' + side]: hp, ['kn' + side]: kn, ['an' + side]: an });
    }
    J.hOff = HERO_HIP - 1;
    /* كرة التكوّر عند القفز: فيروزية بخطوط داكنة وشريط أبيض (الحذاء)، تدور بسرعة */
    const ball = new THREE.Group(); ball.position.y = .5; ball.visible = false; root.add(ball);
    ball.add(sph(.5, suit, 'ball'));
    const bandA = new THREE.Mesh(G('hband', () => new THREE.TorusGeometry(.5, .04, 8, 36)), stripe); bandA.rotation.y = Math.PI / 2; ball.add(bandA);
    const bandB = new THREE.Mesh(G('hband2', () => new THREE.TorusGeometry(.47, .055, 8, 36, Math.PI * .9)), white); bandB.rotation.set(0, Math.PI / 2, 2.1); ball.add(bandB);
    const bandC = bandA.clone(); bandC.rotation.set(0, Math.PI / 2, 0); bandC.scale.setScalar(.75); bandC.position.x = .33; ball.add(bandC);
    const bandD = bandC.clone(); bandD.position.x = -.33; ball.add(bandD);
    J.ball = ball;
    /* المظلّة: ذيل غطاء الرأس ينفتح مظلّة فيروزية صغيرة عند الهبوط البطيء، يمسك البطل حبالها فوق رأسه */
    const chute = new THREE.Group(); chute.position.y = 2.25; chute.visible = false; root.add(chute);
    const dome = new THREE.Mesh(G('hdome', () => new THREE.SphereGeometry(.72, 24, 12, 0, Math.PI * 2, 0, 1.25)), material || new THREE.MeshPhongMaterial({ color: '#18A999', shininess: 30, side: THREE.DoubleSide }));
    dome.position.y = .1; dome.scale.y = .62; chute.add(dome);
    for (let i = 0; i < 8; i += 2) {
      const a = i / 8 * Math.PI * 2;
      const gore = new THREE.Mesh(G('hgore', () => new THREE.SphereGeometry(.725, 6, 12, 0, Math.PI / 4, 0, 1.25)), material || new THREE.MeshPhongMaterial({ color: '#F4F4EE', shininess: 20, side: THREE.DoubleSide }));
      gore.rotation.y = a; gore.position.y = .1; gore.scale.y = .62; chute.add(gore);
    }
    const cordM = material || new THREE.MeshBasicMaterial({ color: '#26303D' });
    for (let i = 0; i < 4; i++) {
      const a = (i + .5) / 4 * Math.PI * 2, top = new THREE.Vector3(Math.cos(a) * .66, .38, Math.sin(a) * .66), bot = new THREE.Vector3(Math.cos(a) * .12, -.5, Math.sin(a) * .06);
      const cord = new THREE.Mesh(G('hcord', () => new THREE.CylinderGeometry(.008, .008, 1, 4)), cordM);
      cord.position.copy(top).add(bot).multiplyScalar(.5); cord.scale.y = top.distanceTo(bot);
      cord.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize()); chute.add(cord);
    }
    J.chute = chute;
    root.userData.J = J;
    return root;
  }

  /* ذيلا الوشاح: سلسلة نقاط تسحبها الريح وتجرّها الجاذبية، ويُبنى منها شريط قماش */
  /* ---------- اختراق حاجز الصوت: قبّة ضوء زرقاء بيضاء أمام البطل، ولمعة في رأسها، وحلقات هواء تنضغط وترتدّ للخلف — مع الدفعة والسرعة القصوى ---------- */
  function makeShield() {
    const g = new THREE.Group();
    const u = { t: { value: 0 }, op: { value: 0 }, c1: { value: new THREE.Color('#2A7BFF') }, c2: { value: new THREE.Color('#FFFFFF') } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float t; uniform float op; uniform vec3 c1; uniform vec3 c2; varying vec3 vN; varying vec3 vV; varying vec3 vP;' +
        'void main(){ float tip = smoothstep(0.42, 1.0, vP.y);' +
        ' float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);' +
        ' float a = atan(vP.z, vP.x);' +
        ' float st = pow(0.5 + 0.5 * sin(a * 13.0 + sin(t * 3.0 + a * 2.0) * 1.5), 5.0);' +
        ' float flow = 0.5 + 0.5 * sin(vP.y * 22.0 + t * 48.0);' +
        ' vec3 col = mix(c1, c2, clamp(tip * tip * tip + st * flow * 0.6, 0.0, 1.0));' +
        ' float alpha = (pow(tip, 1.3) * 1.25 + st * flow * 0.8 * tip + f * 0.45 * tip) * op;' +
        ' gl_FragColor = vec4(col, alpha); }',
    });
    /* قبّة مفتوحة للخلف، رأسها يشير إلى الأمام (-z) */
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, 1.15), mat);
    cap.rotation.x = -Math.PI / 2; g.add(cap);
    /* لمعة بيضاء في رأس القبّة تواجه الكاميرا دائمًا */
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const cx = cv.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(200,240,255,.85)'); gr.addColorStop(.6, 'rgba(70,150,255,.3)'); gr.addColorStop(1, 'rgba(40,110,255,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const flareM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flareM); g.add(flare);
    /* حلقات الهواء المضغوط */
    const rings = [0, 1, 2].map(i => {
      const m = new THREE.MeshBasicMaterial({ color: i === 1 ? '#FFFFFF' : '#9FD8FF', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const r = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 56), m); g.add(r);
      return { r, m, off: i / 3 };
    });
    g.visible = false;
    return { g, u, cap, flare, flareM, rings, k: 0 };
  }
  function updateShield(dt, v) {
    const want = P.boost > 0 ? 1 : v > RUN_MAX - 3 ? .55 : 0;
    shield.k += (want - shield.k) * Math.min(1, dt * (want > shield.k ? 8 : 3));
    const k = shield.k, on = k > .02;
    shield.g.visible = on;
    if (!on) return;
    const s = Math.max(.7, MAN_S / 1.15), fl = 1 + Math.sin(S.t * 29) * .05 + Math.random() * .04;
    shield.u.t.value += dt;
    shield.u.op.value = k * fl;
    shield.g.position.set(P.x, manY + 1.15 * MAN_S, 0);
    shield.g.rotation.set(man.rotation.x * .5, man.rotation.y * .5, man.rotation.z);
    shield.cap.scale.set(1.35 * s, 1.75 * s * (.8 + .2 * k), 1.55 * s);   // x عرض، y عمق إلى الأمام، z ارتفاع
    shield.cap.position.z = .25 * s;
    shield.flare.position.set(0, -.1 * s, -1.45 * s);
    shield.flare.quaternion.copy(camera.quaternion);
    shield.flare.scale.setScalar(3.2 * s * fl * (.7 + .3 * k));
    shield.flareM.opacity = Math.min(1, k * 1.2);
    shield.rings.forEach(o => {
      const p = (S.t * 2.2 + o.off) % 1;
      o.r.position.set(0, -.05 * s, (-1.5 + p * 2.6) * s);
      o.r.scale.setScalar((.55 + p * 1.6) * s);
      o.m.opacity = k * (1 - p) * (1 - p) * .9;
    });
  }

  function makeScarf() {
    const mat = new THREE.MeshPhongMaterial({ color: '#D62828', shininess: 25, side: THREE.DoubleSide });
    const tails = [{ n: 12, seg: .14 * MAN_K, w: .15 * MAN_K, ph: 0, dx: .035 * MAN_K }, { n: 9, seg: .13 * MAN_K, w: .12 * MAN_K, ph: 1.9, dx: -.035 * MAN_K }].map(o => {
      const pts = Array.from({ length: o.n }, () => new THREE.Vector3()), old = pts.map(p => p.clone());
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(o.n * 6), 3));
      const idx = []; for (let i = 0; i < o.n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; world.add(mesh);
      return Object.assign(o, { pts, old, geo, mesh, ready: false });
    });
    return { tails, mat };
  }
  const scA = new THREE.Vector3(), scV = new THREE.Vector3(), scW = new THREE.Vector3(), scD = new THREE.Vector3(), scS = new THREE.Vector3(), scN = new THREE.Vector3(), scUp = new THREE.Vector3(0, 1, 0);
  function updateScarf(dt, t) {
    if (!scarf || !man || !(dt > 0)) return;
    dt = Math.min(dt, 1 / 30);
    man.updateMatrixWorld(true);
    const v = P.v;
    for (const tl of scarf.tails) {
      man.userData.J.knot.getWorldPosition(scA); world.worldToLocal(scA); scA.x += tl.dx;
      const { pts, old, n, seg } = tl;
      if (!tl.ready || !(pts[n - 1].x === pts[n - 1].x) || pts[0].distanceTo(scA) > 3) {
        pts.forEach((p, i) => { p.set(scA.x, scA.y - i * seg * .5, scA.z + i * seg * .85); old[i].copy(p); });
        tl.ready = true;
      }
      for (let i = 1; i < n; i++) {
        const p = pts[i], o = old[i];
        scV.subVectors(p, o).multiplyScalar(.985);
        /* الريح نسبيّة لسرعة الجري، مع رفرفة متموّجة على طول القماش */
        const fl = 1.2 + v * .16;
        scW.set(Math.sin(t * 13 + i * .9 + tl.ph) * fl * 1.4, Math.sin(t * 11 + i * 1.3 + tl.ph) * fl * .8 + v * .28, v * 1.05 + 1.2);
        const k = 7;
        o.copy(p);
        p.x += scV.x + (scW.x - scV.x / dt) * k * dt * dt;
        p.y += scV.y + ((scW.y - scV.y / dt) * k - 9.8) * dt * dt;
        p.z += scV.z + (scW.z - scV.z / dt) * k * dt * dt;
      }
      for (let it = 0; it < 5; it++) {
        pts[0].copy(scA);
        for (let i = 1; i < n; i++) {
          scD.subVectors(pts[i], pts[i - 1]);
          const d = scD.length() || 1e-4;
          pts[i].copy(pts[i - 1]).addScaledVector(scD, seg / d);
        }
      }
      for (let i = 1; i < n; i++) { const p = pts[i], gy = runH(p.x, P.dist - p.z) + .04; if (p.y < gy) p.y = gy; }
      /* شريط القماش: عرضه يتلوّى ويستدق نحو الطرف */
      const pos = tl.geo.attributes.position;
      for (let i = 0; i < n; i++) {
        scD.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
        scS.crossVectors(scD, scUp); if (scS.lengthSq() < 1e-4) scS.set(1, 0, 0); scS.normalize();
        scN.crossVectors(scS, scD).normalize();
        const tw = Math.sin(t * 9 + i * .8 + tl.ph) * .55 * Math.min(1, i / 3), hw = tl.w * .5 * (1 - i / n * .35);
        scS.multiplyScalar(Math.cos(tw) * hw).addScaledVector(scN, Math.sin(tw) * hw);
        const p = pts[i];
        pos.setXYZ(i * 2, p.x - scS.x, p.y - scS.y, p.z - scS.z);
        pos.setXYZ(i * 2 + 1, p.x + scS.x, p.y + scS.y, p.z + scS.z);
      }
      pos.needsUpdate = true; tl.geo.computeVertexNormals(); tl.geo.computeBoundingSphere();
      tl.mesh.visible = man.visible;
    }
  }
  /* وضعية الجسم في كل لحظة */
  function pose(J, t) {
    const v = P.v, run = Math.min(1, v / 30), sprint = Math.max(0, Math.min(1, (v - 30) / 25));
    const air = P.y > .05 || P.vy > 0, side = P.side, aside = Math.abs(side);
    J.hips.rotation.z = 0; J.spine.rotation.z = 0; J.spine.scale.y = 1; J.neck.rotation.y = 0; J.neck.rotation.z = 0; J.spine.rotation.y = 0;
    for (const s of ['L', 'R']) { J['hp' + s].rotation.z = 0; J['hp' + s].rotation.y = 0; }
    if (air) {
      const k = P.glide ? 1 : 0;
      J.spine.rotation.x = -.25 - k * .2;
      J.hpL.rotation.x = .9 - k * .5; J.knL.rotation.x = -1.5 + k * .9; J.hpR.rotation.x = .3 - k * .2; J.knR.rotation.x = -1.1 + k * .6;
      J.shL.rotation.set(-2.4 + k * 1.0, 0, k * -1.2); J.shR.rotation.set(-2.4 + k * 1.0, 0, k * 1.2);
      J.elL.rotation.x = .3; J.elR.rotation.x = .3;
      J.anL.rotation.x = J.anR.rotation.x = .3;
      J.hips.position.y = 1.0;
      J.neck.rotation.x = .15;
      /* في الهواء: الساقان تجدّفان والجسم يميل مع الاتجاه */
      if (!P.glide) { const c = Math.sin(t * 9) * .18; J.hpL.rotation.x += c; J.hpR.rotation.x -= c; }
      J.spine.rotation.z = -side * .2; J.neck.rotation.y = -side * .3;
      return;
    }
    if (v < .5 && aside > .12) {
      /* خطوات جانبية: الساقان تتباعدان وتتقاربان، والجسم منخفض متوازن */
      const q = t * 13, st = Math.abs(Math.sin(q)), d = Math.sign(side);
      const lead = d > 0 ? 'R' : 'L', trail = d > 0 ? 'L' : 'R';
      J['hp' + lead].rotation.z = d * (.12 + st * .32); J['hp' + trail].rotation.z = -d * (.06 + (1 - st) * .14);
      for (const s of ['L', 'R']) { J['hp' + s].rotation.x = .35; J['kn' + s].rotation.x = -.7; J['an' + s].rotation.x = .3; J['el' + s].rotation.x = 1.1; }
      J.shL.rotation.set(-.5, 0, -.35 - st * .15); J.shR.rotation.set(-.5, 0, .35 + st * .15);
      J.spine.rotation.x = -.28; J.spine.rotation.z = -d * .08;
      J.neck.rotation.x = .2; J.neck.rotation.y = -d * .25;
      J.hips.position.y = .9 + st * .05;
      landPose(J);
      return;
    }
    if (v < .5) {
      /* واقف: تنفّس خفيف، ويتلفّت أحيانًا وينقل وزنه */
      const b = Math.sin(t * 2) * .02, look = Math.sin(t * .55) * Math.max(0, Math.sin(t * .23)) * .55;
      J.spine.rotation.x = b; J.neck.rotation.x = -b; J.neck.rotation.y = look;
      for (const s of ['L', 'R']) { J['hp' + s].rotation.x = 0; J['kn' + s].rotation.x = 0; J['an' + s].rotation.x = 0; J['el' + s].rotation.x = .15; }
      const w = Math.sin(t * .8) * .04;
      J.hips.rotation.z = w; J.spine.rotation.z = -w * 1.2; J.hpL.rotation.z = -w; J.hpR.rotation.z = -w;
      J.shL.rotation.set(0, 0, -.12); J.shR.rotation.set(0, 0, .12);
      J.hips.position.y = 1.0 + b * .3 - Math.abs(w) * .3;
      landPose(J);
      return;
    }
    /* دورة الجري: الفخذ يتأرجح، والركبة تنثني أكثر عند رجوع الساق، والذراعان عكس الساقين */
    const p = P.phase, A = .35 + run * .55 + sprint * .35;
    const leg = (s, off) => {
      const ph = p + off, sw = Math.sin(ph);
      J['hp' + s].rotation.x = sw * A + sprint * .15;
      J['kn' + s].rotation.x = -(.3 + (1 - Math.sin(ph + .9)) * .62 * (.7 + A));
      J['an' + s].rotation.x = Math.max(-.4, Math.cos(ph) * .45);
    };
    leg('L', 0); leg('R', Math.PI);
    const arm = (s, off) => {
      const sw = Math.sin(p + off);
      J['sh' + s].rotation.set(-sw * (A * .95), 0, (s === 'L' ? -1 : 1) * .08);
      J['el' + s].rotation.x = .9 + run * .5 + Math.max(0, sw) * .3;
    };
    arm('L', 0); arm('R', Math.PI);
    /* من نصف السرعة: الذراعان تنسحبان للخلف ممدودتين كأبطال الجري */
    const back = Math.max(0, Math.min(1, (v - RUN_MAX * .5 + 7) / 7));
    if (back > 0) for (const s of ['L', 'R']) {
      const sh = J['sh' + s].rotation, el = J['el' + s].rotation, w = back;
      sh.x += (-1.3 + Math.sin(p * 2 + (s === 'L' ? 0 : 1)) * .07 - sh.x) * w; el.x += (.12 - el.x) * w; sh.z += (s === 'L' ? -1 : 1) * w * .12;
    }
    J.spine.rotation.x = -(.12 + run * .2 + sprint * .22);
    J.spine.rotation.y = Math.sin(p) * .2 * run;
    J.neck.rotation.x = .1 + sprint * .2 + Math.sin(p * 2) * .05 * run;
    J.hips.position.y = .98 - run * .05 + Math.abs(Math.cos(p)) * .11 * (run + .3);
    J.spine.scale.y = 1 + Math.cos(p * 2) * .035 * run;
    /* تأرجح الوركين وثبات الرأس */
    J.hips.rotation.z = Math.sin(p) * .07 * (run + .2);
    J.spine.rotation.z = -Math.sin(p) * .05 * (run + .2);
    J.neck.rotation.x -= Math.abs(Math.cos(p)) * .06 * run;
    /* الانعطاف: ميلان نحو الداخل، والرأس ينظر للجهة، والذراع الخارجية تنفرج للتوازن */
    J.spine.rotation.z += -side * .22;
    J.neck.rotation.y = -side * .4 - J.spine.rotation.y * .8; J.neck.rotation.z = side * .12;
    J.hpL.rotation.z = J.hpR.rotation.z = side * .1;
    J[side > 0 ? 'shL' : 'shR'].rotation.z += (side > 0 ? -1 : 1) * aside * .5;
    /* التسارع يميل الجسم للأمام */
    const ac = Math.max(0, Math.min(1, P.accS / 40));
    J.spine.rotation.x -= ac * .3; J.neck.rotation.x += ac * .12;
    /* الكبح: ميلان للخلف وساق ممدودة للأمام كالانزلاق */
    const br = P.brake;
    if (br > .01) {
      const mix = (o, k, to) => { o[k] += (to - o[k]) * br; };
      mix(J.spine.rotation, 'x', .32); mix(J.neck.rotation, 'x', -.15);
      mix(J.hpL.rotation, 'x', .95); mix(J.knL.rotation, 'x', -.12); mix(J.anL.rotation, 'x', -.35);
      mix(J.hpR.rotation, 'x', -.15); mix(J.knR.rotation, 'x', -1.1); mix(J.anR.rotation, 'x', .4);
      mix(J.shL.rotation, 'x', .9); mix(J.shR.rotation, 'x', .6); mix(J.elL.rotation, 'x', .5); mix(J.elR.rotation, 'x', .5);
      mix(J.shL.rotation, 'z', -.5); mix(J.shR.rotation, 'z', .5);
      mix(J.hips.position, 'y', .82);
    }
    landPose(J);
  }
  /* ارتداد الهبوط: الركبتان تنثنيان والجسم ينخفض ثم يعود */
  function landPose(J) {
    const l = P.land;
    if (l <= 0) return;
    const k = Math.sin(Math.min(1, l) * Math.PI * .5);
    J.hips.position.y -= k * .2;
    J.hpL.rotation.x += k * .45; J.hpR.rotation.x += k * .45;
    J.knL.rotation.x -= k * .8; J.knR.rotation.x -= k * .8;
    J.anL.rotation.x += k * .35; J.anR.rotation.x += k * .35;
    J.spine.rotation.x -= k * .28;
    J.shL.rotation.z -= k * .3; J.shR.rotation.z += k * .3;
  }

  /* التكوّر مع القفز: ينكمش الجسم (ركبتان للصدر وذراعان للداخل) ثم يصير كرة تدور، وينفرد قبيل الهبوط */
  let rollK = 0, chuteK = 0;
  function rollPose(J, dt, v) {
    J.hips.position.y += J.hOff || 0;
    if (!J.ball) return;
    /* المظلّة: تنفتح بارتداد صغير وتتأرجح، والبطل يمسك حبالها وساقاه متلاصقتان تتأرجحان */
    if (J.chute) {
      const gl = P.glide && P.y > .05;
      chuteK += ((gl ? 1 : 0) - chuteK) * Math.min(1, dt * (gl ? 7 : 12));
      J.chute.visible = chuteK > .03;
      if (J.chute.visible) {
        const pop = chuteK < 1 ? 1 + Math.sin(chuteK * Math.PI) * .25 : 1, sway = Math.sin(S.t * 2.6) * .12;
        J.chute.scale.set(chuteK * pop, chuteK, chuteK * pop);
        J.chute.rotation.set(sway * .4, S.t * .6, sway);
      }
      if (gl) {
        const w = Math.sin(S.t * 2.6);
        J.shL.rotation.set(-2.85, 0, -.22 + w * .05); J.shR.rotation.set(-2.85, 0, .22 + w * .05);
        J.elL.rotation.x = J.elR.rotation.x = .25;
        J.spine.rotation.x = -.05; J.spine.rotation.z = -w * .06; J.neck.rotation.x = -.15;
        J.hpL.rotation.set(.12 + w * .12, 0, .04); J.hpR.rotation.set(.12 + w * .12, 0, -.04);
        J.knL.rotation.x = -.35 - Math.max(0, w) * .2; J.knR.rotation.x = -.35 - Math.max(0, -w) * .2;
        J.anL.rotation.x = J.anR.rotation.x = .35;
        J.hips.rotation.z = w * .08;
      }
    }
    const want = (P.y > .15 || P.vy > 2) && !P.glide ? 1 : 0;
    rollK += (want - rollK) * Math.min(1, dt * (want ? 13 : 9));
    const rolled = rollK > .55;
    J.hips.visible = !rolled; J.ball.visible = rolled;
    if (rolled) {
      J.ball.rotation.x -= dt * (17 + v * .25);
      const s = .75 + .25 * rollK;
      J.ball.scale.set(s * (1 + (1 - rollK) * .15), s * (1 - (1 - rollK) * .15), s);
      return;
    }
    if (rollK > .02) {
      const k = rollK / .55;
      J.spine.rotation.x -= k * .7; J.neck.rotation.x += k * .4;
      J.hpL.rotation.x += k * 1.3; J.hpR.rotation.x += k * 1.3;
      J.knL.rotation.x -= k * 1.6; J.knR.rotation.x -= k * 1.6;
      J.shL.rotation.x -= k * .9; J.shR.rotation.x -= k * .9;
      J.elL.rotation.x += k * .8; J.elR.rotation.x += k * .8;
      J.hips.position.y += k * .2;
    }
  }

  /* ---------- الطبيعة ---------- */
  const B = () => biome;
  function treeRound(b, s) {
    const g = new THREE.Group();
    const h = K3.rnd(1.6, 2.6) * s;
    const tr = new THREE.Mesh(G('trunk', () => new THREE.CylinderGeometry(.12, .2, 1, 7)), M(b.trunk));
    tr.scale.set(s, h, s); tr.position.y = h / 2; g.add(tr);
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const c = new THREE.Mesh(G('blob', () => new THREE.IcosahedronGeometry(1, 1)), M(b.trees[Math.floor(Math.random() * b.trees.length)]));
      const r = K3.rnd(.7, 1.15) * s;
      c.scale.set(r, r * .9, r);
      c.position.set(K3.rnd(-.6, .6) * s, h + K3.rnd(-.1, .8) * s, K3.rnd(-.6, .6) * s);
      g.add(c);
    }
    if (b.kind === 'sakura') {
      /* بتلات متساقطة حول الشجرة */
      for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(G('petal', () => new THREE.CircleGeometry(.12, 6)), M('#FBC6DA', { side: THREE.DoubleSide })); p.rotation.x = -Math.PI / 2; p.position.set(K3.rnd(-1.5, 1.5) * s, .03, K3.rnd(-1.5, 1.5) * s); g.add(p); }
    }
    return g;
  }
  function treePine(b, s) {
    const g = new THREE.Group();
    const tr = new THREE.Mesh(G('trunk', () => new THREE.CylinderGeometry(.12, .2, 1, 7)), M(b.trunk));
    tr.scale.set(s, .8 * s, s); tr.position.y = .4 * s; g.add(tr);
    for (let i = 0; i < 4; i++) {
      const r = (1.3 - i * .25) * s, y = (.8 + i * .75) * s;
      const c = new THREE.Mesh(G('cone', () => new THREE.ConeGeometry(1, 1.2, 8)), M(b.trees[i % b.trees.length]));
      c.scale.set(r, s, r); c.position.y = y; g.add(c);
      const snow = new THREE.Mesh(G('cone', () => new THREE.ConeGeometry(1, 1.2, 8)), M('#FFFFFF'));
      snow.scale.set(r * .6, s * .45, r * .6); snow.position.y = y + .38 * s; g.add(snow);
    }
    return g;
  }
  function flowerPatch(b) {
    const g = new THREE.Group();
    const n = 6 + Math.floor(Math.random() * 6);
    for (let i = 0; i < n; i++) {
      const x = K3.rnd(-1.4, 1.4), z = K3.rnd(-1.4, 1.4);
      const st = new THREE.Mesh(G('stem', () => new THREE.CylinderGeometry(.02, .02, .4, 4)), M('#3F8A3A'));
      st.position.set(x, .2, z); g.add(st);
      const f = new THREE.Mesh(G('flw', () => new THREE.IcosahedronGeometry(.11, 0)), M(b.flowers[i % b.flowers.length]));
      f.position.set(x, .42, z); g.add(f);
    }
    for (let i = 0; i < 6; i++) {
      const t = new THREE.Mesh(G('tuft', () => new THREE.ConeGeometry(.07, .45, 4)), M(b.ground2));
      t.position.set(K3.rnd(-1.6, 1.6), .2, K3.rnd(-1.6, 1.6)); t.rotation.z = K3.rnd(-.3, .3); g.add(t);
    }
    return g;
  }
  function rockPile(b) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(G('rock', () => new THREE.DodecahedronGeometry(1, 0)), M(b.id === 'winter' ? '#B8C6D6' : '#9C9488'));
      const s = K3.rnd(.4, 1.1); r.scale.set(s, s * .7, s); r.position.set(K3.rnd(-1, 1), s * .3, K3.rnd(-1, 1)); g.add(r);
    }
    return g;
  }
  function lake() {
    const g = new THREE.Group();
    const w = new THREE.Mesh(G('lake', () => new THREE.CircleGeometry(1, 24)), new THREE.MeshPhongMaterial({ color: '#4FB3E8', shininess: 90, specular: new THREE.Color('#FFFFFF'), transparent: true, opacity: .9 }));
    w.rotation.x = -Math.PI / 2; w.scale.set(K3.rnd(3, 5), K3.rnd(5, 8), 1); w.position.y = .04; g.add(w);
    for (let i = 0; i < 5; i++) { const f = flowerPatch(B()); f.position.set(K3.rnd(-5, 5), 0, K3.rnd(-7, 7)); f.scale.setScalar(.7); g.add(f); }
    return g;
  }
  /* تفاصيل صغيرة يجري البطل بينها: عشب طويل، فطر، حصى، شجيرات، أغصان */
  function grassClump(b) {
    const g = new THREE.Group(), n = 5 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      const t = new THREE.Mesh(G('blade', () => new THREE.ConeGeometry(.06, .8, 4)), M(i % 2 ? b.ground2 : b.ground));
      const h = K3.rnd(.6, 1.3); t.scale.set(1, h, 1); t.position.set(K3.rnd(-.35, .35), .4 * h, K3.rnd(-.35, .35));
      t.rotation.set(K3.rnd(-.35, .35), 0, K3.rnd(-.35, .35)); g.add(t);
    }
    return g;
  }
  function mushrooms(b) {
    const g = new THREE.Group(), cap = b.id === 'winter' ? '#C0392B' : ['#E5533D', '#F2A541', '#C98B5A'][Math.floor(Math.random() * 3)];
    for (let i = 0; i < 1 + Math.floor(Math.random() * 3); i++) {
      const s = K3.rnd(.6, 1.2), x = K3.rnd(-.4, .4), z = K3.rnd(-.4, .4);
      const st = new THREE.Mesh(G('mst', () => new THREE.CylinderGeometry(.05, .07, .26, 7)), M('#F3EAD8')); st.scale.setScalar(s); st.position.set(x, .13 * s, z); g.add(st);
      const c = new THREE.Mesh(G('mcap', () => new THREE.SphereGeometry(.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2)), M(cap)); c.scale.setScalar(s); c.position.set(x, .25 * s, z); g.add(c);
      const d = new THREE.Mesh(G('mdot', () => new THREE.SphereGeometry(.03, 6, 4)), M('#FFFFFF')); d.position.set(x + .06 * s, .36 * s, z); g.add(d);
    }
    return g;
  }
  function pebbles(b) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(G('peb', () => new THREE.DodecahedronGeometry(.2, 0)), M(b.id === 'winter' ? '#C9D6E4' : i % 2 ? '#A9A196' : '#8C857B', { flatShading: true }));
      const s = K3.rnd(.5, 1.4); r.scale.set(s, s * .6, s); r.position.set(K3.rnd(-.7, .7), .05, K3.rnd(-.7, .7)); r.rotation.y = K3.rnd(0, 6); g.add(r);
    }
    return g;
  }
  function bush(b) {
    const g = new THREE.Group(), c = b.kind === 'pine' ? '#3B7D63' : b.trees[Math.floor(Math.random() * b.trees.length)];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(G('blob', () => new THREE.IcosahedronGeometry(1, 1)), M(c, { flatShading: true }));
      const r = K3.rnd(.45, .8); m.scale.set(r, r * .8, r); m.position.set(K3.rnd(-.6, .6), r * .55, K3.rnd(-.5, .5)); g.add(m);
    }
    if (b.flowers) for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(G('flw', () => new THREE.IcosahedronGeometry(.11, 0)), M(b.flowers[i % b.flowers.length])); f.position.set(K3.rnd(-.7, .7), K3.rnd(.5, 1.1), K3.rnd(-.6, .6)); g.add(f); }
    return g;
  }
  function branch(b) {
    const g = new THREE.Group();
    const t = new THREE.Mesh(G('brn', () => new THREE.CylinderGeometry(.07, .1, 2.2, 6)), M(b.trunk)); t.rotation.z = Math.PI / 2; t.position.y = .08; g.add(t);
    const k = new THREE.Mesh(G('brk', () => new THREE.CylinderGeometry(.03, .05, .7, 5)), M(b.trunk)); k.position.set(.4, .25, .1); k.rotation.z = -.8; g.add(k);
    return g;
  }
  /* zone: mid = حيث يجري البطل (أشياء صغيرة فقط)، edge = السفوح القريبة، far = التلال البعيدة */
  /* ---------- لمسات الطبيعة: أسوار وفوانيس ولافتات وطواحين وبيوت ---------- */
  const glowMat = c => M(c, { emissive: new THREE.Color(c) });
  function fence(b) {
    const g = new THREE.Group(), wood = M(b.kind === 'pine' ? '#6B4A32' : '#A8774A');
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(G('fpost', () => new THREE.BoxGeometry(.16, 1.15, .16)), wood); p.position.set(0, .55, i * 1.45 - 2.2); g.add(p);
      const c = new THREE.Mesh(G('fcap', () => new THREE.ConeGeometry(.14, .2, 4)), wood); c.position.set(0, 1.22, i * 1.45 - 2.2); c.rotation.y = Math.PI / 4; g.add(c);
    }
    for (const y of [.42, .85]) { const r = new THREE.Mesh(G('frail', () => new THREE.BoxGeometry(.07, .12, 4.7)), wood); r.position.y = y; g.add(r); }
    if (b.flowers && Math.random() < .6) for (let i = 0; i < 5; i++) { const fl = new THREE.Mesh(G('flw', () => new THREE.IcosahedronGeometry(.11, 0)), M(b.flowers[i % b.flowers.length])); fl.position.set(K3.rnd(-.25, .25), K3.rnd(.15, .5), K3.rnd(-2.2, 2.2)); g.add(fl); }
    g.userData.rot = K3.rnd(-.12, .12); return g;
  }
  function lamp(b) {
    const g = new THREE.Group(), iron = M('#2E2A28');
    const base = new THREE.Mesh(G('lbase', () => new THREE.CylinderGeometry(.2, .26, .3, 8)), iron); base.position.y = .15; g.add(base);
    const pole = new THREE.Mesh(G('lpole', () => new THREE.CylinderGeometry(.06, .08, 2.8, 8)), iron); pole.position.y = 1.5; g.add(pole);
    const arm = new THREE.Mesh(G('larm', () => new THREE.BoxGeometry(.6, .05, .05)), iron); arm.position.set(.28, 2.82, 0); g.add(arm);
    const lan = new THREE.Mesh(G('llan', () => new THREE.BoxGeometry(.26, .32, .26)), glowMat('#FFE3A0')); lan.position.set(.52, 2.55, 0); g.add(lan);
    const cap = new THREE.Mesh(G('lcap', () => new THREE.ConeGeometry(.24, .18, 4)), iron); cap.position.set(.52, 2.8, 0); cap.rotation.y = Math.PI / 4; g.add(cap);
    const halo = sprite('#FFD27A', 1.6, .5, true); halo.position.set(.52, 2.55, 0); g.add(halo);
    const ph = Math.random() * 6;
    g.userData.tick = (dt, t) => { halo.material.opacity = .42 + Math.sin(t * 3.1 + ph) * .07 + Math.sin(t * 7.3 + ph) * .04; };
    g.userData.face = true; return g;
  }
  function signpost(b) {
    const g = new THREE.Group(), wood = M('#8A5A34');
    const p = new THREE.Mesh(G('spost', () => new THREE.CylinderGeometry(.08, .1, 2.4, 6)), wood); p.position.y = 1.2; g.add(p);
    const cols = b.flowers || ['#F7C948', '#E5559A'];
    [[2.05, 1, .3], [1.6, -1, -.4]].forEach(([y, d, ry], i) => {
      const a = new THREE.Group(); a.position.y = y; a.rotation.y = ry; g.add(a);
      const bd = new THREE.Mesh(G('sboard', () => new THREE.BoxGeometry(1.1, .3, .06)), M(cols[i % cols.length])); bd.position.x = d * .5; a.add(bd);
      const tip = new THREE.Mesh(G('stip', () => new THREE.CylinderGeometry(0, .21, .3, 3)), M(cols[i % cols.length])); tip.rotation.z = -d * Math.PI / 2; tip.rotation.y = Math.PI / 2; tip.position.x = d * 1.12; a.add(tip);
    });
    return g;
  }
  function windmill(b) {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(G('wtow', () => new THREE.CylinderGeometry(.9, 1.5, 5.2, 8)), M(b.id === 'winter' ? '#DCE3EC' : '#F3E6D2')); tower.position.y = 2.6; g.add(tower);
    const roof = new THREE.Mesh(G('wroof', () => new THREE.ConeGeometry(1.25, 1.5, 8)), M(b.id === 'autumn' ? '#7A3B1E' : '#B5452F')); roof.position.y = 5.95; g.add(roof);
    const door = new THREE.Mesh(G('wdoor', () => new THREE.BoxGeometry(.6, 1.1, .1)), M('#6B4A32')); door.position.set(0, .55, 1.4); g.add(door);
    const win = new THREE.Mesh(G('wwin', () => new THREE.BoxGeometry(.4, .4, .1)), glowMat('#FFE7A0')); win.position.set(0, 3.4, 1.1); g.add(win);
    const rotor = new THREE.Group(); rotor.position.set(0, 5.1, 1.2); g.add(rotor);
    const hub = new THREE.Mesh(G('whub', () => new THREE.SphereGeometry(.25, 10, 8)), M('#5A3A22')); rotor.add(hub);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; rotor.add(arm);
      const sail = new THREE.Mesh(G('wsail', () => new THREE.BoxGeometry(.62, 3.2, .05)), M('#FFFFFF')); sail.position.set(.18, 1.85, 0); arm.add(sail);
      const spar = new THREE.Mesh(G('wspar', () => new THREE.BoxGeometry(.1, 3.5, .08)), M('#6B4A32')); spar.position.y = 1.8; arm.add(spar);
    }
    const sp = K3.rnd(.7, 1.4);
    g.userData.tick = dt => { rotor.rotation.z += dt * sp; };
    g.scale.setScalar(K3.rnd(1.3, 1.8)); g.userData.rot = K3.rnd(-.5, .5); return g;
  }
  function cottage(b) {
    const g = new THREE.Group(), walls = ['#F5E6C8', '#EED9B7', '#F2D3C2', '#E8EEF2'];
    const body = new THREE.Mesh(G('cbody', () => new THREE.BoxGeometry(3, 2, 2.6)), M(walls[Math.floor(Math.random() * walls.length)])); body.position.y = 1; g.add(body);
    const roof = new THREE.Mesh(G('croof', () => new THREE.ConeGeometry(2.45, 1.7, 4)), M(b.id === 'winter' ? '#F4F8FC' : ['#B5452F', '#7A3B1E', '#3F6E8C'][Math.floor(Math.random() * 3)]));
    roof.position.y = 2.85; roof.rotation.y = Math.PI / 4; roof.scale.set(1.08, 1, .9); g.add(roof);
    const ch = new THREE.Mesh(G('cchim', () => new THREE.BoxGeometry(.4, 1.1, .4)), M('#8C5A44')); ch.position.set(.8, 3.2, -.3); g.add(ch);
    const door = new THREE.Mesh(G('cdoor', () => new THREE.BoxGeometry(.65, 1.15, .06)), M('#6B4A32')); door.position.set(0, .58, 1.31); g.add(door);
    for (const x of [-.95, .95]) { const w = new THREE.Mesh(G('cwin', () => new THREE.BoxGeometry(.55, .55, .06)), glowMat('#FFE7A0')); w.position.set(x, 1.2, 1.31); g.add(w); }
    const smoke = [0, 1, 2].map(i => { const p = sprite('#FFFFFF', .8, .45); g.add(p); return p; });
    const ph = Math.random() * 3;
    g.userData.tick = (dt, t) => smoke.forEach((p, i) => { const k = ((t * .35 + ph + i / 3) % 1); p.position.set(.8 + Math.sin(k * 5) * .3 + k * .6, 3.8 + k * 2.4, -.3); p.scale.setScalar(.6 + k * 1.2); p.material.opacity = .5 * (1 - k); });
    g.scale.setScalar(K3.rnd(1.1, 1.5)); g.userData.rot = K3.rnd(-.6, .6); return g;
  }
  function farmProp(b) {
    const g = new THREE.Group();
    if (b.id === 'autumn') {
      const hay = new THREE.Mesh(G('hay', () => new THREE.CylinderGeometry(.7, .7, 1.2, 14)), M('#E2B85A')); hay.rotation.z = Math.PI / 2; hay.position.y = .7; g.add(hay);
      for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(G('pump', () => new THREE.SphereGeometry(.35, 12, 8)), M('#E8761E')); p.scale.set(1, .72, 1); p.position.set(K3.rnd(-1.3, 1.3), .25, K3.rnd(.8, 1.6)); g.add(p); const st = new THREE.Mesh(G('pst', () => new THREE.CylinderGeometry(.04, .05, .18, 5)), M('#4E6B2A')); st.position.set(p.position.x, .5, p.position.z); g.add(st); }
    } else if (b.id === 'winter') {
      for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(G('crys', () => new THREE.OctahedronGeometry(.35, 0)), M('#BFE3F5', { emissive: new THREE.Color('#3A6A8A'), transparent: true, opacity: .9 })); const h = K3.rnd(.8, 2); c.scale.set(.7, h, .7); c.position.set(K3.rnd(-.6, .6), h * .3, K3.rnd(-.6, .6)); c.rotation.set(K3.rnd(-.3, .3), K3.rnd(0, 3), K3.rnd(-.3, .3)); g.add(c); }
    } else {
      const st = M('#A9A39A'), wood = M('#7A5230');
      const well = new THREE.Mesh(G('well', () => new THREE.CylinderGeometry(.8, .85, .8, 12, 1, true)), M('#A9A39A', { side: THREE.DoubleSide })); well.position.y = .4; g.add(well);
      const water = new THREE.Mesh(G('wwat', () => new THREE.CircleGeometry(.75, 12)), M('#4FA3D9')); water.rotation.x = -Math.PI / 2; water.position.y = .55; g.add(water);
      for (const x of [-.7, .7]) { const p = new THREE.Mesh(G('wpost', () => new THREE.BoxGeometry(.12, 1.7, .12)), wood); p.position.set(x, 1.2, 0); g.add(p); }
      const rf = new THREE.Mesh(G('wrf', () => new THREE.ConeGeometry(1.2, .7, 4)), M('#B5452F')); rf.position.y = 2.35; rf.rotation.y = Math.PI / 4; g.add(rf);
    }
    return g;
  }
  function addDeco(z, side, zone) {
    const b = B(), r = Math.random();
    let g, x;
    if (zone === 'mid') {
      g = r < .3 ? flowerPatch(b) : r < .55 ? grassClump(b) : r < .72 ? pebbles(b) : r < .86 ? mushrooms(b) : branch(b);
      x = K3.rnd(-RUN_FREE, RUN_FREE);
    } else if (zone === 'edge') {
      g = r < .2 ? bush(b) : r < .27 ? rockPile(b) : r < .36 ? flowerPatch(b) : r < .47 ? fence(b) : r < .55 ? lamp(b) : r < .59 ? signpost(b) : r < .63 ? farmProp(b) : b.kind === 'pine' ? treePine(b, K3.rnd(.9, 1.5)) : treeRound(b, K3.rnd(.9, 1.6));
      x = side * K3.rnd(RUN_FREE + 2.5, 34);
      if (g.userData.face || g.userData.rot !== undefined) x = side * K3.rnd(RUN_FREE + 1.6, RUN_FREE + 5);
    } else {
      g = r < .1 ? rockPile(b) : r < .2 ? windmill(b) : r < .32 ? cottage(b) : r < .38 ? farmProp(b) : b.kind === 'pine' ? treePine(b, K3.rnd(1.2, 2)) : treeRound(b, K3.rnd(1.2, 2));
      x = side * K3.rnd(34, 80);
    }
    g.position.set(x, gy(x, z) - .05, z);
    g.rotation.y = g.userData.face ? (side > 0 ? Math.PI : 0) : g.userData.rot !== undefined ? g.userData.rot : Math.random() * 6;
    world.add(g);
    decos.push({ g, z, side, zone });
  }

  /* ---------- القبة السماوية: ألوانها تتحول بنعومة بين الطبائع ---------- */
  function makeSky() {
    const geo = new THREE.SphereGeometry(240, 24, 16);
    const cols = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
    m.userData.top = new THREE.Color(); m.userData.bot = new THREE.Color();
    m.renderOrder = -10;
    return m;
  }
  function paintSky(k) {
    const top = sky.userData.top, bot = sky.userData.bot, b = B();
    top.lerp(new THREE.Color(b.sky[0]), k); bot.lerp(new THREE.Color(b.sky[1]), k);
    const pos = sky.geometry.attributes.position, c = sky.geometry.attributes.color, tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const h = Math.max(0, Math.min(1, pos.getY(i) / 120 + .08));
      tmp.copy(bot).lerp(top, Math.pow(h, .7));
      c.setXYZ(i, tmp.r, tmp.g, tmp.b);
    }
    c.needsUpdate = true;
    if (scene.fog) scene.fog.color.copy(bot);
    gc1.lerp(new THREE.Color(b.ground), k); gc2.lerp(new THREE.Color(b.ground2), k);
    if (petals) petals.material.color.lerp(new THREE.Color(b.fx), k);
  }
  function grassTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 70; i++) { const x = K3.rnd(0, 512), y = K3.rnd(0, 512), r = K3.rnd(20, 80), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(0,0,0,.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.lineCap = 'round';
    for (let i = 0; i < 2600; i++) { const x = K3.rnd(0, 512), y = K3.rnd(0, 512), h = K3.rnd(5, 12); g.strokeStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${K3.rnd(.08, .25)})`; g.lineWidth = K3.rnd(1, 2.4); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + K3.rnd(-3, 3), y - h / 2, x + K3.rnd(-4, 4), y - h); g.stroke(); }
    const t = K3.texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function dirtTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${K3.rnd(.04, .16)})`; g.beginPath(); g.ellipse(K3.rnd(0, 256), K3.rnd(0, 256), K3.rnd(1, 5), K3.rnd(1, 3), K3.rnd(0, 3), 0, 7); g.fill(); }
    /* آثار أقدام وخطوط على الممر */
    g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 6;
    for (let x of [70, 186]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    const t = K3.texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function setBiome(i, announce) {
    biome = RUN_BIOMES[i % RUN_BIOMES.length];
    nextBiome = i + 1;
    biomeAt = P.dist + 650;
    if (announce) { bName.textContent = biome.name; bName.classList.add('on'); clearTimeout(S._bn); S._bn = setTimeout(() => bName.classList.remove('on'), 1800); }
  }

  S.onTheme = th => {
    world = new THREE.Group();
    S.env.add(world);
    items.length = decos.length = shots.length = orbs.length = parts.length = ghosts.length = 0;
    lines = [];
    const start = RUN_BIOMES.findIndex(b => b.id === (RUN_START[Play.cfg.theme] || 'meadow'));
    setBiome(Math.max(0, start), false);
    sky = makeSky(); S.env.add(sky);
    /* أرض مفتوحة بلا ممر: شبكة تتشكل تلالًا ووديانًا وتتحرك مع الجري، بألوان متبقعة */
    groundTex = grassTexture(); groundTex.repeat.set(36, 34);
    groundMat = new THREE.MeshLambertMaterial({ color: '#FFFFFF', map: groundTex, vertexColors: true });
    groundGeo = new THREE.PlaneGeometry(220, 300, 72, 100);
    groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(0, 0, -130);
    groundGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(groundGeo.attributes.position.count * 3), 3));
    S.env.add(new THREE.Mesh(groundGeo, groundMat));
    gc1.set(biome.ground); gc2.set(biome.ground2);
    shapeGround();
    sky.userData.top.set(biome.sky[0]); sky.userData.bot.set(biome.sky[1]);
    paintSky(1);
    K3.horizon(S, K3.THEMES.garden, { radius: 150, y: 4 });
    for (let z = 8; z > -RUN_FAR; z -= 5) {
      addDeco(z + K3.rnd(-2, 2), -1, 'edge'); addDeco(z + K3.rnd(-2, 2), 1, 'edge');
      if (Math.random() < .6) addDeco(z + K3.rnd(-2, 2), Math.random() < .5 ? -1 : 1, 'far');
      addDeco(z + K3.rnd(-2, 2), 0, 'mid'); if (Math.random() < .5) addDeco(z + K3.rnd(-2, 2), 0, 'mid');
      if (Math.random() < .35) addDeco(z + K3.rnd(-2, 2), Math.random() < .5 ? -1 : 1, 'edge');
      if (Math.random() < .35) addDeco(z + K3.rnd(-2, 2), Math.random() < .5 ? -1 : 1, 'far');
    }

    /* البطل */
    man = hero(); man.scale.setScalar(MAN_S); world.add(man);
    shield = makeShield(); world.add(shield.g);
    shadow = new THREE.Mesh(new THREE.CircleGeometry(.5, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .25, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; world.add(shadow);
    /* دائرة ضبابية حول الساقين عند السرعة الجنونية (كدوّامة الأقدام) */
    legsBlur = new THREE.Mesh(new THREE.RingGeometry(.15 * MAN_K, .62 * MAN_K, 32), new THREE.MeshBasicMaterial({ color: '#202028', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    legsBlur.rotation.y = Math.PI / 2; world.add(legsBlur);
    /* صور متلاشية خلف البطل */
    for (let i = 0; i < 6; i++) {
      const gm = new THREE.MeshBasicMaterial({ color: '#4FC3F7', transparent: true, opacity: 0, depthWrite: false });
      const gh = hero(gm); gh.visible = false; world.add(gh);
      ghosts.push({ g: gh, m: gm, life: 0, nodes: [] });
    }
    ghosts.forEach(gh => gh.g.traverse(n => gh.nodes.push(n)));
    S.manNodes = []; man.traverse(n => S.manNodes.push(n));
    scarf = makeScarf();
    /* خطوط السرعة والمتطايرات تتبع ارتفاع البطل فوق التلال */
    lineG = new THREE.Group(); S.env.add(lineG);
    for (let i = 0; i < 46; i++) {
      const l = new THREE.Mesh(G('line', () => new THREE.BoxGeometry(.03, .03, 1)), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false }));
      resetLine(l, true); lineG.add(l); lines.push(l);
    }
    /* ما يتطاير في الهواء: بتلات أو أوراق أو ثلج أو لقاح */
    const n = 160, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([K3.rnd(-25, 25), K3.rnd(0, 12), K3.rnd(-80, 8)], i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    petals = new THREE.Points(geo, new THREE.PointsMaterial({ color: biome.fx, size: .28, map: K3.dotTex(), transparent: true, depthWrite: false }));
    lineG.add(petals);
    S.lastRingX = 0; S.lastRowZ = -40;
    if (S.q && !S.answered) fillRows();
  };
  /* تشكيل الأرض: كل رأس يأخذ ارتفاعه ولونه من موضعه الحقيقي على الطريق */
  function shapeGround() {
    const p = groundGeo.attributes.position, c = groundGeo.attributes.color, t = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), w = P.dist - z, h = runH(x, w);
      p.setY(i, h);
      const n = .5 + .5 * Math.sin(x * .19 + w * .13) * Math.sin(w * .071 - x * .11 + 1.3);
      t.copy(gc1).lerp(gc2, n * .85);
      const lift = Math.min(.12, Math.max(-.08, (h - 2) * .012));
      c.setXYZ(i, Math.min(1, t.r + lift), Math.min(1, t.g + lift), Math.min(1, t.b + lift));
    }
    p.needsUpdate = true; c.needsUpdate = true;
    groundGeo.computeVertexNormals();
  }
  function resetLine(l, any) {
    const a = Math.random() * Math.PI * 2, r = K3.rnd(2.5, 7);
    l.position.set(Math.cos(a) * r * 1.4, 2.4 + Math.sin(a) * r * .7, any ? K3.rnd(-40, 6) : -40);
    l.scale.z = K3.rnd(2, 6);
  }

  /* ---------- حلقات الإجابات ---------- */
  function ring(a) {
    const g = new THREE.Group();
    const gold = new THREE.MeshPhongMaterial({ color: '#FFC83D', emissive: new THREE.Color('#7A4A00'), shininess: 100, specular: new THREE.Color('#FFFFFF') });
    const tor = new THREE.Mesh(G('ring', () => new THREE.TorusGeometry(RING_R, .2, 14, 48)), gold);
    g.add(tor);
    const inner = new THREE.Mesh(G('ringin', () => new THREE.TorusGeometry(RING_R - .28, .06, 8, 48)), M('#FFF3B0', { emissive: new THREE.Color('#806000') }));
    g.add(inner);
    const glow = sprite('#FFE07A', RING_R * 2.9, .35, true); g.add(glow);
    /* لافتة كبيرة واضحة من بعيد، على عمودين ذهبيين فوق الحلقة */
    const plate = K3.plate(a.t, 6.4, 1.9, { px: 110 });
    plate.position.y = RING_R + 1.75; g.add(plate);
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(G('post', () => new THREE.CylinderGeometry(.07, .07, 1, 6)), M('#B88A1E'));
      post.position.set(s * 1.4, RING_R + .45, -.02); post.scale.y = .9; g.add(post);
    }
    g.userData = { a, tor, glow, plate };
    return g;
  }
  /* كل صف حلقة واحدة في موضع عشوائي بعيد عن السابقة (كبوابات التزلج) */
  function spawnRow(z) {
    if (!S.queue || S.queue.q !== S.q || !S.queue.list.length) S.queue = { q: S.q, list: shuffle(mixAnswers(S.q, Infinity, S.collected)) };
    S.queue.list = S.queue.list.filter(a => !S.collected.includes(a.t));
    if (!S.queue.list.length) S.queue.list = shuffle(mixAnswers(S.q, Infinity, S.collected));
    const a = S.queue.list.shift();
    const xs = [-10, -5, 0, 5, 10].filter(x => Math.abs(x - S.lastRingX) >= 5);
    const x = xs[Math.floor(Math.random() * xs.length)] + K3.rnd(-1, 1);
    S.lastRingX = x; S.lastRowZ = z;
    const row = { kind: 'row', z, x, q: S.q, rings: [], done: false, g: new THREE.Group() };
    const r = ring(a), high = Math.random() < .3;
    r.position.set(x, (high ? K3.rnd(5.6, 6.6) : RING_R + .25), 0);
    r.userData.high = high;
    if (high) {
      /* حلقة عالية: أمامها نابض أصفر يرمي البطل إليها */
      const spring = springPad(); spring.position.set(x, gy(x, z + 14), z + 14); world.add(spring);
      items.push({ kind: 'spring', g: spring, z: z + 14, x, done: false, parent: row });
    }
    row.g.add(r); row.rings.push(r);
    row.g.position.set(0, gy(x, z), z);
    world.add(row.g);
    items.push(row);
    /* بين الصفوف: روبوت، ولوح دفع، وجذع يُقفز فوقه */
    if (Math.random() < .7) spawnRobot(z + K3.rnd(24, 34));
    if (Math.random() < .55) { const px = K3.rnd(-RUN_W, RUN_W), pz = z + K3.rnd(36, 46), pad = boostPad(); place(pad, px, pz, .04); items.push({ kind: 'pad', g: pad, z: pz, x: px, done: false }); }
    if (Math.random() < .5) { const lx = K3.rnd(-RUN_W, RUN_W), lz = z + K3.rnd(16, 22), log = logBar(); place(log, lx, lz, 0); items.push({ kind: 'log', g: log, z: lz, x: lx, done: false }); }
  }
  /* يضع الشيء على الأرض ويميله مع انحدارها */
  function place(g, x, z, lift) {
    g.position.set(x, gy(x, z) + lift, z);
    g.rotation.x = Math.atan2(gy(x, z - 1) - gy(x, z + 1), 2);
    g.rotation.z = Math.atan2(gy(x + 1, z) - gy(x - 1, z), 2);
    world.add(g);
  }
  /* ثلاث حلقات أمام البطل دائمًا، على مسافات متفاوتة */
  function fillRows() {
    if (!S.q || S.answered || Play.roundDone) return;
    let ahead = items.filter(it => it.kind === 'row' && !it.done && !it.dead && it.q === S.q);
    while (ahead.length < 3) {
      const last = ahead.reduce((m, it) => Math.min(m, it.z), 0);
      spawnRow(Math.min(-85, (ahead.length ? last : -30) - K3.rnd(55, 75)));
      ahead = items.filter(it => it.kind === 'row' && !it.done && !it.dead && it.q === S.q);
    }
  }
  function springPad() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(G('spb', () => new THREE.CylinderGeometry(.9, 1, .18, 20)), M('#5A5F6A'));
    base.position.y = .09; g.add(base);
    for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(G('spc', () => new THREE.TorusGeometry(.55, .06, 6, 20)), M('#C0C6D0')); c.rotation.x = Math.PI / 2; c.position.y = .25 + i * .12; g.add(c); }
    const top = new THREE.Mesh(G('spt', () => new THREE.CylinderGeometry(.85, .85, .14, 20)), M('#FFC83D', { emissive: new THREE.Color('#5A3A00') }));
    top.position.y = .78; g.add(top);
    g.userData.top = top;
    return g;
  }
  function boostPad() {
    const g = new THREE.Group();
    const base = new THREE.Mesh(G('bpb', () => new THREE.PlaneGeometry(2.2, 3.4)), new THREE.MeshBasicMaterial({ color: '#0B3A5A', transparent: true, opacity: .85 }));
    base.rotation.x = -Math.PI / 2; g.add(base);
    const ch = [];
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Shape(); s.moveTo(-.8, 0); s.lineTo(0, -.55); s.lineTo(.8, 0); s.lineTo(.8, .3); s.lineTo(0, -.25); s.lineTo(-.8, .3); s.closePath();
      const m = new THREE.Mesh(G('chev', () => new THREE.ShapeGeometry(s)), new THREE.MeshBasicMaterial({ color: '#4FE3FF', transparent: true }));
      m.rotation.x = -Math.PI / 2; m.position.set(0, .02, .9 - i * .9); g.add(m); ch.push(m);
    }
    g.userData.ch = ch;
    return g;
  }
  function logBar() {
    const g = new THREE.Group();
    const t = new THREE.Mesh(G('log', () => new THREE.CylinderGeometry(.32, .36, 4.4, 12)), M('#8A5A30'));
    t.rotation.z = Math.PI / 2; t.position.y = .34; g.add(t);
    for (const ex of [-2.2, 2.2]) { const e = new THREE.Mesh(G('logend', () => new THREE.CircleGeometry(.33, 12)), M('#D9B98A')); e.position.set(ex, .34, 0); e.rotation.y = ex > 0 ? Math.PI / 2 : -Math.PI / 2; g.add(e); }
    const moss = new THREE.Mesh(G('moss', () => new THREE.BoxGeometry(2.6, .08, .4)), M('#5FA052')); moss.position.y = .68; g.add(moss);
    return g;
  }

  /* ---------- الروبوتات ---------- */
  function robotMesh() {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const metal = new THREE.MeshPhongMaterial({ color: '#9AA4B4', shininess: 70, specular: new THREE.Color('#FFFFFF') });
    const dark = M('#3A4150');
    const torso = new THREE.Mesh(G('rbt', () => new THREE.BoxGeometry(1.1, 1, .8)), metal); torso.position.y = 1.4; body.add(torso);
    const panel = new THREE.Mesh(G('rbp', () => new THREE.BoxGeometry(.6, .4, .05)), dark); panel.position.set(0, 1.4, .42); body.add(panel);
    const light = new THREE.Mesh(G('rbl', () => new THREE.CircleGeometry(.09, 12)), new THREE.MeshBasicMaterial({ color: '#7DF9FF' })); light.position.set(0, 1.4, .45); body.add(light);
    const head = new THREE.Mesh(G('rbh', () => new THREE.SphereGeometry(.42, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2)), metal); head.position.y = 1.9; body.add(head);
    const visor = new THREE.Mesh(G('rbv', () => new THREE.BoxGeometry(.6, .14, .1)), dark); visor.position.set(0, 2.06, .34); body.add(visor);
    const eye = new THREE.Mesh(G('rbe', () => new THREE.SphereGeometry(.07, 10, 8)), new THREE.MeshBasicMaterial({ color: '#FF3B30' })); eye.position.set(0, 2.06, .4); body.add(eye);
    const eg = sprite('#FF5A4E', .6, .8, true); eg.position.copy(eye.position); body.add(eg);
    const ant = new THREE.Mesh(G('rba', () => new THREE.CylinderGeometry(.02, .02, .4, 5)), dark); ant.position.y = 2.5; body.add(ant);
    const tip = new THREE.Mesh(G('rbtip', () => new THREE.SphereGeometry(.06, 8, 6)), new THREE.MeshBasicMaterial({ color: '#FFD54F' })); tip.position.y = 2.72; body.add(tip);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(G('rbarm', () => new THREE.CylinderGeometry(.13, .13, .7, 10)), metal); arm.rotation.x = Math.PI / 2; arm.position.set(s * .72, 1.35, .25); body.add(arm);
      const muzzle = new THREE.Mesh(G('rbm', () => new THREE.CylinderGeometry(.09, .09, .1, 10)), dark); muzzle.rotation.x = Math.PI / 2; muzzle.position.set(s * .72, 1.35, .62); body.add(muzzle);
    }
    const thr = new THREE.Mesh(G('rbthr', () => new THREE.ConeGeometry(.35, .5, 12)), dark); thr.rotation.x = Math.PI; thr.position.y = .7; body.add(thr);
    const flame = sprite('#4FC3F7', 1.1, .8, true); flame.position.y = .35; body.add(flame);
    g.userData = { body, tip, flame, eye: eg };
    return g;
  }
  function spawnRobot(z) {
    const g = robotMesh(), x = K3.rnd(-RUN_W, RUN_W);
    g.position.set(x, gy(x, z), z);
    world.add(g);
    items.push({ kind: 'robot', g, z, x, hp: 1, cd: K3.rnd(.6, 1.4), t: Math.random() * 6, dead: false });
  }

  /* ---------- الطلقات والانفجارات ---------- */
  function fire() {
    if (!S.started || Play.finished || P.fireCd > 0) return;
    P.fireCd = .2;
    const m = sprite('#7DF9FF', .9, 1, true);
    const core = sprite('#FFFFFF', .4, 1, true); m.add(core);
    m.position.set(P.x + .25 * MAN_K, manY + 1.26 * MAN_S, -.5);
    world.add(m);
    shots.push({ m, vx: 0, vy: 0, life: 1.4 });
    FX.play('shoot');
  }
  function explode(at) {
    FX.play('pop');
    shake = Math.max(shake, .12);
    /* انفجار هادئ جميل: توهج دافئ يتسع ببطء، حلقتان من نور، نجيمات ملونة تطفو وتتساقط برفق،
       قطع معدنية قليلة ترتد بلطف، وغيمة بيضاء ناعمة تذوب في الهواء */
    const flash = sprite('#FFD9A0', 1, 1, true); flash.position.copy(at); world.add(flash);
    parts.push({ m: flash, kind: 'flash', life: .9, max: .9 });
    const core = sprite('#FFFFFF', 1, 1, true); core.position.copy(at); world.add(core);
    parts.push({ m: core, kind: 'core', life: .45, max: .45 });
    ['#FFE6A8', '#A8E6FF'].forEach((c, k) => {
      const sw = new THREE.Mesh(G('shock', () => new THREE.RingGeometry(.85, 1, 48)), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      sw.position.copy(at); sw.rotation.set(k ? 0 : -Math.PI / 2, 0, 0); world.add(sw);
      parts.push({ m: sw, kind: 'shock', life: 1 + k * .2, max: 1 + k * .2 });
    });
    const pal = ['#FFD54F', '#FF8A65', '#F48FB1', '#81D4FA', '#A5D6A7', '#CE93D8', '#FFFFFF'];
    for (let i = 0; i < 34; i++) {
      const s = sprite(pal[i % pal.length], K3.rnd(.28, .5), 1, true); s.position.copy(at); world.add(s);
      const a = Math.random() * Math.PI * 2, e = K3.rnd(-.3, 1), sp = K3.rnd(3, 6.5);
      parts.push({ m: s, kind: 'star', life: K3.rnd(1.4, 2.2), max: 2.2, ph: Math.random() * 6, v: new THREE.Vector3(Math.cos(a) * sp * Math.cos(e), Math.sin(e) * sp + 2, Math.sin(a) * sp * Math.cos(e)) });
    }
    for (let i = 0; i < 7; i++) {
      const d = new THREE.Mesh(G('deb', () => new THREE.DodecahedronGeometry(.12, 0)), M(i % 3 ? '#B7C0CE' : '#4A5262', { flatShading: true }));
      d.position.copy(at); d.scale.setScalar(K3.rnd(.7, 1.3)); world.add(d);
      parts.push({ m: d, kind: 'deb', life: K3.rnd(1.2, 1.8), max: 1.8, floor: at.y - 1.6, v: new THREE.Vector3(K3.rnd(-3.5, 3.5), K3.rnd(3, 6), K3.rnd(-3.5, 2)), r: new THREE.Vector3(K3.rnd(-4, 4), K3.rnd(-4, 4), 0) });
    }
    for (let i = 0; i < 9; i++) {
      const s = sprite(i % 2 ? '#FFFFFF' : '#F3ECE4', 1.3, .5); s.position.copy(at).add(new THREE.Vector3(K3.rnd(-.7, .7), K3.rnd(-.3, .5), K3.rnd(-.7, .7))); world.add(s);
      parts.push({ m: s, kind: 'smoke', life: K3.rnd(1.6, 2.4), max: 2.4, v: new THREE.Vector3(K3.rnd(-.9, .9), K3.rnd(.5, 1.4), K3.rnd(-.9, .9)) });
    }
  }
  function puff(x, y, z, c, s = .5) {
    const m = sprite(c, s, .6); m.position.set(x, gy(x, z) + y, z); world.add(m);
    parts.push({ m, kind: 'dust', life: .6, max: .6, v: new THREE.Vector3(K3.rnd(-.6, .6), K3.rnd(.4, 1.2), K3.rnd(.5, 2)) });
  }

  /* ---------- التحكم ---------- */
  function jump() {
    if (!S.started || Play.finished) return;
    if (P.y <= .01 && P.vy <= 0) { P.vy = 13.5; P.jumps = 1; FX.play('tick'); for (let i = 0; i < 6; i++) puff(P.x, .2, .3, B().ground2, .7); }
    else if (P.jumps === 1) { P.vy = 12.5; P.jumps = 2; P.flip = 1; FX.play('pop'); }
  }
  K3.controls(S, { hold: joy.hold });
  const onKey = e => {
    if (!S.wrap.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (e.repeat || !S.started) return;
    if (e.code === 'Space') jump();
    if (e.code === 'KeyF' || e.code === 'KeyJ' || e.code === 'Enter' || e.code === 'KeyX') { e.preventDefault(); fire(); }
  };
  document.addEventListener('keydown', onKey);

  /* ---------- الإجابة ---------- */
  function passRow(row) {
    row.done = true;
    if (row.q !== S.q || S.answered || Play.roundDone) return;
    const cy = manY + 1.1;
    const r = row.rings.find(g => Math.abs(g.position.x - P.x) < RING_R - .1 && Math.abs(row.g.position.y + g.position.y - cy) < RING_R + .1);
    if (!r) return;
    const a = r.userData.a, wp = new THREE.Vector3(r.position.x, r.position.y + RING_R + 1.7, 0);
    row.g.localToWorld(wp);
    if (a.ok) {
      K3.tint(r, '#4CAF50', .6);
      r.userData.win = 1;
      P.boost = 2.2; FX.play('good');
      S.collected.push(a.t);
      Play.right(a.t); if (S.paint) S.paint(S.collected.length);
      if (S.collected.length < S.need) { K3.burstAt(S, wp, true, '✓'); return; }
      S.answered = true;
      K3.burstAt(S, wp, true, S.missed ? '✓' : '+١');
      FX.play('ok');
      Play.finish(S.missed ? 0 : 1, { delay: 1100 });
    } else {
      K3.tint(r, '#C0392B', .7);
      r.userData.broken = 1;
      S.missed = true;
      P.v *= .55;
      K3.burstAt(S, wp, false);
      FX.play('bad');
      Play.mistake(a.t);
    }
  }
  S.setQuestion = q => {
    S.q = q; S.collected = []; S.missed = false; S.answered = false;
    S.need = needAll(q) ? answersOf(q).length : 1;
    if (!world) return;
    items.filter(it => it.kind === 'row' && !it.done).forEach(it => { world.remove(it.g); it.dead = true; });
    items.filter(it => it.kind === 'spring' && it.parent && it.parent.dead).forEach(it => { world.remove(it.g); it.dead = true; });
    S.lastRingX = P.x;
    fillRows();
  };

  let shake = 0, ghostT = 0, manY = 0, camY = 3;
  const tmpV = new THREE.Vector3();

  S.onFrame = dt => {
    if (!world) return;
    const live = S.started && !Play.finished;
    const inp = live ? joy.read() : { x: 0, z: 0 };
    /* السرعة: أعلى يجري، أسفل يكبح حتى التوقف، وبلا ضغط يتباطأ وحده */
    const wantRun = -inp.z;
    P.boost = Math.max(0, P.boost - dt); P.stagger = Math.max(0, P.stagger - dt); P.fireCd = Math.max(0, P.fireCd - dt); P.hitFlash = Math.max(0, P.hitFlash - dt);
    const top = (P.boost > 0 ? RUN_BOOST : RUN_MAX) * (P.stagger > 0 ? .5 : 1);
    if (!live) P.v = Math.max(0, P.v - 30 * dt);
    else if (P.boost > 0) P.v += (top - P.v) * Math.min(1, dt * 3);
    else if (wantRun > .2) P.v = Math.min(top, P.v + (P.v < 20 ? 34 : 16) * wantRun * dt);
    else if (wantRun < -.2) P.v = Math.max(0, P.v - 60 * dt);
    else P.v = Math.max(0, P.v - (P.y > .05 ? 2 : 12) * dt);
    if (P.v > top) P.v = Math.max(top, P.v - 25 * dt);
    const v = P.v;
    P.dist += v * dt;
    /* يمين ويسار */
    P.vx += (inp.x * (11 + v * .16) - P.vx) * Math.min(1, dt * 7);
    P.x = Math.max(-RUN_FREE, Math.min(RUN_FREE, P.x + P.vx * dt));
    /* صعود التلال يبطئ قليلًا، والنزول يسرّع */
    const slope = (runH(P.x, P.dist + 1.5) - runH(P.x, P.dist - 1.5)) / 3;
    if (P.y < .05 && P.boost <= 0) P.v = Math.max(0, P.v - slope * 14 * dt);
    /* القفز والطيران الانسيابي */
    const holdJump = S.keys.Space || btnJump;
    if (P.y > 0 || P.vy > 0) {
      P.glide = holdJump && P.vy < 0;
      P.vy -= (P.glide ? 9 : 30) * dt;
      if (P.glide) P.vy = Math.max(P.vy, -2.2);
      P.y = Math.max(0, P.y + P.vy * dt);
      if (P.y === 0) { P.land = Math.min(1, .45 + Math.max(0, -P.vy) / 30); P.vy = 0; P.jumps = 0; P.glide = false; for (let i = 0; i < 5; i++) puff(P.x, .1, .2, B().ground2, .8); }
    }
    P.flip = Math.max(0, P.flip - dt * 1.6);
    P.land = Math.max(0, P.land - dt * 3.2);
    if (dt > 0) { P.accS += ((P.v - P.lastV) / dt - P.accS) * Math.min(1, dt * 6); P.lastV = P.v; }
    P.side += (Math.max(-1, Math.min(1, P.vx / 11)) - P.side) * Math.min(1, dt * 8);
    const braking = live && wantRun < -.2 && P.v > 6 && P.y < .05;
    P.brake += ((braking ? 1 : 0) - P.brake) * Math.min(1, dt * (braking ? 9 : 5));
    /* تبدل الطبيعة */
    if (P.dist > biomeAt) setBiome(nextBiome, true);
    paintSky(Math.min(1, dt * 1.2));
    /* البطل */
    P.phase += dt * Math.min(24, 3 + v * .42);
    if (man) {
      const g0 = runH(P.x, P.dist);
      manY = g0 + P.y;
      man.position.set(P.x, manY, 0);
      man.rotation.z = -P.vx * .025;
      man.rotation.y = -P.side * (.12 + Math.min(1, P.v / 30) * .18);
      man.rotation.x += (-slope * .5 * (P.y < .05 ? 1 : 0) - man.rotation.x) * Math.min(1, dt * 6);
      pose(man.userData.J, S.t);
      rollPose(man.userData.J, dt, v);
      man.userData.J.hips.rotation.x = P.flip > 0 ? -(1 - P.flip) * Math.PI * 2 : 0;
      updateScarf(dt, S.t);
      if (P.brake > .4 && P.v > 6 && Math.random() < .6) puff(P.x + K3.rnd(-.25, .25), .08, -.2, B().ground2, .9);
      man.visible = !(P.hitFlash > 0 && Math.floor(S.t * 20) % 2);
      shadow.position.set(P.x, g0 + .06, 0); shadow.scale.setScalar(MAN_K * (1 - Math.min(.7, P.y / 8)));
      updateShield(dt, v);
      const blur = Math.max(0, Math.min(.55, (v - 38) / 30)) * (P.y < .05 ? 1 : 0);
      legsBlur.material.opacity = blur; legsBlur.position.set(P.x, manY + .52 * MAN_K, 0); legsBlur.rotation.x += dt * 30;
      /* صور متلاشية عند السرعة العالية أو الدفعة */
      ghostT -= dt;
      if ((v > 44 || P.boost > 0) && ghostT <= 0) {
        ghostT = .045;
        const gh = ghosts.reduce((a, b) => (a.life < b.life ? a : b));
        gh.life = 1; gh.g.visible = true;
        gh.nodes.forEach((n, i) => { const s = S.manNodes[i]; n.position.copy(s.position); n.rotation.copy(s.rotation); n.scale.copy(s.scale); n.visible = s.visible; });
        gh.m.color.set(P.boost > 0 ? '#7DF9FF' : '#30303A');
      }
      ghosts.forEach(gh => { if (gh.life <= 0) { gh.g.visible = false; return; } gh.life -= dt * 6; gh.g.position.z += v * dt * .5; gh.m.opacity = Math.max(0, gh.life) * .2; });
      if (v > 4 && P.y < .05 && Math.random() < v / 60) puff(P.x + K3.rnd(-.2, .2), .1, .3, B().ground2, .5 + v / 80);
    }
    /* الأرض والممر */
    groundTex.offset.y += v * dt / (300 / 34);
    shapeGround();
    /* الزينة: ما يتجاوز البطل يُعاد بناؤه بعيدًا بطبيعة اللحظة */
    for (let i = decos.length - 1; i >= 0; i--) {
      const d = decos[i];
      d.z += v * dt; d.g.position.z = d.z;
      if (d.g.userData.tick) d.g.userData.tick(dt, S.t);
      if (d.z > 14) { world.remove(d.g); decos.splice(i, 1); addDeco(d.z - RUN_FAR - 14, d.side, d.zone); }
    }
    /* ما يتطاير */
    if (petals) {
      const pos = petals.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        let z = pos.getZ(i) + (v * .9 + 2) * dt, y = pos.getY(i) - dt * (B().id === 'winter' ? 1.4 : .6);
        if (z > 8 || y < -2) { z = K3.rnd(-90, -20); y = K3.rnd(2, 12); pos.setX(i, K3.rnd(-30, 30)); }
        pos.setXYZ(i, pos.getX(i) + Math.sin(S.t + i) * dt * .5, y, z);
      }
      pos.needsUpdate = true;
    }
    /* خطوط السرعة */
    const lineK = Math.max(0, Math.min(1, (v - 22) / 30)) + (P.boost > 0 ? .4 : 0);
    lineG.position.y += (manY - lineG.position.y) * Math.min(1, dt * 4);
    lines.forEach(l => { l.position.z += v * 2.2 * dt + 1 * dt; l.material.opacity = lineK * .5; if (l.position.z > 8) resetLine(l); });
    /* العناصر */
    let farthest = 0;
    items.forEach(it => {
      if (it.dead) return;
      it.z += v * dt; it.g.position.z = it.z;
      farthest = Math.min(farthest, it.z);
      if (it.kind === 'row') {
        it.rings.forEach(r => {
          const u = r.userData;
          u.tor.rotation.z += dt * 1.5; u.glow.material.opacity = .25 + Math.sin(S.t * 4) * .1;
          /* اللافتة البعيدة تكبر لتُقرأ من بعيد، وتعود لحجمها كلما اقترب البطل */
          const ps = Math.max(1, Math.min(2.3, 1 + (-it.z - 25) / 50));
          u.plate.scale.setScalar(ps); u.plate.position.y = RING_R + .8 + .95 * ps;
          if (u.broken) { r.scale.multiplyScalar(1 - dt * 2.5); r.rotation.y += dt * 6; }
          if (u.win) { r.position.y += dt * 3; if (r.scale.x < 1.5) r.scale.multiplyScalar(1 + dt * .8); else r.visible = false; }
        });
        if (!it.done && it.z >= 0) passRow(it);
      } else if (it.kind === 'robot') {
        const u = it.g.userData;
        it.t += dt;
        u.body.position.y = .5 + Math.sin(it.t * 3) * .25;
        u.body.rotation.y = Math.atan2(P.x - it.x, -it.z) * .6;
        u.tip.material.color.set(Math.floor(it.t * 3) % 2 ? '#FFD54F' : '#FF7043');
        u.flame.scale.setScalar(.9 + Math.random() * .4);
        it.x += Math.sin(it.t * 1.3) * dt * 1.2; it.g.position.x = it.x; it.g.position.y = gy(it.x, it.z);
        /* يطلق على البطل حين يقترب (طلقات بطيئة يسهل تفاديها) */
        if (live && it.z > -55 && it.z < -10) {
          it.cd -= dt;
          if (it.cd <= 0) {
            it.cd = K3.rnd(1.3, 2);
            const o = sprite('#FF5A4E', .8, 1, true); o.add(sprite('#FFFFFF', .35, 1, true));
            o.position.set(it.x, it.g.position.y + u.body.position.y + 1.35, it.z);
            world.add(o);
            tmpV.set(P.x - it.x, manY + 1.2 - o.position.y, -it.z).normalize().multiplyScalar(14);
            orbs.push({ m: o, v: tmpV.clone(), life: 4 });
            FX.play('pop');
          }
        }
        if (it.z > -.8 && it.z < .8 && Math.abs(it.x - P.x) < 1 && P.y < 2.2 && !it.hit) { it.hit = true; hurt(); }
      } else if (it.kind === 'spring') {
        it.g.userData.top.position.y = .78 + Math.sin(S.t * 10) * .04;
        if (!it.done && it.z >= -.5) { it.done = true; if (Math.abs(it.x - P.x) < 1.3 && P.y < .6) { P.vy = 19; P.jumps = 1; FX.play('good'); it.g.userData.top.position.y = 1.2; } }
      } else if (it.kind === 'pad') {
        it.g.userData.ch.forEach((c, k) => { c.material.opacity = .4 + .6 * Math.max(0, Math.sin(S.t * 10 - k * 1.2)); });
        if (!it.done && it.z >= -1.5) { it.done = true; if (Math.abs(it.x - P.x) < 1.3 && P.y < .5) { P.boost = 1.6; FX.play('ok'); } }
      } else if (it.kind === 'log') {
        if (!it.done && it.z >= -.4) { it.done = true; if (Math.abs(it.x - P.x) < 2.4 && P.y < .55) hurt(); }
      }
    });
    /* طلقات البطل: تتجه قليلًا نحو أقرب روبوت أمامه (حتى تكون سهلة) */
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.life -= dt;
      const target = items.filter(it => it.kind === 'robot' && !it.dead && it.z < s.m.position.z && it.z > s.m.position.z - 60).sort((a, b) => b.z - a.z)[0];
      if (target) { s.vx += (Math.sign(target.x - s.m.position.x) * 14 - s.vx) * dt * 4; s.vy += ((target.g.position.y + target.g.userData.body.position.y + 1.4 - s.m.position.y) * 4 - s.vy) * dt * 4; }
      s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt;
      s.m.position.z += (-80 + v) * dt;
      s.m.material.opacity = Math.min(1, s.life * 3);
      let hit = false;
      items.forEach(it => {
        if (hit || it.kind !== 'robot' || it.dead) return;
        const by = it.g.position.y + it.g.userData.body.position.y + 1.4;
        if (Math.abs(it.x - s.m.position.x) < 1.1 && Math.abs(by - s.m.position.y) < 1.4 && Math.abs(it.z - s.m.position.z) < 1.4) {
          hit = true; it.dead = true; world.remove(it.g);
          explode(new THREE.Vector3(it.x, by, it.z));
        }
      });
      if (hit || s.life <= 0) { world.remove(s.m); shots.splice(i, 1); }
    }
    /* طلقات الروبوتات */
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i]; o.life -= dt;
      o.m.position.addScaledVector(o.v, dt); o.m.position.z += v * dt;
      o.m.scale.setScalar(.8 + Math.sin(S.t * 20) * .1);
      if (o.m.position.distanceTo(tmpV.set(P.x, manY + 1.2, 0)) < .75) { hurt(); o.life = 0; }
      if (o.life <= 0 || o.m.position.z > 10) { world.remove(o.m); orbs.splice(i, 1); }
    }
    /* المؤثرات */
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt;
      const k = Math.max(0, p.life / (p.max || 1));
      p.m.position.z += v * dt;
      switch (p.kind) {
        case 'flash': p.m.scale.setScalar(2 + (1 - k * k) * 6); p.m.material.opacity = k * k * .8; break;
        case 'core': p.m.scale.setScalar(1 + (1 - k) * 3); p.m.material.opacity = k; break;
        case 'shock': p.m.scale.setScalar(1 + (1 - k * k) * 5); p.m.material.opacity = k * .55; break;
        case 'star': p.v.multiplyScalar(1 - dt * 1.6); p.v.y -= 2.2 * dt; p.m.position.addScaledVector(p.v, dt); p.m.material.opacity = Math.min(1, k * 2) * (.65 + .35 * Math.sin(S.t * 14 + p.ph)); break;
        case 'deb': p.v.y -= 22 * dt; p.m.position.addScaledVector(p.v, dt); p.m.rotation.x += p.r.x * dt; p.m.rotation.y += p.r.y * dt; if (p.m.position.y < p.floor) { p.m.position.y = p.floor; p.v.y *= -.4; p.v.x *= .6; p.v.z *= .6; } if (k < .3) p.m.scale.multiplyScalar(1 - dt * 3); break;
        case 'smoke': p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(1.2 + (1 - k) * 3.6); p.m.material.opacity = k * k * .45; break;
        case 'spark': p.v.y -= 14 * dt; p.m.position.addScaledVector(p.v, dt); p.m.material.opacity = k; break;
        case 'dust': p.m.position.addScaledVector(p.v, dt); p.m.scale.setScalar(.5 + (1 - k) * 1.4); p.m.material.opacity = k * .45; break;
      }
      if (p.life <= 0) { world.remove(p.m); parts.splice(i, 1); }
    }
    for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.dead || it.z > 16) { if (!it.dead || it.kind === 'row') world.remove(it.g); items.splice(i, 1); } }
    if (live) fillRows();
    /* الكاميرا: تتبع البطل، تتسع زاويتها مع السرعة، وترتجف قليلًا عند السرعة القصوى والانفجارات */
    shake = Math.max(0, shake - dt * 1.5);
    const sp = Math.max(0, (v - 40) / 40) * .06 + shake * .25;
    camera.fov += ((60 + Math.min(16, v * .25) + (P.boost > 0 ? 5 : 0)) - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
    camera.position.x += (P.x * .8 - camera.position.x) * Math.min(1, dt * 5) + K3.rnd(-sp, sp);
    camera.position.z = 5.1 - Math.min(.8, v * .014);
    const gBase = Math.max(runH(P.x, P.dist), runH(camera.position.x, P.dist - camera.position.z) + .4);
    camY += (gBase + 2.9 + P.y * .55 - camY) * Math.min(1, dt * 4);
    camera.position.y = camY + K3.rnd(-sp, sp);
    const ahead = runH(P.x, P.dist + 22);
    camera.lookAt(camera.position.x * .85, (manY - P.y * .6) * .55 + ahead * .45 + 1.5, -14);
    sky.position.set(camera.position.x, 0, camera.position.z);
    /* العدّاد */
    speedFill.style.width = Math.min(100, v / RUN_BOOST * 100) + '%';
    speedBar.classList.toggle('boost', P.boost > 0);
    kmh.textContent = toAr(Math.round(v * 3.6)) + ' كم/س';
  };
  function hurt() {
    if (P.hitFlash > 0) return;
    P.hitFlash = 1; P.stagger = 1.2; P.v *= .5; shake = Math.max(shake, .35);
    FX.play('nope');
  }
  S.size();
  return S;
}

Play.register({
  settings: ['lives', 'timer'],
  label: q => q.q,
  answer: q => answersOf(q).join('، '),
  round(q, i) {
    if (i === 0 || !RUN || !RUN.wrap.isConnected) {
      if (RUN) RUN.wrap.remove();
      RUN = runScene();
      Play.board.appendChild(RUN.wrap);
      RUN.size();
    }
    RUN.paint = needHead(q.q, needAll(q) ? answersOf(q).length : 1);
    qOver(RUN.wrap, RUN.paint.el);
    K3.fonts.then(() => RUN.setQuestion(q));
  },
});

/* سباق السيارات (ثلاثي الأبعاد) — قيادة حرة على طريق متعرّج: أعلى = بنزين، أسفل = فرامل ثم رجوع، يمين ويسار = مقود.
   مسافة (أو زر التيربو) = تيربو ثلاث ثوانٍ إن كان معك شحنة، والشحنات علب زرقاء على الطريق.
   على الطريق عوائق: أقماع، براميل، بقع زيت تُدوِّر السيارة، سيارات بطيئة تتجاوزها، ومنصات قفز.
   الإجابات بوابات تمتد على عرض الطريق، لكل فتحة إجابة: مرّ من فتحة الصحيحة.
   شكل السيارة يتبع قالب الشكل (فورمولا، رياضية، باغي، رالي، كلاسيكية، حوّامة…). */
'use strict';

let RACE = null;
const RW = 8;                 // نصف عرض الطريق
const SEG = 4;                // طول قطعة الطريق
const R_VIEW = 170;           // مدى الرؤية
const RAIL = 2.8;              // حاجز الحماية: السيارة لا تخرج أبعد منه، والزينة كلها خلفه
const R_MAX = 42, R_TURBO = 64, R_REV = -9;

/* مسار الطريق: منعطفات ناعمة متداخلة */
const roadX = d => 16 * Math.sin(d / 170) + 7 * Math.sin(d / 73 + 1.3) - 7 * Math.sin(1.3);
const roadSlope = d => (roadX(d + .5) - roadX(d - .5));

/* سيارة كل قالب */
const CAR_STYLE = {
  classic:  { style: 'formula', body: '#C62828', accent: '#F2C94C', num: '1' },
  night:    { style: 'sports', body: '#1C2350', accent: '#59C3F0', glow: '#59C3F0' },
  garden:   { style: 'buggy', body: '#3F9A3A', accent: '#F7C948', flowers: true },
  ice:      { style: 'rally', body: '#F4FAFF', accent: '#2D7FB8', lights: true },
  notebook: { style: 'sports', body: '#FFFFFF', accent: '#2B4C7E', sketch: true },
  ocean:    { style: 'buggy', body: '#0E9AA7', accent: '#F7C948', surf: true },
  space:    { style: 'hover', body: '#6E52C8', accent: '#B48CFF', glow: '#B48CFF' },
  autumn:   { style: 'vintage', body: '#C2621B', accent: '#F2DDBA' },
  summer:   { style: 'sports', body: '#F7B32B', accent: '#E8590C', open: true, surf: true },
  winter:   { style: 'rally', body: '#3B5BA9', accent: '#FFFFFF', skis: true },
};

function raceStyles() {
  if (document.getElementById('race3dCss')) return;
  const st = document.createElement('style');
  st.id = 'race3dCss';
  st.textContent = `
  .v3-hud { position: absolute; left: 12px; bottom: 12px; z-index: 3; display: flex; align-items: center; gap: 10px; pointer-events: none; direction: ltr; }
  .v3-gauge { position: relative; width: 92px; height: 92px; }
  .v3-gauge svg { width: 100%; height: 100%; }
  .v3-gauge b { position: absolute; inset: 0; display: grid; place-items: center; padding-top: 18px; font: 800 18px 'IBM Plex Sans Arabic', sans-serif; color: #fff; text-shadow: 0 2px 6px rgba(0,0,0,.6); }
  .v3-gauge small { position: absolute; left: 0; right: 0; bottom: 14px; text-align: center; font: 700 10px 'IBM Plex Sans Arabic', sans-serif; color: rgba(255,255,255,.9); }
  .v3-turbo { display: flex; gap: 5px; align-items: center; }
  .v3-turbo i { width: 22px; height: 30px; border-radius: 6px; background: rgba(0,0,0,.3); box-shadow: inset 0 0 0 2px rgba(255,255,255,.7); }
  .v3-turbo i.on { background: linear-gradient(#7DF9FF, #1E88E5); box-shadow: 0 0 10px #4FC3F7, inset 0 0 0 2px #fff; }
  .v3-turbo i.burn { background: linear-gradient(#FFF59D, #FF7043); box-shadow: 0 0 14px #FF8A3D, inset 0 0 0 2px #fff; }
  .v3-btns { position: absolute; right: 12px; bottom: 12px; z-index: 4; display: flex; gap: 10px; }
  .v3-btn { width: 66px; height: 66px; border-radius: 50%; border: 3px solid rgba(255,255,255,.9); background: rgba(30,136,229,.45); color: #fff; display: grid; place-items: center; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; font: 800 13px 'IBM Plex Sans Arabic', sans-serif; }
  .v3-btn svg { width: 30px; height: 30px; fill: currentColor; }
  .v3-btn.off { opacity: .45; }
  @media (hover: none) { .v3-hud { bottom: 92px; } }
  `;
  document.head.appendChild(st);
}

function raceScene() {
  raceStyles();
  const S = K3.create({ fov: 60, fogNear: 60, fogFar: R_VIEW, ratio: .6 });
  const { scene, camera } = S;
  const joy = K3.joystick(S);
  const C = S.C = { x: 0, h: 0, v: 0, y: 0, vy: 0, dist: 0, turbo: 0, charges: 1, spin: 0, bump: 0, steer: 0, off: false, wheel: 0 };
  S.q = null; S.collected = []; S.need = 1; S.missed = false; S.answered = false;
  const items = [], road = [], decos = [], parts = [];
  S.items = () => items;
  let car, carParts, groundTex, lines = [];
  const cache = {};
  const M = (c, o) => { const k = c + JSON.stringify(o || {}); return cache[k] || (cache[k] = K3.mat(c, o)); };
  const G = (k, f) => cache['g' + k] || (cache['g' + k] = f());
  const sprite = (c, s, o = 1, add = false) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.scale.set(s, s, 1); return m; };
  const shiny = (c, o = {}) => new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: new THREE.Color('#FFFFFF').multiplyScalar(.5), ...o });

  /* ---------- الواجهة ---------- */
  const hud = document.createElement('div'); hud.className = 'v3-hud';
  hud.innerHTML = `<div class="v3-gauge"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="rgba(0,0,0,.35)"/><path d="M18 74 A40 40 0 1 1 82 74" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="7" stroke-linecap="round"/><path class="arc" d="M18 74 A40 40 0 1 1 82 74" fill="none" stroke="#FFD54F" stroke-width="7" stroke-linecap="round" pathLength="100" stroke-dasharray="0 100"/></svg><b>٠</b><small>كم/س</small></div><div class="v3-turbo"><i></i><i></i><i></i></div>`;
  const btns = document.createElement('div'); btns.className = 'v3-btns';
  btns.innerHTML = '<button class="v3-btn" data-b="turbo" aria-label="تيربو"><svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg></button>';
  S.wrap.append(hud, btns);
  const arc = hud.querySelector('.arc'), spd = hud.querySelector('b'), pips = [...hud.querySelectorAll('.v3-turbo i')], tBtn = btns.querySelector('.v3-btn');
  btns.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!S.started) { S.begin(); return; } turbo(); });

  /* ---------- السيارة ---------- */
  function wheel(r = .42, w = .34, rim = '#D9DDE3') {
    const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
    const tire = new THREE.Mesh(G('tire' + r + w, () => new THREE.CylinderGeometry(r, r, w, 22)), M('#1A1A1E'));
    tire.rotation.z = Math.PI / 2; spin.add(tire);
    const hub = new THREE.Mesh(G('hub' + r + w, () => new THREE.CylinderGeometry(r * .62, r * .62, w + .02, 18)), shiny(rim));
    hub.rotation.z = Math.PI / 2; spin.add(hub);
    for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(G('spoke' + r, () => new THREE.BoxGeometry(w + .04, r * 1.1, .06)), M('#6B7280')); sp.rotation.x = i / 5 * Math.PI; spin.add(sp); }
    const nut = new THREE.Mesh(G('nut' + r, () => new THREE.CylinderGeometry(r * .18, r * .18, w + .06, 10)), M('#2A2A2E')); nut.rotation.z = Math.PI / 2; spin.add(nut);
    g.userData.spin = spin;
    return g;
  }
  function carMesh(id) {
    const st = CAR_STYLE[id] || CAR_STYLE.classic;
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const paint = shiny(st.body), acc = shiny(st.accent), dark = M('#22252B'), glass = new THREE.MeshPhongMaterial({ color: '#2B3A55', shininess: 120, specular: new THREE.Color('#FFFFFF'), transparent: true, opacity: .85 });
    const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); body.add(b); return b; };
    const wheels = [], front = [];
    const addWheels = (xs, zf, zb, r, w, y) => {
      for (const x of [-xs, xs]) for (const z of [zf, zb]) {
        const wh = wheel(r, w); wh.position.set(x, y, z); body.add(wh); wheels.push(wh); if (z === zf) front.push(wh);
      }
    };
    /* أضواء خلفية وأمامية */
    const lightsF = (x, y, z) => { for (const s of [-1, 1]) { const l = new THREE.Mesh(G('hl', () => new THREE.BoxGeometry(.32, .14, .06)), new THREE.MeshBasicMaterial({ color: '#FFF8D0' })); l.position.set(s * x, y, z); body.add(l); } };
    const lightsB = (x, y, z) => { for (const s of [-1, 1]) { const l = new THREE.Mesh(G('tl', () => new THREE.BoxGeometry(.34, .12, .06)), new THREE.MeshBasicMaterial({ color: '#FF3B30' })); l.position.set(s * x, y, z); body.add(l); } };
    let exhaustZ = 2.1, exhaustY = .45;
    switch (st.style) {
      case 'formula': {
        /* سيارة فورمولا مكشوفة: أنف طويل، جناح أمامي وخلفي، خوذة السائق بلا ملامح */
        box(.9, .42, 3.4, paint, 0, .5, 0);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.4, 4), paint); nose.rotation.x = -Math.PI / 2; nose.rotation.y = Math.PI / 4; nose.scale.set(1, 1, .6); nose.position.set(0, .45, -2.35); body.add(nose);
        box(2.4, .08, .5, acc, 0, .25, -2.8); for (const s of [-1, 1]) box(.06, .3, .55, paint, s * 1.2, .35, -2.8);
        box(2.1, .1, .55, acc, 0, 1.25, 1.75); for (const s of [-1, 1]) box(.07, .7, .6, paint, s * 1.05, .95, 1.75);
        box(.12, .6, .12, dark, 0, .95, 1.55);
        for (const s of [-1, 1]) box(.5, .38, 1.6, paint, s * .7, .48, .45);
        box(.7, .25, .9, dark, 0, .82, -.15);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(.26, 16, 12), shiny(st.accent)); helmet.position.set(0, 1.0, -.1); body.add(helmet);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(.4, .1, .08), dark); visor.position.set(0, 1.02, -.34); body.add(visor);
        box(.95, .06, .9, acc, 0, .73, .9);
        addWheels(1.05, -1.75, 1.35, .44, .42, .44);
        exhaustZ = 1.95; exhaustY = .55;
        break;
      }
      case 'sports': case 'vintage': case 'rally': {
        const vint = st.style === 'vintage', rally = st.style === 'rally';
        box(2.0, .55, 4.2, paint, 0, .62, 0);
        if (vint) {
          /* رفارف دائرية بارزة ولمسات كروم */
          for (const s of [-1, 1]) for (const z of [-1.35, 1.35]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .5, 18, 1, false, 0, Math.PI), paint); f.rotation.z = Math.PI / 2; f.rotation.x = Math.PI / 2; f.position.set(s * 1.0, .62, z); body.add(f); }
          box(1.7, .1, .14, shiny('#E0E0E0'), 0, .5, -2.12); box(1.7, .1, .14, shiny('#E0E0E0'), 0, .5, 2.12);
          const grille = box(.9, .4, .06, shiny('#D8D8D8'), 0, .7, -2.12);
          grille.material = shiny('#C9C9C9');
        }
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.7, st.open ? .3 : .6, rally ? 2.1 : 1.8), st.open ? paint : glass);
        cabin.position.set(0, st.open ? 1.0 : 1.18, rally ? .25 : .2); body.add(cabin);
        if (!st.open) { box(1.72, .08, rally ? 2.0 : 1.5, paint, 0, 1.5, rally ? .25 : .25); }
        else { box(1.7, .5, .08, glass, 0, 1.2, -.75); for (const s of [-1, 1]) box(.1, .45, .1, dark, s * .55, 1.25, .55); }
        /* خط زخرفي على طول السيارة ورقم */
        box(.36, .02, 4.22, acc, 0, .905, 0);
        for (const s of [-1, 1]) box(.02, .16, 3.6, acc, s * 1.005, .6, 0);
        if (rally) {
          box(1.4, .08, 1.1, dark, 0, 1.58, .4);
          if (st.lights) for (let i = -1; i <= 1; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .1, 12), new THREE.MeshBasicMaterial({ color: '#FFF8D0' })); l.rotation.x = Math.PI / 2; l.position.set(i * .4, 1.72, -.15); body.add(l); }
          if (st.skis) for (const s of [-1, 1]) box(.12, .05, 2.2, shiny('#E8F0FA'), s * .35, 1.68, .45);
          for (const s of [-1, 1]) box(.12, .3, .9, dark, s * 1.02, .4, 1.6);
        }
        if (st.style === 'sports' && !st.open) box(1.9, .08, .45, acc, 0, 1.25, 2.0);
        if (st.style === 'sports') for (const s of [-1, 1]) box(.06, .3, .1, dark, s * .8, 1.1, 2.0);
        if (st.glow) { const ug = sprite(st.glow, 5, .55, true); ug.scale.set(4, 6, 1); ug.position.y = .12; body.add(ug); carParts = { ...(carParts || {}), under: ug }; }
        if (st.surf) { const sb = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 2.6, 16), shiny('#FFFFFF')); sb.scale.set(1, 1, .18); sb.rotation.x = Math.PI / 2; sb.position.set(0, st.open ? 1.45 : 1.62, .3); body.add(sb); box(.06, .01, 2.4, acc, 0, st.open ? 1.51 : 1.68, .3); }
        lightsF(.65, .7, -2.11); lightsB(.7, .78, 2.11);
        addWheels(1.0, -1.35, 1.35, .44, .34, .44);
        break;
      }
      case 'buggy': {
        /* باغي بإطار أنابيب وإطارات كبيرة */
        box(1.6, .35, 3.0, paint, 0, .75, 0);
        box(1.2, .3, .8, paint, 0, .95, -1.1);
        const pipe = (x1, y1, z1, x2, y2, z2) => { const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2), l = a.distanceTo(b); const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, l, 8), shiny(st.accent)); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); body.add(m); };
        for (const s of [-1, 1]) { pipe(s * .7, .9, -.4, s * .55, 1.9, .1); pipe(s * .55, 1.9, .1, s * .55, 1.9, 1.0); pipe(s * .55, 1.9, 1.0, s * .7, .9, 1.3); }
        pipe(-.55, 1.9, .1, .55, 1.9, .1); pipe(-.55, 1.9, 1.0, .55, 1.9, 1.0);
        box(.9, .6, .2, dark, 0, 1.15, .65);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(.25, 16, 12), shiny(st.accent)); helmet.position.set(0, 1.4, .4); body.add(helmet);
        if (st.flowers) for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(.1, 5), M(['#E5559A', '#F7C948', '#FFFFFF'][i % 3])); f.position.set(i % 2 ? .81 : -.81, .75, -1 + i * .35); f.rotation.y = i % 2 ? Math.PI / 2 : -Math.PI / 2; body.add(f); }
        if (st.surf) { const sb = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 2.4, 16), shiny('#FFF3D6')); sb.scale.set(1, 1, .18); sb.rotation.x = Math.PI / 2; sb.position.set(0, 2.02, .55); body.add(sb); }
        lightsF(.45, .95, -1.51); lightsB(.6, .8, 1.51);
        addWheels(1.0, -1.15, 1.15, .55, .45, .55);
        break;
      }
      case 'hover': {
        /* حوّامة فضائية بلا عجلات: محركات متوهجة تحتها */
        const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), paint); hull.scale.set(1.05, .38, 2.1); hull.position.y = .9; body.add(hull);
        const dome = new THREE.Mesh(new THREE.SphereGeometry(.55, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), glass); dome.position.set(0, 1.12, .1); dome.scale.z = 1.4; body.add(dome);
        for (const s of [-1, 1]) {
          const pod = new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, 1.4, 16), shiny(st.accent)); pod.rotation.x = Math.PI / 2; pod.position.set(s * 1.15, .7, .6); body.add(pod);
          const fl = sprite(st.glow, 1.1, .9, true); fl.position.set(s * 1.15, .7, 1.4); body.add(fl);
          const fin = box(.06, .6, .8, paint, s * .5, 1.3, 1.6); fin.rotation.z = s * .4;
        }
        for (let i = 0; i < 4; i++) { const pad = sprite(st.glow, 1.4, .7, true); pad.position.set(i % 2 ? .7 : -.7, .25, i < 2 ? -1 : 1); body.add(pad); }
        box(.12, .05, 3.8, acc, 0, 1.22, 0);
        exhaustZ = 1.6; exhaustY = .7;
        break;
      }
    }
    if (st.num) { const n = K3.plate(st.num, .55, .55, { px: 60, bg: '#FFFFFF', fg: '#1A1A1A', edge: null }); n.position.set(0, .92, .55); n.rotation.x = -Math.PI / 2; body.add(n); }
    if (st.sketch) {
      /* سيارة الدفتر: حواف بخط القلم الأزرق */
      const edges = [];
      body.traverse(m => { if (m.isMesh && m.geometry && !m.isSprite) edges.push(m); });
      edges.forEach(m => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), new THREE.LineBasicMaterial({ color: '#2B4C7E' })); e.position.copy(m.position); e.rotation.copy(m.rotation); e.scale.copy(m.scale); m.parent.add(e); });
    }
    /* عوادم ولهب التيربو */
    const flames = [];
    for (const s of [-1, 1]) {
      const ex = new THREE.Mesh(G('exh', () => new THREE.CylinderGeometry(.09, .11, .3, 10)), shiny('#9E9E9E')); ex.rotation.x = Math.PI / 2; ex.position.set(s * .35, exhaustY, exhaustZ); body.add(ex);
      const f = sprite('#FF8A3D', .8, 0, true); f.position.set(s * .35, exhaustY, exhaustZ + .5); body.add(f);
      const f2 = sprite('#7DF9FF', .5, 0, true); f2.position.set(s * .35, exhaustY, exhaustZ + .3); body.add(f2);
      flames.push(f, f2);
    }
    g.userData = { body, wheels, front, flames, style: st.style };
    return g;
  }

  /* ---------- الطريق والمشهد ---------- */
  function asphalt() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#4A4E57'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${K3.rnd(.03, .09)})`; g.fillRect(K3.rnd(0, 256), K3.rnd(0, 256), 2, 2); }
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(48, 0, 22, 256); g.fillRect(186, 0, 22, 256);   // آثار الإطارات
    const t = K3.texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  let roadTex, roadMat;
  function roadPiece(i) {
    const g = new THREE.Group();
    const r = new THREE.Mesh(G('road', () => new THREE.PlaneGeometry(RW * 2, SEG + .35)), roadMat);
    r.rotation.x = -Math.PI / 2; g.add(r);
    const th = K3.theme();
    for (const s of [-1, 1]) {
      const curb = new THREE.Mesh(G('curb', () => new THREE.BoxGeometry(.9, .14, SEG / 2 + .05)), M(s < 0 ? '#E53935' : '#E53935'));
      curb.position.set(s * (RW + .45), .07, -SEG / 4); g.add(curb);
      const curb2 = new THREE.Mesh(G('curb', () => new THREE.BoxGeometry(.9, .14, SEG / 2 + .05)), M('#FFFFFF'));
      curb2.position.set(s * (RW + .45), .07, SEG / 4); g.add(curb2);
      const edge = new THREE.Mesh(G('edge', () => new THREE.PlaneGeometry(.18, SEG + .35)), M('#FFFFFF'));
      edge.rotation.x = -Math.PI / 2; edge.position.set(s * (RW - .45), .015, 0); g.add(edge);
    }
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(G('grp', () => new THREE.BoxGeometry(.14, .8, .14)), M('#8A939E')); post.position.set(s * (RW + RAIL), .4, 0); g.add(post);
      const rail = new THREE.Mesh(G('grr', () => new THREE.BoxGeometry(.1, .32, SEG + .05)), shiny('#C9D1D9')); rail.position.set(s * (RW + RAIL), .68, 0); g.add(rail);
      if (i % 3 === 0) { const ref = new THREE.Mesh(G('grf', () => new THREE.BoxGeometry(.12, .12, .3)), new THREE.MeshBasicMaterial({ color: s < 0 ? '#FF5252' : '#FFD54F' })); ref.position.set(s * (RW + RAIL - .06), .68, 0); g.add(ref); }
    }
    if (i % 2 === 0) { const dash = new THREE.Mesh(G('dash', () => new THREE.PlaneGeometry(.22, SEG * .55)), M(th.gold)); dash.rotation.x = -Math.PI / 2; dash.position.y = .016; g.add(dash); }
    S.env.add(g);
    return g;
  }

  /* ما يمر بين المركبة والكاميرا يُخفى، حتى لا تظهر شجرة أو بناء أو بوابة في وجه اللاعب */
  function camBlock(o, z, near = 9) {
    /* مخروط قريب أمام الكاميرا: كل ما يدخله وهو على بعد خطوات منها يُخفى قبل أن يملأ الشاشة */
    const c = camera.position, ahead = c.z - z;
    if (ahead > near) return false;
    if (!o.userData.bb) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); b.min.sub(o.position); b.max.sub(o.position); o.userData.bb = b; }
    if (ahead < .5) return true;
    const b = o.userData.bb, p = o.position;
    const gx = Math.max(0, p.x + b.min.x - c.x, c.x - (p.x + b.max.x)), gy = Math.max(0, p.y + b.min.y - c.y, c.y - (p.y + b.max.y));
    const reach = ahead * 1.45 + 4;
    return gx < reach && gy < reach;
  }
  function place(obj, D, off = 0, y = 0, turn = true) {
    const z = C.dist - D;
    obj.position.set(roadX(D) + off, y, z);
    if (turn) obj.rotation.y = -Math.atan(roadSlope(D));
  }
  function grandstand(th) {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(G('gs' + i, () => new THREE.BoxGeometry(8, .5, 1.1)), M(i % 2 ? th.wall2 : th.wall));
      step.position.set(0, .25 + i * .5, i * 1.1); g.add(step);
      for (let k = 0; k < 10; k++) { const seat = new THREE.Mesh(G('seat', () => new THREE.BoxGeometry(.5, .3, .4)), M(['#E53935', '#1E88E5', '#FDD835', '#43A047'][(k + i) % 4])); seat.position.set(-3.6 + k * .8, .65 + i * .5, i * 1.1 - .2); g.add(seat); }
    }
    const roof = new THREE.Mesh(G('gsr', () => new THREE.BoxGeometry(8.6, .15, 5)), M(th.accent)); roof.position.set(0, 3.9, 1.6); g.add(roof);
    for (const x of [-4, 4]) { const p = new THREE.Mesh(G('gsp', () => new THREE.CylinderGeometry(.08, .08, 3.9, 6)), M('#9E9E9E')); p.position.set(x, 1.95, 3.8); g.add(p); }
    for (let k = 0; k < 5; k++) { const fl = new THREE.Mesh(G('gsf', () => new THREE.PlaneGeometry(.6, .4)), M(['#E53935', '#FDD835', '#1E88E5'][k % 3], { side: THREE.DoubleSide })); fl.position.set(-3.2 + k * 1.6, 4.3, -.6); g.add(fl); }
    return g;
  }
  function lamp(th) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(G('lp', () => new THREE.CylinderGeometry(.08, .1, 5, 8)), M('#7B8794')); p.position.y = 2.5; g.add(p);
    const arm = new THREE.Mesh(G('la', () => new THREE.BoxGeometry(1.4, .08, .08)), M('#7B8794')); arm.position.set(-.65, 4.95, 0); g.add(arm);
    const head = new THREE.Mesh(G('lh', () => new THREE.BoxGeometry(.5, .15, .3)), M('#2E3440')); head.position.set(-1.3, 4.88, 0); g.add(head);
    const l = sprite(th.dark ? '#FFE9A8' : '#FFFFFF', th.dark ? 2.2 : .8, th.dark ? .8 : .5, true); l.position.set(-1.3, 4.7, 0); g.add(l);
    return g;
  }
  function arrowSign(dir, th) {
    const g = new THREE.Group();
    for (const x of [-.8, .8]) { const p = new THREE.Mesh(G('asp', () => new THREE.CylinderGeometry(.06, .06, 1.6, 6)), M('#7B8794')); p.position.set(x, .8, 0); g.add(p); }
    const b = new THREE.Mesh(G('asb', () => new THREE.BoxGeometry(2.2, .9, .1)), M('#FFFFFF')); b.position.y = 1.9; g.add(b);
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Shape(); s.moveTo(0, .32); s.lineTo(.3, 0); s.lineTo(0, -.32); s.lineTo(-.12, -.32); s.lineTo(.18, 0); s.lineTo(-.12, .32); s.closePath();
      const m = new THREE.Mesh(G('chev', () => new THREE.ShapeGeometry(s)), M('#E53935'));
      m.position.set(-.6 + i * .55, 1.9, .06); m.scale.x = dir; g.add(m);
    }
    return g;
  }
  function addDeco(D, side) {
    const th = K3.theme();
    const r = Math.random();
    let g, off, y = 0;
    if (r < .07) { g = grandstand(th); off = side * (RW + RAIL + 10); }
    else if (r < .24) { g = lamp(th); off = side * (RW + RAIL + 1.2); g.scale.x = side; }
    else if (r < .3) { const c = roadSlope(D + 20); g = arrowSign(c > 0 ? 1 : -1, th); off = side * (RW + RAIL + 1.6); }
    else { { const sc = K3.rnd(1.1, 1.8); g = K3.prop(th, sc); off = side * K3.rnd(RW + RAIL + 3.5 + sc * 2.2, RW + 34); } g.userData.free = true; }
    g.position.z = -9999; S.env.add(g);   /* يولد بعيدًا جدًا حتى يُوضع في مكانه في الإطار التالي، فلا يظهر لحظة عند السيارة */
    decos.push({ g, D, off, y, side });
  }
  const ARCH = 2.7;   // نصف عرض بوابة الإجابة
  function gate(a) {
    const th = K3.theme(), g = new THREE.Group();
    const metal = shiny(th.wall2);
    for (const x of [-ARCH, ARCH]) {
      const p = new THREE.Mesh(G('gp', () => new THREE.BoxGeometry(.45, 5.6, .45)), metal); p.position.set(x, 2.8, 0); g.add(p);
      const base = new THREE.Mesh(G('gb', () => new THREE.BoxGeometry(.9, .4, .9)), M('#3A3F48')); base.position.set(x, .2, 0); g.add(base);
      const l = sprite(th.gold, 1, .9, true); l.position.set(x, 5.7, .3); g.add(l);
    }
    const beam = new THREE.Mesh(G('gbeam', () => new THREE.BoxGeometry(ARCH * 2 + .5, .5, .5)), metal); beam.position.y = 5.5; g.add(beam);
    /* لافتة كبيرة فوق البوابة تُقرأ من بعيد */
    const pl = K3.plate(a.t, 6.4, 1.9, { px: 110 }); pl.position.set(0, 7.2, .2); g.add(pl);
    const lane = new THREE.Mesh(G('gl', () => new THREE.PlaneGeometry(ARCH * 2 - .6, 3)), new THREE.MeshBasicMaterial({ color: th.gold, transparent: true, opacity: .25, depthWrite: false })); lane.rotation.x = -Math.PI / 2; lane.position.set(0, .03, 0); g.add(lane);
    g.userData = { a, pl, lane };
    return g;
  }

  /* ---------- العوائق ---------- */
  function cone() {
    const g = new THREE.Group();
    const c = new THREE.Mesh(G('cone', () => new THREE.ConeGeometry(.32, .9, 14)), M('#FF6D00')); c.position.y = .5; g.add(c);
    const s = new THREE.Mesh(G('cones', () => new THREE.CylinderGeometry(.19, .25, .16, 14)), M('#FFFFFF')); s.position.y = .55; g.add(s);
    const b = new THREE.Mesh(G('coneb', () => new THREE.BoxGeometry(.75, .07, .75)), M('#FF6D00')); b.position.y = .04; g.add(b);
    return g;
  }
  function barrel() {
    const g = new THREE.Group();
    const col = Math.random() < .5 ? '#1E66C9' : '#D32F2F';
    const b = new THREE.Mesh(G('barrel', () => new THREE.CylinderGeometry(.45, .45, 1.1, 16)), shiny(col)); b.position.y = .55; g.add(b);
    for (const y of [.25, .85]) { const r = new THREE.Mesh(G('barrelr', () => new THREE.TorusGeometry(.46, .04, 6, 18)), M('#E0E0E0')); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
    const s = new THREE.Mesh(G('barrels', () => new THREE.CylinderGeometry(.455, .455, .18, 16)), M('#FFFFFF')); s.position.y = .55; g.add(s);
    return g;
  }
  function oil() {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(G('oil', () => new THREE.CircleGeometry(1, 20)), new THREE.MeshPhongMaterial({ color: '#101014', shininess: 120, specular: new THREE.Color('#8E7CC3'), transparent: true, opacity: .92 })); p.rotation.x = -Math.PI / 2; p.scale.set(K3.rnd(.6, 1.2), K3.rnd(.5, 1), 1); p.position.set(K3.rnd(-.7, .7), .025 + i * .002, K3.rnd(-.6, .6)); g.add(p); }
    return g;
  }
  function ramp() {
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(3.6, .9, 3.4); geo.translate(0, .45, 0);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setY(i, 0);
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, M('#FFC107')));
    for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(G('rst', () => new THREE.BoxGeometry(.5, .02, 3.5)), M('#212121')); st.position.set(-1.35 + i * .9, .46, 0); st.rotation.x = Math.atan2(.9, 3.4); g.add(st); }
    return g;
  }
  function turboCan() {
    const g = new THREE.Group();
    const can = new THREE.Mesh(G('can', () => new THREE.CylinderGeometry(.35, .35, .9, 16)), shiny('#1E88E5', { emissive: new THREE.Color('#0D47A1') })); g.add(can);
    const bolt = new THREE.Shape(); bolt.moveTo(.05, .35); bolt.lineTo(-.18, -.02); bolt.lineTo(.0, -.02); bolt.lineTo(-.06, -.35); bolt.lineTo(.18, .05); bolt.lineTo(0, .05); bolt.closePath();
    for (const s of [-1, 1]) { const b = new THREE.Mesh(G('bolt', () => new THREE.ShapeGeometry(bolt)), new THREE.MeshBasicMaterial({ color: '#FFF176', side: THREE.DoubleSide })); b.position.z = s * .36; g.add(b); }
    g.add(sprite('#7DF9FF', 2, .5, true));
    g.position.y = 1;
    const w = new THREE.Group(); w.add(g); w.userData.spin = g;
    return w;
  }
  function trafficCar() {
    const ids = Object.keys(CAR_STYLE).filter(k => k !== Play.cfg.theme && k !== 'notebook' && k !== 'space');
    const g = carMesh(ids[Math.floor(Math.random() * ids.length)]);
    g.userData.flames.forEach(f => { f.visible = false; });
    return g;
  }
  function spawnSet(D0, D1 = D0 + 40) {
    /* بين البوابات: مجموعات من العوائق والمكافآت على عرض الطريق */
    for (let D = D0; D < D1; D += K3.rnd(11, 17)) {
      const r = Math.random(), off = K3.rnd(-RW + 1.5, RW - 1.5);
      let g, kind, w = 1;
      if (r < .26) { kind = 'cones'; g = new THREE.Group(); for (let i = 0; i < 4; i++) { const c = cone(); c.position.x = (i - 1.5) * 1.1; g.add(c); } w = 2.6; }
      else if (r < .44) { kind = 'barrel'; g = barrel(); w = .9; }
      else if (r < .56) { kind = 'oil'; g = oil(); w = 1.5; }
      else if (r < .7) { kind = 'traffic'; g = trafficCar(); w = 1.3; }
      else if (r < .8) { kind = 'ramp'; g = ramp(); w = 1.9; }
      else { kind = 'turbo'; g = turboCan(); w = 1.2; }
      g.position.z = -9999; S.env.add(g);
      items.push({ kind, g, D, off, w, done: false, vt: kind === 'traffic' ? K3.rnd(14, 20) : 0 });
    }
  }
  function spawnGate(D) {
    if (!S.queue || S.queue.q !== S.q || !S.queue.list.length) S.queue = { q: S.q, list: shuffle(mixAnswers(S.q, Infinity, S.collected)) };
    S.queue.list = S.queue.list.filter(a => !S.collected.includes(a.t));
    if (!S.queue.list.length) S.queue.list = shuffle(mixAnswers(S.q, Infinity, S.collected));
    const a = S.queue.list.shift();
    /* موضع جانبي عشوائي بعيد عن البوابة السابقة */
    const opts = [-4.8, -2.4, 0, 2.4, 4.8].filter(x => S.lastOff == null || Math.abs(x - S.lastOff) >= 3);
    const off = opts[Math.floor(Math.random() * opts.length)];
    S.lastOff = off;
    const g = gate(a);
    g.position.z = -9999; S.env.add(g);
    if (S.lastGateD != null && D - S.lastGateD > 36) spawnSet(S.lastGateD + 14, D - 14);
    items.push({ kind: 'gate', g, D, off, q: S.q, done: false });
    S.lastGateD = D;
  }
  /* بوابات متتابعة على مسافات مختلفة: ثلاث أمام السيارة دائمًا */
  function fillGates() {
    while (items.filter(it => it.kind === 'gate' && !it.done && !it.dead && it.q === S.q).length < 3)
      spawnGate(Math.max(C.dist + 70, (S.lastGateD || C.dist) + K3.rnd(52, 72)));
  }

  S.onTheme = th => {
    items.length = road.length = decos.length = parts.length = 0; lines = [];
    roadTex = asphalt(); roadMat = K3.mat('#FFFFFF', { map: roadTex });
    groundTex = K3.groundTexture(th, 10); groundTex.repeat.set(30, 30);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), K3.mat(th.ground, { map: groundTex }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.02; S.env.add(ground);
    S.ground = ground;
    K3.horizon(S, th, { radius: 150 });
    K3.weather(S, th, { w: 30, h: 16, d: 70, cz: -30 });
    const D0 = Math.floor(C.dist / SEG) * SEG;
    for (let i = -4; i < R_VIEW / SEG; i++) { const g = roadPiece(i); road.push({ g, D: D0 + i * SEG, i }); }
    for (let D = C.dist - 20; D < C.dist + R_VIEW; D += 7) { addDeco(D + K3.rnd(-2, 2), -1); addDeco(D + K3.rnd(-2, 2), 1); }
    car = carMesh(Play.cfg.theme); S.env.add(car);
    S.carShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4.6), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .28, depthWrite: false }));
    S.carShadow.rotation.x = -Math.PI / 2; S.env.add(S.carShadow);
    for (let i = 0; i < 36; i++) { const l = new THREE.Mesh(G('line', () => new THREE.BoxGeometry(.03, .03, 1)), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false })); resetLine(l, true); S.env.add(l); lines.push(l); }
    S.lastGateD = null;
    if (S.q && !S.answered) fillGates();
  };
  function resetLine(l, any) {
    const a = Math.random() * Math.PI * 2, r = K3.rnd(3, 8);
    l.userData.ox = Math.cos(a) * r * 1.5; l.userData.oy = 2 + Math.abs(Math.sin(a)) * r * .6;
    l.userData.z = any ? K3.rnd(-40, 6) : -40; l.scale.z = K3.rnd(2, 6);
  }

  /* ---------- التحكم ---------- */
  function turbo() {
    if (!S.started || Play.finished || C.turbo > 0 || C.charges <= 0) return;
    C.charges--; C.turbo = 3; FX.play('ok');
  }
  K3.controls(S, { hold: joy.hold });
  const onKey = e => {
    if (!S.wrap.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (e.repeat || !S.started) return;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyT') turbo();
  };
  document.addEventListener('keydown', onKey);

  function smoke(x, y, z, c = '#D8D8D8', s = .7) {
    const m = sprite(c, s, .55); m.position.set(x, y, z); S.env.add(m);
    parts.push({ m, life: .8, max: .8, v: new THREE.Vector3(K3.rnd(-.8, .8), K3.rnd(.6, 1.4), K3.rnd(.5, 2.5)), grow: 2.2, D: C.dist - z });
  }
  function hit(kind) {
    if (kind === 'oil') { C.spin = 1.4; FX.play('nope'); return; }
    C.bump = .5; C.v *= kind === 'traffic' ? .45 : .6;
    FX.play('bad');
    Play.board.classList.remove('shake'); void Play.board.offsetWidth; Play.board.classList.add('shake');
  }
  function passGate(it) {
    it.done = true;
    if (it.q !== S.q || S.answered || Play.roundDone) return;
    const u = C.x - roadX(it.D) - it.off;
    if (Math.abs(u) > ARCH - .3) return;          // مرّ بجانبها
    const slot = { a: it.g.userData.a, cx: 0, pl: it.g.userData.pl, lane: it.g.userData.lane };
    const a = slot.a, wp = new THREE.Vector3(0, 7.2, 0); it.g.localToWorld(wp);
    if (a.ok) {
      slot.lane.material.color.set('#4CAF50'); slot.lane.material.opacity = .6; K3.tint(slot.pl, '#4CAF50', .5);
      C.charges = Math.min(3, C.charges + 1);
      S.collected.push(a.t);
      Play.right(a.t); if (S.paint) S.paint(S.collected.length);
      if (S.collected.length < S.need) { K3.burstAt(S, wp, true, '✓'); FX.play('good'); return; }
      S.answered = true;
      K3.burstAt(S, wp, true, S.missed ? '✓' : '+١');
      FX.play('ok');
      Play.finish(S.missed ? 0 : 1, { delay: 1100 });
    } else {
      slot.lane.material.color.set('#C0392B'); slot.lane.material.opacity = .6; K3.tint(slot.pl, '#C0392B', .6);
      S.missed = true; C.v *= .6;
      K3.burstAt(S, wp, false);
      FX.play('bad');
      Play.mistake(a.t);
    }
  }
  S.setQuestion = q => {
    S.q = q; S.collected = []; S.missed = false; S.answered = false;
    S.need = needAll(q) ? answersOf(q).length : 1;
    if (!car) return;
    items.filter(it => it.kind === 'gate' && !it.done).forEach(it => { S.env.remove(it.g); it.dead = true; });
    S.lastGateD = null;
    fillGates();
  };

  S.onFrame = dt => {
    if (!car) return;
    const live = S.started && !Play.finished;
    const inp = live ? joy.read() : { x: 0, z: 0 };
    C.turbo = Math.max(0, C.turbo - dt); C.bump = Math.max(0, C.bump - dt); C.spin = Math.max(0, C.spin - dt);
    const gas = -inp.z;
    const top = (C.turbo > 0 ? R_TURBO : R_MAX) * (C.off ? .45 : 1);
    if (!live) C.v *= 1 - dt * 2;
    else if (C.turbo > 0) C.v += (top - C.v) * Math.min(1, dt * 2.5);
    else if (gas > .2) C.v = Math.min(top, C.v + (C.v < 0 ? 40 : 22 - C.v * .25) * gas * dt);
    else if (gas < -.2) C.v = Math.max(R_REV, C.v - (C.v > 0 ? 45 : 10) * dt);
    else C.v += (0 - C.v) * Math.min(1, dt * .6);
    if (C.v > top) C.v = Math.max(top, C.v - 30 * dt);
    /* المقود: أقوى في السرعات المتوسطة، والزيت يُدوِّر السيارة */
    C.steer += (inp.x - C.steer) * Math.min(1, dt * 8);
    const grip = Math.min(1, Math.abs(C.v) / 10) * (C.v >= 0 ? 1 : -1);
    C.h += C.steer * 1.55 * grip * dt * (C.y > .05 ? .3 : 1);
    if (C.spin > 0) C.h += Math.sin(S.t * 14) * dt * 2.2;
    C.h = Math.max(-1.4, Math.min(1.4, C.h));
    if (Math.abs(inp.x) < .1 && C.spin <= 0) C.h *= 1 - dt * .2;
    const fwd = C.v * Math.cos(C.h) * dt;
    C.dist += fwd;
    C.x += C.v * Math.sin(C.h) * dt;
    const cx = roadX(C.dist);
    const lim = RW + RAIL - 1.2;
    if (Math.abs(C.x - cx) > lim) {
      C.x = cx + Math.sign(C.x - cx) * lim;
      const away = Math.sign(C.x - cx) * Math.sin(C.h) > 0;
      if (away) { C.h *= .7; C.v *= 1 - dt * 1.5; if (C.v > 12 && Math.random() < .3) smoke(C.x, .5, 0, '#FFD180', .5); }
    }
    C.off = Math.abs(C.x - cx) > RW + .4;
    if (C.y > 0 || C.vy > 0) { C.vy -= 24 * dt; C.y = Math.max(0, C.y + C.vy * dt); if (C.y === 0) { C.vy = 0; FX.play('tick'); smoke(C.x, .3, 1.5, '#CFCFCF', 1.2); } }
    /* السيارة */
    const U = car.userData;
    car.position.set(C.x, C.y + (C.off ? Math.sin(S.t * 30) * .04 : 0), 0);
    car.rotation.y = -C.h;
    U.body.rotation.z = C.steer * Math.min(1, C.v / 30) * .06;
    U.body.rotation.x = (gas > .2 ? .02 : gas < -.2 ? -.03 : 0) - (C.y > 0 ? C.vy * .01 : 0);
    if (U.style === 'hover') U.body.position.y = .3 + Math.sin(S.t * 4) * .08;
    C.wheel += C.v * dt / .44;
    U.wheels.forEach(w => { w.userData.spin.rotation.x = -C.wheel; });
    U.front.forEach(w => { w.rotation.y = -C.steer * .45; });
    U.flames.forEach((f, i) => { const on = C.turbo > 0; f.material.opacity = on ? .9 : (gas > .2 && i % 2 === 0 ? .25 : 0); f.scale.setScalar((i % 2 ? .5 : .9) * (on ? 1.4 + Math.random() * .7 : .6)); });
    S.carShadow.position.set(C.x, .02, 0); S.carShadow.rotation.z = -C.h; S.carShadow.material.opacity = .28 - Math.min(.2, C.y * .05);
    if ((Math.abs(C.steer) > .6 && C.v > 26) || C.spin > 0 || (C.off && C.v > 8)) if (Math.random() < .5) smoke(C.x + K3.rnd(-.8, .8), .25, 1.7, C.off ? K3.theme().ground2 : '#D8D8D8');
    /* الطريق: القطع تُنقل أمامًا أو خلفًا حسب الاتجاه */
    road.forEach(r => {
      if (C.dist - r.D > 18) r.D += road.length * SEG;
      if (r.D - C.dist > road.length * SEG - 18) r.D -= road.length * SEG;
      place(r.g, r.D);
    });
    roadTex.offset.y = 0;
    decos.forEach(d => {
      if (C.dist - d.D > 15) { S.env.remove(d.g); d.dead = true; addDeco(d.D + R_VIEW + 10, d.side); }
      else if (d.D - C.dist > R_VIEW + 30) { S.env.remove(d.g); d.dead = true; addDeco(d.D - R_VIEW - 20, d.side); }
      else { place(d.g, d.D, d.off, d.y, !d.g.userData.free); d.g.visible = !camBlock(d.g, d.g.position.z); }
    });
    for (let i = decos.length - 1; i >= 0; i--) if (decos[i].dead) decos.splice(i, 1);
    S.ground.position.set(C.x, -.02, 0);
    groundTex.offset.set(C.x / 14, -C.dist / 14);
    /* العناصر */
    let far = C.dist;
    items.forEach(it => {
      if (it.dead) return;
      if (it.kind === 'traffic' && live) it.D += it.vt * dt;
      place(it.g, it.D, it.off, 0, true); it.g.visible = !camBlock(it.g, it.g.position.z, 6.5);
      far = Math.max(far, it.D);
      const z = C.dist - it.D;
      if (it.kind === 'gate') {
        { const ln = it.g.userData.lane, h = ln.material.color.getHexString(); if (h !== '4caf50' && h !== 'c0392b') ln.material.opacity = .18 + Math.sin(S.t * 5) * .08; }
        if (!it.done && z >= 0) passGate(it);
        return;
      }
      if (it.kind === 'turbo') it.g.userData.spin.rotation.y += dt * 3;
      if (it.fly) {
        it.fly.v.y -= 20 * dt; it.g.position.add(it.fly.p.addScaledVector(it.fly.v, dt)); it.g.rotation.x += dt * 8; it.g.rotation.z += dt * 5;
        return;
      }
      if (it.kind === 'traffic') { it.g.userData.wheels.forEach(w => { w.userData.spin.rotation.x -= it.vt * dt / .44; }); }
      if (!it.done && Math.abs(z) < (it.kind === 'traffic' ? 2.6 : 1.4) && Math.abs(C.x - (roadX(it.D) + it.off)) < it.w + .9 && C.y < .7) {
        it.done = true;
        if (it.kind === 'turbo') { C.charges = Math.min(3, C.charges + 1); FX.play('good'); S.env.remove(it.g); it.dead = true; }
        else if (it.kind === 'ramp') { C.vy = 9 + C.v * .08; FX.play('pop'); }
        else if (it.kind === 'oil') hit('oil');
        else if (it.kind === 'traffic') { hit('traffic'); it.vt += 6; it.done = false; it.cool = 1; }
        else { hit(it.kind); it.fly = { v: new THREE.Vector3(K3.rnd(-4, 4), 7, -C.v * .4), p: new THREE.Vector3() }; }
      }
      if (it.cool) { it.cool -= dt; if (it.cool <= 0) { it.cool = 0; } else it.done = true; }
    });
    for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.dead || C.dist - it.D > 30 || (it.fly && it.g.position.y < -8)) { S.env.remove(it.g); items.splice(i, 1); } }
    if (live && S.q && !S.answered && !Play.roundDone && true) fillGates();
    /* الدخان */
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; const k = Math.max(0, p.life / p.max);
      p.m.position.addScaledVector(p.v, dt); p.m.position.z += fwd; p.m.scale.setScalar(.6 + (1 - k) * p.grow); p.m.material.opacity = k * .45;
      if (p.life <= 0) { S.env.remove(p.m); parts.splice(i, 1); }
    }
    /* خطوط السرعة */
    const lk = Math.max(0, (C.v - 30) / 30) + (C.turbo > 0 ? .5 : 0);
    lines.forEach(l => { l.userData.z += C.v * 2 * dt; l.position.set(C.x + l.userData.ox, l.userData.oy, l.userData.z); l.rotation.y = -C.h; l.material.opacity = Math.min(.55, lk * .45); if (l.userData.z > 8) resetLine(l); });
    /* الكاميرا خلف السيارة */
    const dirx = Math.sin(C.h), dirz = -Math.cos(C.h), back = 7.2 + Math.max(0, C.v) * .02;
    const shake = C.bump * .2 + (C.turbo > 0 ? .04 : 0) + (C.off ? .03 : 0);
    camera.position.x += (C.x - dirx * back - camera.position.x) * Math.min(1, dt * 5) + K3.rnd(-shake, shake);
    camera.position.y += (3.1 + C.y * .6 - camera.position.y) * Math.min(1, dt * 4) + K3.rnd(-shake, shake);
    camera.position.z += (-dirz * back - camera.position.z) * Math.min(1, dt * 5);
    camera.lookAt(C.x + dirx * 10, 1.2 + C.y * .4, dirz * 10);
    camera.fov += ((60 + Math.max(0, C.v) * .28 + (C.turbo > 0 ? 8 : 0)) - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
    /* العدّاد */
    arc.setAttribute('stroke-dasharray', Math.min(100, Math.abs(C.v) / R_TURBO * 100) + ' 100');
    arc.setAttribute('stroke', C.turbo > 0 ? '#7DF9FF' : '#FFD54F');
    spd.textContent = toAr(Math.round(Math.abs(C.v) * 4.2));
    pips.forEach((p, i) => { p.classList.toggle('on', i < C.charges); p.classList.toggle('burn', C.turbo > 0 && i === C.charges); });
    tBtn.classList.toggle('off', C.charges <= 0 && C.turbo <= 0);
  };
  S.size();
  return S;
}

Play.register({
  settings: ['lives', 'timer'],
  label: q => q.q,
  answer: q => answersOf(q).join('، '),
  round(q, i) {
    if (i === 0 || !RACE || !RACE.wrap.isConnected) {
      if (RACE) RACE.wrap.remove();
      RACE = raceScene();
      Play.board.appendChild(RACE.wrap);
      RACE.size();
    }
    RACE.paint = needHead(q.q, needAll(q) ? answersOf(q).length : 1);
    qOver(RACE.wrap, RACE.paint.el);
    K3.fonts.then(() => RACE.setQuestion(q));
  },
});

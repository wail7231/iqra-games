/* الطيران (ثلاثي الأبعاد) — الطائرة تطير للأمام دائمًا كالطائرة الحقيقية، واللاعب يحرّكها يمينًا ويسارًا وأعلى وأسفل.
   الإجابات حلقات كبيرة في السماء: اعبر حلقة الصحيحة. مسافة (أو زر التيربو) = تيربو ثلاث ثوانٍ إن كان معك شحنة.
   العوائق: مناطيد هوائية، ألغام طائرة، توربينات رياح بشفرات دوّارة، غيوم عاصفة، وأقواس صخرية تمرّ من فتحتها.
   تحتها أرض القالب بنهر متعرّج وأشجار وهضاب، وشكل الطائرة يتبع قالب الشكل (ذات جناحين، نفاثة، ورقية، مائية، صاروخ…). */
'use strict';

let JET = null;
const J_VIEW = 180;
const J_X = 30, J_Y0 = 3.5, J_Y1 = 26;   // ممر عريض
const RING_R = 3.1;
const J_SPEED = 30, J_TURBO = 54;

const PLANE_STYLE = {
  classic:  { style: 'biplane', body: '#C62828', accent: '#F2C94C', wing: '#F6EAD2' },
  night:    { style: 'jet', body: '#1C2350', accent: '#59C3F0', wing: '#26386E', glow: '#59C3F0' },
  garden:   { style: 'mono', body: '#3F9A3A', accent: '#F7C948', wing: '#FFFDF4' },
  ice:      { style: 'jet', body: '#F4FAFF', accent: '#2D7FB8', wing: '#D3EAF7', glow: '#9CD5F2' },
  notebook: { style: 'paper', body: '#FFFFFF', accent: '#2B4C7E', wing: '#FFFFFF' },
  ocean:    { style: 'seaplane', body: '#0E9AA7', accent: '#FFFFFF', wing: '#F2E4BE' },
  space:    { style: 'rocket', body: '#6E52C8', accent: '#B48CFF', wing: '#3A2A7A', glow: '#B48CFF' },
  autumn:   { style: 'biplane', body: '#C2621B', accent: '#F2DDBA', wing: '#8A5226' },
  summer:   { style: 'seaplane', body: '#F7B32B', accent: '#E8590C', wing: '#FFF3D6' },
  winter:   { style: 'mono', body: '#3B5BA9', accent: '#FFFFFF', wing: '#EEF3FA', skis: true },
};

function jetStyles() {
  if (document.getElementById('jet3dCss')) return;
  const st = document.createElement('style');
  st.id = 'jet3dCss';
  st.textContent = `
  .j3-hud { position: absolute; left: 12px; bottom: 12px; z-index: 3; display: flex; align-items: flex-end; gap: 10px; pointer-events: none; direction: ltr; }
  .j3-alt { width: 14px; height: 96px; border-radius: 99px; background: rgba(0,0,0,.3); box-shadow: inset 0 0 0 2px rgba(255,255,255,.7); position: relative; }
  .j3-alt i { position: absolute; left: -5px; width: 24px; height: 8px; border-radius: 4px; background: #FFD54F; box-shadow: 0 0 6px rgba(0,0,0,.4); }
  .j3-turbo { display: flex; gap: 5px; }
  .j3-turbo i { width: 22px; height: 30px; border-radius: 6px; background: rgba(0,0,0,.3); box-shadow: inset 0 0 0 2px rgba(255,255,255,.7); }
  .j3-turbo i.on { background: linear-gradient(#7DF9FF, #1E88E5); box-shadow: 0 0 10px #4FC3F7, inset 0 0 0 2px #fff; }
  .j3-turbo i.burn { background: linear-gradient(#FFF59D, #FF7043); box-shadow: 0 0 14px #FF8A3D, inset 0 0 0 2px #fff; }
  .j3-btns { position: absolute; right: 12px; bottom: 12px; z-index: 4; }
  .j3-btn { width: 66px; height: 66px; border-radius: 50%; border: 3px solid rgba(255,255,255,.9); background: rgba(30,136,229,.45); color: #fff; display: grid; place-items: center; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; }
  .j3-btn svg { width: 30px; height: 30px; fill: currentColor; }
  .j3-btn.off { opacity: .45; }
  @media (hover: none) { .j3-hud { bottom: 92px; } }
  `;
  document.head.appendChild(st);
}

function jetScene() {
  jetStyles();
  const S = K3.create({ fov: 62, fogNear: 70, fogFar: J_VIEW, ratio: .6 });
  const { scene, camera } = S;
  const joy = K3.joystick(S);
  const P = S.P = { x: 0, y: 9, vx: 0, vy: 0, v: J_SPEED, dist: 0, turbo: 0, charges: 1, hit: 0, roll: 0, prop: 0 };
  S.q = null; S.collected = []; S.need = 1; S.missed = false; S.answered = false;
  const items = [], decos = [], parts = [];
  S.items = () => items;
  let plane, groundTex, riverTex, lines = [];
  const cache = {};
  const M = (c, o) => { const k = c + JSON.stringify(o || {}); return cache[k] || (cache[k] = K3.mat(c, o)); };
  const G = (k, f) => cache['g' + k] || (cache['g' + k] = f());
  const sprite = (c, s, o = 1, add = false) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.scale.set(s, s, 1); return m; };
  const shiny = (c, o = {}) => new THREE.MeshPhongMaterial({ color: c, shininess: 90, specular: new THREE.Color('#FFFFFF').multiplyScalar(.45), ...o });

  /* ---------- الواجهة ---------- */
  const hud = document.createElement('div'); hud.className = 'j3-hud';
  hud.innerHTML = '<div class="j3-alt"><i></i></div><div class="j3-turbo"><i></i><i></i><i></i></div>';
  const btns = document.createElement('div'); btns.className = 'j3-btns';
  btns.innerHTML = '<button class="j3-btn" aria-label="تيربو"><svg viewBox="0 0 24 24"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg></button>';
  S.wrap.append(hud, btns);
  const altI = hud.querySelector('.j3-alt i'), pips = [...hud.querySelectorAll('.j3-turbo i')], tBtn = btns.querySelector('.j3-btn');
  btns.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!S.started) { S.begin(); return; } turbo(); });

  /* ---------- الطائرة ---------- */
  function planeMesh(id) {
    const st = PLANE_STYLE[id] || PLANE_STYLE.classic;
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const paint = shiny(st.body), acc = shiny(st.accent), wingM = shiny(st.wing), dark = M('#25282E');
    const glass = new THREE.MeshPhongMaterial({ color: '#2B3A55', shininess: 120, specular: new THREE.Color('#FFFFFF'), transparent: true, opacity: .85 });
    const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); body.add(b); return b; };
    const fuselage = (r1, r2, len, m) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 20), m); f.rotation.x = Math.PI / 2; body.add(f); return f; };
    let prop = null;
    const flames = [];
    const propeller = (z, r = 1.1) => {
      const hub = new THREE.Mesh(new THREE.ConeGeometry(.28, .5, 16), acc); hub.rotation.x = -Math.PI / 2; hub.position.z = z - .25; body.add(hub);
      prop = new THREE.Group(); prop.position.z = z - .1;
      for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.16, r * 2, .05), dark); b.rotation.z = i * Math.PI / 2 + .3; prop.add(b); }
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 28), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false }));
      prop.add(disc); prop.userData.disc = disc;
      body.add(prop);
    };
    const tail = (z, h = .9, m = paint) => {
      const fin = box(.08, h, .8, m, 0, h / 2 + .2, z); fin.rotation.x = -.25;
      box(2.2, .07, .6, wingM, 0, .25, z + .1);
      box(.09, h * .4, .5, acc, 0, h * .8 + .2, z + .05);
    };
    switch (st.style) {
      case 'biplane': {
        /* ذات جناحين: دعامات بين الجناحين، مقعد مكشوف، مروحة */
        fuselage(.5, .3, 4, paint).position.z = .2;
        box(6.2, .1, 1.1, wingM, 0, -.2, -.3);
        box(6.6, .1, 1.1, wingM, 0, 1.1, -.4);
        for (const s of [-1, 1]) for (const x of [1.4, 2.8]) { const p = box(.06, 1.3, .06, dark, s * x, .45, -.3); }
        for (const s of [-1, 1]) box(.06, 1.3, .06, acc, s * .55, .45, -.6);
        box(.62, .3, .9, dark, 0, .45, .4);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(.22, 14, 10), shiny('#6D4C41')); helmet.position.set(0, .7, .45); body.add(helmet);
        box(.52, .14, .06, glass, 0, .68, .02);
        for (const s of [-1, 1]) { box(1.2, .02, .4, acc, s * 2.2, -.14, -.3); box(1.2, .02, .4, acc, s * 2.4, 1.16, -.4); }
        tail(2.0);
        for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .16, 16), dark); w.rotation.z = Math.PI / 2; w.position.set(s * .7, -.95, -.5); body.add(w); box(.05, .7, .05, dark, s * .6, -.6, -.5); }
        propeller(-1.85);
        break;
      }
      case 'mono': case 'seaplane': {
        fuselage(.55, .28, 4.4, paint);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(.55, 18, 12), paint); nose.scale.z = .8; nose.position.z = -2.2; body.add(nose);
        box(7, .14, 1.3, wingM, 0, .05, -.2);
        for (const s of [-1, 1]) { box(.5, .16, 1.32, acc, s * 3.25, .06, -.2); const l = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 6), new THREE.MeshBasicMaterial({ color: s < 0 ? '#FF3B30' : '#34C759' })); l.position.set(s * 3.52, .06, -.2); body.add(l); }
        const cab = new THREE.Mesh(new THREE.SphereGeometry(.48, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass); cab.scale.set(1, .9, 1.7); cab.position.set(0, .35, -.5); body.add(cab);
        box(.12, .02, 4.4, acc, 0, .56, 0);
        tail(2.0);
        if (st.style === 'seaplane') {
          /* عوّامتان للهبوط على الماء */
          for (const s of [-1, 1]) {
            const fl = new THREE.Mesh(new THREE.CylinderGeometry(.28, .2, 3.2, 14), shiny(st.accent)); fl.rotation.x = Math.PI / 2; fl.position.set(s * 1.3, -1.1, -.2); body.add(fl);
            const tip = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), shiny(st.accent)); tip.position.set(s * 1.3, -1.1, -1.8); body.add(tip);
            box(.06, .9, .06, dark, s * 1.15, -.55, -.9); box(.06, .9, .06, dark, s * 1.15, -.55, .5);
          }
        } else if (st.skis) {
          for (const s of [-1, 1]) { box(.22, .05, 1.8, shiny('#E8F0FA'), s * .8, -1, -.3); box(.05, .7, .05, dark, s * .7, -.65, -.3); }
        } else {
          for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .16, 16), dark); w.rotation.z = Math.PI / 2; w.position.set(s * .8, -.9, -.6); body.add(w); box(.05, .6, .05, dark, s * .75, -.6, -.6); }
        }
        propeller(-2.55);
        break;
      }
      case 'jet': {
        /* نفاثة: أجنحة مائلة، مدخلا هواء، وتوهج المحرك */
        fuselage(.42, .5, 5, paint);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(.42, 1.6, 18), paint); nose.rotation.x = -Math.PI / 2; nose.position.z = -3.3; body.add(nose);
        const ws = new THREE.Shape(); ws.moveTo(0, -1.2); ws.lineTo(3.6, .9); ws.lineTo(3.6, 1.4); ws.lineTo(0, 1.3); ws.closePath();
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(new THREE.ExtrudeGeometry(ws, { depth: .1, bevelEnabled: false }), wingM); w.rotation.x = Math.PI / 2; w.position.set(0, 0, .2); w.scale.x = s; body.add(w);
          const tipM = new THREE.Mesh(new THREE.BoxGeometry(.08, .1, .6), acc); tipM.position.set(s * 3.6, 0, 1.3); body.add(tipM);
          const inlet = new THREE.Mesh(new THREE.BoxGeometry(.35, .45, 1.6), dark); inlet.position.set(s * .55, -.1, -.6); body.add(inlet);
          const fin = box(.07, 1.1, 1.1, paint, s * .45, .7, 2.0); fin.rotation.z = s * -.3; fin.rotation.x = -.3;
          box(1.6, .06, .7, wingM, s * .9, .05, 2.2);
        }
        const cab = new THREE.Mesh(new THREE.SphereGeometry(.38, 18, 12), glass); cab.scale.set(1, .8, 2.4); cab.position.set(0, .38, -1.6); body.add(cab);
        box(.1, .02, 3.8, acc, 0, .45, .4);
        const noz = new THREE.Mesh(new THREE.CylinderGeometry(.42, .35, .5, 16), dark); noz.rotation.x = Math.PI / 2; noz.position.z = 2.7; body.add(noz);
        const f = sprite(st.glow || '#FF8A3D', 1.4, .8, true); f.position.z = 3.1; body.add(f); flames.push(f);
        const f2 = sprite('#FFFFFF', .6, .9, true); f2.position.z = 2.95; body.add(f2); flames.push(f2);
        break;
      }
      case 'paper': {
        /* طائرة ورقية مطوية: مثلثات بخط القلم */
        const tri = (pts, m) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.computeVertexNormals(); const mesh = new THREE.Mesh(geo, m); body.add(mesh); const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: '#2B4C7E' })); body.add(e); return mesh; };
        const pm = new THREE.MeshLambertMaterial({ color: '#FFFFFF', side: THREE.DoubleSide });
        const pm2 = new THREE.MeshLambertMaterial({ color: '#E8EEF8', side: THREE.DoubleSide });
        tri([0, 0, -2.6, -2.6, .25, 1.8, 0, 0, 1.8], pm);
        tri([0, 0, -2.6, 2.6, .25, 1.8, 0, 0, 1.8], pm);
        tri([0, 0, -2.6, 0, -.7, 1.8, 0, 0, 1.8], pm2);
        for (let i = 0; i < 4; i++) { const l = box(.02, .01, .02, M('#BFD3EA'), 0, 0, 0); l.visible = false; }
        const ruled = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.4, .14, .6), new THREE.Vector3(1.4, .14, .6), new THREE.Vector3(-2, .2, 1.2), new THREE.Vector3(2, .2, 1.2)]), new THREE.LineBasicMaterial({ color: '#E8A3A3' }));
        body.add(ruled);
        body.scale.setScalar(1.15);
        break;
      }
      case 'rocket': {
        /* سفينة فضاء صاروخية: أنف مخروطي، زعانف، ونافذة دائرية، ولهب أرجواني */
        fuselage(.6, .7, 4.2, paint);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(.6, 1.8, 20), shiny(st.accent)); nose.rotation.x = -Math.PI / 2; nose.position.z = -3; body.add(nose);
        const win = new THREE.Mesh(new THREE.CircleGeometry(.3, 20), glass); win.position.set(0, .45, -1.2); win.rotation.x = -Math.PI / 2 + .35; body.add(win);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(.32, .05, 8, 24), acc); ring.position.copy(win.position); ring.rotation.copy(win.rotation); body.add(ring);
        for (let i = 0; i < 4; i++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.2, 1.2), shiny(st.accent)); const a = i / 4 * Math.PI * 2 + Math.PI / 4; fin.position.set(Math.cos(a) * .9, Math.sin(a) * .9, 1.6); fin.rotation.z = a - Math.PI / 2; body.add(fin); }
        for (const s of [-1, 1]) { const w = box(2.2, .08, 1, wingM, s * 1.5, 0, .5); w.rotation.y = s * .2; }
        const noz = new THREE.Mesh(new THREE.CylinderGeometry(.5, .65, .5, 16), dark); noz.rotation.x = Math.PI / 2; noz.position.z = 2.35; body.add(noz);
        const f = sprite(st.glow, 1.8, .9, true); f.position.z = 2.9; body.add(f); flames.push(f);
        const f2 = sprite('#FFFFFF', .8, .9, true); f2.position.z = 2.7; body.add(f2); flames.push(f2);
        break;
      }
    }
    /* خطوط بخار من أطراف الأجنحة */
    g.userData = { body, prop, flames, style: st.style };
    return g;
  }

  /* ---------- الأرض والمشهد ---------- */
  function water() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#3FA9D8'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    for (let i = 0; i < 18; i++) { const x = K3.rnd(0, 128), y = K3.rnd(0, 128); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y - 3, x + 12, y); g.stroke(); }
    const t = K3.texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function mesa(th) {
    /* هضبة صخرية عالية بطبقات ألوان */
    const g = new THREE.Group(), h = K3.rnd(8, 18), r = K3.rnd(3, 6);
    const cols = th.sketch ? ['#FFFFFF', '#EEF3FA', '#DCE3EC'] : th.dark ? ['#2A2A55', '#363670', '#22224A'] : th.deco === 'pines' || th.deco === 'crystals' ? ['#C9D6E8', '#E3EAF3', '#B8C6D8'] : ['#B5793E', '#C98A4E', '#A0672F'];
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(G('mesa' + i, () => new THREE.CylinderGeometry(1 - i * .08, 1.05 - i * .06, 1, 9)), M(cols[i])); m.scale.set(r, h / 3, r); m.position.y = h / 6 + i * h / 3; g.add(m); }
    const top = new THREE.Mesh(G('mesatop', () => new THREE.CylinderGeometry(.84, .84, .3, 9)), M(th.ground)); top.scale.set(r, 1, r); top.position.y = h + .1; g.add(top);
    if (!th.dark && th.deco !== 'space') for (let i = 0; i < 3; i++) { const t = K3.prop(th, 1); t.position.set(K3.rnd(-r * .5, r * .5), h + .2, K3.rnd(-r * .5, r * .5)); g.add(t); }
    return g;
  }
  function field(th) {
    const g = new THREE.Group();
    const base = new THREE.Color(th.ground);
    const cols = [base.clone().offsetHSL(.03, .05, -.06), base.clone().offsetHSL(-.04, .08, .05), base.clone().offsetHSL(.08, -.05, .02), base.clone().offsetHSL(0, 0, -.1)];
    const w = K3.rnd(10, 18), d = K3.rnd(12, 22);
    const m = new THREE.Mesh(G('field', () => new THREE.PlaneGeometry(1, 1)), M('#' + cols[Math.floor(Math.random() * cols.length)].getHexString()));
    m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); m.position.y = .03; g.add(m);
    /* خطوط حراثة */
    const n = Math.floor(w / 2.2);
    for (let i = 0; i < n; i++) { const l = new THREE.Mesh(G('furrow', () => new THREE.PlaneGeometry(.25, 1)), M('#' + base.clone().offsetHSL(0, 0, -.16).getHexString())); l.rotation.x = -Math.PI / 2; l.scale.y = d * .92; l.position.set(-w / 2 + (i + .5) * w / n, .04, 0); g.add(l); }
    return g;
  }
  function grove(th) {
    const g = new THREE.Group(), n = 4 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) { const t = K3.prop(th, K3.rnd(1.8, 2.8)); t.position.set(K3.rnd(-5, 5), 0, K3.rnd(-5, 5)); g.add(t); }
    return g;
  }
  function addDeco(D) {
    const th = K3.theme(), r = Math.random();
    let g, x;
    if (!th.dark && th.deco !== 'space' && th.deco !== 'paper' && r < .3) { g = field(th); x = (Math.random() < .5 ? -1 : 1) * K3.rnd(0, 60); }
    else if (r < .48) { g = grove(th); x = (Math.random() < .5 ? -1 : 1) * K3.rnd(J_X + 5, 62); }
    else if (r < .6) { g = mesa(th); x = (Math.random() < .5 ? -1 : 1) * K3.rnd(J_X + 8, J_X + 45); }
    else if (r < .72) { g = K3.cloud(K3.rnd(1.8, 3.2), th.dark ? '#4A5A90' : '#FFFFFF', .9); x = K3.rnd(-40, 40); g.position.y = K3.rnd(24, 34); g.userData.cloud = true; }
    else { g = K3.prop(th, K3.rnd(2, 3.4)); x = (Math.random() < .5 ? -1 : 1) * K3.rnd(J_X + 7, 66);   /* الأشجار والبيوت خارج مجال الطيران، فلا تخترقها الطائرة */ }
    g.position.x = x;
    g.position.z = -9999; S.env.add(g);   /* يولد بعيدًا جدًا حتى يُوضع في مكانه في الإطار التالي، فلا يظهر لحظة عند الطائرة */
    decos.push({ g, D });
  }

  /* ---------- الحلقات والعوائق ---------- */
  function ring(a, th) {
    const g = new THREE.Group();
    const gold = new THREE.MeshPhongMaterial({ color: th.gold, emissive: new THREE.Color(th.gold).multiplyScalar(.35), shininess: 100, specular: new THREE.Color('#FFFFFF') });
    const spin = new THREE.Group(); g.add(spin);
    spin.add(new THREE.Mesh(G('jring', () => new THREE.TorusGeometry(RING_R, .28, 12, 48)), gold));
    for (let i = 0; i < 10; i++) { const l = sprite('#FFFFFF', .7, .9, true); const t = i / 10 * Math.PI * 2; l.position.set(Math.cos(t) * RING_R, Math.sin(t) * RING_R, .2); spin.add(l); }
    g.add(sprite(th.gold, 8, .2, true));
    const pl = K3.plate(a.t, 7, 2, { px: 110 }); pl.position.y = RING_R + 2; g.add(pl);
    g.userData = { a, pl, spin };
    return g;
  }
  function balloon(th) {
    const g = new THREE.Group();
    const cols = [['#E53935', '#FDD835'], ['#1E88E5', '#FFFFFF'], ['#8E24AA', '#FFB300'], ['#43A047', '#FFF59D']][Math.floor(Math.random() * 4)];
    for (let i = 0; i < 8; i++) { const seg = new THREE.Mesh(G('bal' + i, () => new THREE.SphereGeometry(2.4, 6, 14, i / 8 * Math.PI * 2, Math.PI * 2 / 8)), M(cols[i % 2])); seg.scale.y = 1.2; seg.position.y = 3; g.add(seg); }
    const neck = new THREE.Mesh(G('baln', () => new THREE.CylinderGeometry(.6, .9, 1, 12)), M(cols[0])); neck.position.y = .3; g.add(neck);
    for (const s of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const rope = new THREE.Mesh(G('balr', () => new THREE.CylinderGeometry(.02, .02, 1.6, 4)), M('#5D4037')); rope.position.set(s[0] * .4, -.6, s[1] * .4); g.add(rope); }
    const basket = new THREE.Mesh(G('balb', () => new THREE.BoxGeometry(1, .8, 1)), M('#8D6E63')); basket.position.y = -1.6; g.add(basket);
    g.userData.col = [{ y: 3, r: 2.6 }, { y: -1.4, r: .8 }];
    return g;
  }
  function mine() {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(G('mine', () => new THREE.IcosahedronGeometry(.9, 1)), shiny('#37474F')));
    for (let i = 0; i < 12; i++) { const sp = new THREE.Mesh(G('spike', () => new THREE.ConeGeometry(.16, .7, 6)), M('#90A4AE')); const v = new THREE.Vector3(K3.rnd(-1, 1), K3.rnd(-1, 1), K3.rnd(-1, 1)).normalize(); sp.position.copy(v).multiplyScalar(1); sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); g.add(sp); }
    const light = sprite('#FF3B30', 1, 1, true); g.add(light);
    g.userData = { light, col: [{ y: 0, r: 1.4 }] };
    return g;
  }
  function turbine(th) {
    const g = new THREE.Group(), h = K3.rnd(12, 17);
    const tower = new THREE.Mesh(G('tw', () => new THREE.CylinderGeometry(.25, .55, 1, 12)), M('#ECEFF1')); tower.scale.y = h; tower.position.y = h / 2; g.add(tower);
    const nac = new THREE.Mesh(G('twn', () => new THREE.BoxGeometry(.8, .8, 1.8)), M('#CFD8DC')); nac.position.set(0, h, .2); g.add(nac);
    const rot = new THREE.Group(); rot.position.set(0, h, -.8); g.add(rot);
    rot.add(new THREE.Mesh(G('twh', () => new THREE.SphereGeometry(.4, 12, 10)), M('#ECEFF1')));
    for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(G('twb', () => new THREE.BoxGeometry(.35, 6, .1)), M('#FFFFFF')); b.geometry.translate(0, 0, 0); const arm = new THREE.Group(); arm.rotation.z = i / 3 * Math.PI * 2; b.position.y = 3.1; arm.add(b); const tip = new THREE.Mesh(G('twt', () => new THREE.BoxGeometry(.36, .8, .11)), M('#E53935')); tip.position.y = 5.7; arm.add(tip); rot.add(arm); }
    const base = new THREE.Mesh(G('twbase', () => new THREE.CylinderGeometry(2.2, 2.8, 1.2, 10)), M(th.ground2)); base.position.y = .5; g.add(base);
    g.userData = { rot, h, col: [{ y: h, r: 6.2, blades: true }, { y: h * .7, r: .7 }, { y: h * .4, r: .8 }, { y: h * .12, r: 1 }] };
    return g;
  }
  function storm() {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(G('st', () => new THREE.IcosahedronGeometry(1, 1)), M('#5B6475')); const s = K3.rnd(1.6, 2.6); c.scale.set(s, s * .7, s); c.position.set(K3.rnd(-2.6, 2.6), K3.rnd(-.6, .6), K3.rnd(-1.5, 1.5)); g.add(c); }
    const bolt = new THREE.Mesh(G('bolt', () => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.5, -1.6); s.lineTo(.1, -1.6); s.lineTo(.6, -3.4); s.lineTo(-.3, -1.3); s.lineTo(.1, -1.3); s.lineTo(-.2, 0); s.closePath(); return new THREE.ShapeGeometry(s); }), new THREE.MeshBasicMaterial({ color: '#FFF59D', side: THREE.DoubleSide, transparent: true }));
    bolt.position.y = -1; bolt.scale.setScalar(1.6); g.add(bolt);
    const flash = sprite('#FFFDE7', 9, 0, true); g.add(flash);
    g.userData = { bolt, flash, col: [{ y: 0, r: 3.4 }], soft: true };
    return g;
  }
  function arch(th) {
    /* قوس صخري: يُعبر من فتحته الوسطى */
    const g = new THREE.Group();
    const rock = M(th.dark ? '#3A3570' : th.deco === 'pines' || th.deco === 'crystals' ? '#B8C6D8' : '#A87B4F');
    for (const s of [-1, 1]) { const p = new THREE.Mesh(G('archp', () => new THREE.CylinderGeometry(1.6, 2.2, 1, 8)), rock); p.scale.y = 30; p.position.set(s * 7, 6, 0); g.add(p); }
    const top = new THREE.Mesh(G('archt', () => new THREE.TorusGeometry(7, 1.6, 8, 20, Math.PI)), rock); top.position.y = 21; g.add(top);
    const vines = new THREE.Mesh(G('archv', () => new THREE.TorusGeometry(7.1, .5, 6, 20, Math.PI)), M(th.wall)); vines.position.set(0, 21, .9); g.add(vines);
    g.userData = { col: [{ x: -7, r: 2.2, pillar: true }, { x: 7, r: 2.2, pillar: true }, { y: 27.5, r: 2, x: 0, beam: true }] };
    return g;
  }
  function turboOrb() {
    const g = new THREE.Group();
    const core = new THREE.Mesh(G('torb', () => new THREE.OctahedronGeometry(.7, 0)), shiny('#1E88E5', { emissive: new THREE.Color('#0D47A1') }));
    g.add(core); g.add(sprite('#7DF9FF', 3, .55, true));
    g.userData = { core, col: [{ y: 0, r: 1.6 }] };
    return g;
  }
  function spawnSet(D0, D1) {
    const th = K3.theme();
    for (let D = D0; D < D1; D += K3.rnd(20, 30)) {
      const r = Math.random();
      let g, kind, x = K3.rnd(-J_X + 3, J_X - 3), y = K3.rnd(J_Y0 + 2, J_Y1 - 3);
      if (r < .22) { kind = 'balloon'; g = balloon(th); }
      else if (r < .4) { kind = 'mine'; g = mine(); }
      else if (r < .56) { kind = 'turbine'; g = turbine(th); y = 0; }
      else if (r < .68) { kind = 'storm'; g = storm(); }
      else if (r < .78) { kind = 'arch'; g = arch(th); x = K3.rnd(-J_X + 9, J_X - 9); y = 0; }
      else { kind = 'turbo'; g = turboOrb(); }
      g.position.set(x, y, 0);
      g.position.z = -9999; S.env.add(g);
      items.push({ kind, g, D, x, y, done: false, t: Math.random() * 6 });
    }
  }
  /* حلقة واحدة لكل إجابة، في موضع ومسافة مختلفين (كالتزلج) */
  function spawnRow(D) {
    const th = K3.theme();
    if (!S.queue || S.queue.q !== S.q || !S.queue.list.length) S.queue = { q: S.q, list: shuffle(mixAnswers(S.q, Infinity, S.collected)) };
    S.queue.list = S.queue.list.filter(a => !S.collected.includes(a.t));
    if (!S.queue.list.length) S.queue.list = shuffle(mixAnswers(S.q, Infinity, S.collected));
    const a = S.queue.list.shift();
    /* بعيدة عن السابقة بما يكفي لتتغير، وقريبة بما يكفي ليُلحق بها بين حلقتين */
    const L = S.lastRing || [P.x, P.y];
    let x, y, tries = 0, d;
    do { x = K3.rnd(-J_X + 5, J_X - 5); y = K3.rnd(J_Y0 + 3, J_Y1 - 5); d = Math.hypot(x - L[0], y - L[1]); tries++; }
    while ((d < 8 || d > 17) && tries < 40);
    S.lastRing = [x, y];
    const row = { kind: 'row', D, q: S.q, rings: [], done: false, g: new THREE.Group() };
    const rg = ring(a, th); rg.position.set(x, y, 0); row.g.add(rg); row.rings.push(rg);
    row.g.position.z = -9999; S.env.add(row.g);
    if (S.lastRowD != null && D - S.lastRowD > 40) spawnSet(S.lastRowD + 18, D - 18);
    items.push(row);
    S.lastRowD = D;
  }
  function fillRows() {
    while (items.filter(it => it.kind === 'row' && !it.done && !it.dead && it.q === S.q).length < 3)
      spawnRow(Math.max(P.dist + 90, (S.lastRowD || P.dist) + K3.rnd(60, 80)));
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
  S.onTheme = th => {
    items.length = decos.length = parts.length = 0; lines = [];
    groundTex = K3.groundTexture(th, 10); groundTex.repeat.set(24, 24);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), K3.mat(th.ground, { map: groundTex }));
    ground.rotation.x = -Math.PI / 2; ground.position.z = -120; S.env.add(ground);
    riverTex = water(); riverTex.repeat.set(2, 40);
    S.river = null;   /* لا نهر ولا ممر مرسوم تحت الطائرة: أرض مفتوحة */
    K3.horizon(S, th, { radius: 150 });
    K3.weather(S, th, { w: 30, h: 24, d: 80, cz: -30 });
    for (let D = P.dist - 10; D < P.dist + J_VIEW; D += 4) addDeco(D + K3.rnd(-3, 3));
    plane = planeMesh(Play.cfg.theme); S.env.add(plane);
    S.trails = [];
    for (let i = 0; i < 40; i++) { const t = sprite('#FFFFFF', .35, 0); S.env.add(t); S.trails.push({ m: t, life: 0 }); }
    for (let i = 0; i < 40; i++) { const l = new THREE.Mesh(G('line', () => new THREE.BoxGeometry(.04, .04, 1)), new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthWrite: false })); resetLine(l, true); S.env.add(l); lines.push(l); }
    S.lastRowD = null;
    if (S.q && !S.answered) fillRows();
  };
  function resetLine(l, any) { l.userData.ox = K3.rnd(-12, 12); l.userData.oy = K3.rnd(-6, 8); l.userData.z = any ? K3.rnd(-50, 6) : -50; l.scale.z = K3.rnd(3, 7); }

  function turbo() {
    if (!S.started || Play.finished || P.turbo > 0 || P.charges <= 0) return;
    P.charges--; P.turbo = 3; FX.play('ok');
  }
  K3.controls(S, { hold: joy.hold });
  const onKey = e => {
    if (!S.wrap.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (e.repeat || !S.started) return;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyT') turbo();
  };
  document.addEventListener('keydown', onKey);

  function hurt(soft) {
    if (P.hit > 0) return;
    P.hit = soft ? .8 : 1.3; P.v *= soft ? .7 : .5;
    FX.play(soft ? 'nope' : 'bad');
    Play.board.classList.remove('shake'); void Play.board.offsetWidth; Play.board.classList.add('shake');
    for (let i = 0; i < 8; i++) puff(P.x, P.y, .5, soft ? '#9AA4B4' : '#BDBDBD', 1);
  }
  function puff(x, y, z, c, s) {
    const m = sprite(c, s, .6); m.position.set(x, y, z); S.env.add(m);
    parts.push({ m, life: .9, max: .9, v: new THREE.Vector3(K3.rnd(-2, 2), K3.rnd(-1, 2), K3.rnd(0, 3)) });
  }
  function passRow(row) {
    row.done = true;
    if (row.q !== S.q || S.answered || Play.roundDone) return;
    const r = row.rings.find(g => Math.hypot(g.position.x - P.x, g.position.y - P.y) < RING_R);
    if (!r) return;
    const a = r.userData.a, wp = new THREE.Vector3(r.position.x, r.position.y + RING_R + 2, 0); row.g.localToWorld(wp);
    if (a.ok) {
      K3.tint(r, '#4CAF50', .6); r.userData.win = 1;
      P.charges = Math.min(3, P.charges + 1);
      S.collected.push(a.t);
      Play.right(a.t); if (S.paint) S.paint(S.collected.length);
      if (S.collected.length < S.need) { K3.burstAt(S, wp, true, '✓'); FX.play('good'); return; }
      S.answered = true;
      K3.burstAt(S, wp, true, S.missed ? '✓' : '+١');
      FX.play('ok');
      Play.finish(S.missed ? 0 : 1, { delay: 1100 });
    } else {
      K3.tint(r, '#C0392B', .7); r.userData.broken = 1;
      S.missed = true;
      K3.burstAt(S, wp, false);
      FX.play('bad');
      Play.mistake(a.t);
    }
  }
  S.setQuestion = q => {
    S.q = q; S.collected = []; S.missed = false; S.answered = false;
    S.need = needAll(q) ? answersOf(q).length : 1;
    if (!plane) return;
    items.filter(it => it.kind === 'row' && !it.done).forEach(it => { S.env.remove(it.g); it.dead = true; });
    S.lastRowD = null;
    fillRows();
  };
  function collide(it, dz) {
    const cs = it.g.userData.col; if (!cs) return false;
    const wing = (plane && plane.userData.style === 'paper') ? 2.4 : 3.1;
    const hx = wing * Math.abs(Math.cos(P.roll)) + .35, hy = .45 + wing * Math.abs(Math.sin(P.roll));
    const boxHit = (cx, cy, rad) => {
      const qx = Math.max(-hx, Math.min(hx, cx - P.x)), qy = Math.max(-hy, Math.min(hy, cy - P.y));
      return Math.hypot(cx - P.x - qx, cy - P.y - qy) < rad;
    };
    return cs.some(c => {
      if (Math.abs(dz) > (c.r || 1) * .8 + 1.2) return false;
      if (c.pillar) return Math.abs(P.x - (it.x + c.x)) < c.r + hx * .9 && P.y < 22;
      if (c.beam) return Math.abs(P.y - c.y) < c.r + hy && Math.abs(P.x - it.x) < 8.5;
      if (c.blades) {
        /* المروحة: الاصطدام بالشفرات فقط لا بالدائرة كلها */
        const dx = P.x - it.x, dy = P.y - (it.y + c.y), d = Math.hypot(dx, dy);
        if (d > c.r + hx) return false;
        if (d < 1.2) return true;
        const ang = Math.atan2(dx, dy), rot = it.g.userData.rot.rotation.z;
        for (let i = 0; i < 3; i++) { let k = ang + rot + i / 3 * Math.PI * 2; k = Math.atan2(Math.sin(k), Math.cos(k)); if (Math.abs(k) * d < .5 + Math.min(hx, hy) * .8) return true; }
        return false;
      }
      return boxHit(it.x + (c.x || 0), it.y + c.y, c.r * .9);
    });
  }

  S.onFrame = dt => {
    if (!plane) return;
    const live = S.started && !Play.finished;
    const inp = live ? joy.read() : { x: 0, z: 0 };
    P.turbo = Math.max(0, P.turbo - dt); P.hit = Math.max(0, P.hit - dt);
    const top = live ? (P.turbo > 0 ? J_TURBO : J_SPEED) : (S.started ? 0 : 6);
    P.v += (top - P.v) * Math.min(1, dt * (P.turbo > 0 ? 2.5 : 1));
    const v = P.v;
    P.dist += v * dt;
    /* يمين ويسار وأعلى وأسفل فقط، والتقدم للأمام إجباري */
    P.vx += (inp.x * 13 - P.vx) * Math.min(1, dt * 3.5);
    P.vy += (-inp.z * 9 - P.vy) * Math.min(1, dt * 3.5);
    P.x = Math.max(-J_X, Math.min(J_X, P.x + P.vx * dt));
    P.y = Math.max(J_Y0, Math.min(J_Y1, P.y + P.vy * dt));
    if (!S.started) P.y = 9 + Math.sin(S.t * 1.5) * .4;
    const U = plane.userData;
    P.roll += (-P.vx * .07 - P.roll) * Math.min(1, dt * 5);
    plane.position.set(P.x, P.y, 0);
    plane.rotation.set(P.vy * .035 + (P.hit > 0 ? Math.sin(S.t * 30) * .08 : 0), -P.vx * .015, P.roll + (P.hit > 0 ? Math.sin(S.t * 22) * .2 : 0));
    plane.visible = !(P.hit > 0 && Math.floor(S.t * 18) % 2);
    if (U.prop) { U.prop.rotation.z += dt * (30 + v); U.prop.userData.disc.material.opacity = .1 + Math.min(.15, v / 300); }
    U.flames.forEach((f, i) => { const k = P.turbo > 0 ? 1.8 : 1; f.scale.setScalar((i % 2 ? .7 : 1.5) * k * (.85 + Math.random() * .3)); f.material.opacity = P.turbo > 0 ? 1 : .8; });
    /* خطا بخار من الجناحين، وأطول في التيربو */
    if (live && (P.turbo > 0 || Math.abs(P.vx) > 6 || Math.random() < .5)) {
      for (const s of [-1, 1]) {
        const t = S.trails.find(t => t.life <= 0);
        if (t) { const wx = s * (U.style === 'paper' ? 2.6 : 3.4); t.m.position.set(P.x + wx * Math.cos(P.roll), P.y + wx * Math.sin(P.roll) * (s > 0 ? 1 : 1), 1.2); t.life = 1; }
      }
    }
    S.trails.forEach(t => { if (t.life <= 0) { t.m.material.opacity = 0; return; } t.life -= dt * (P.turbo > 0 ? 1.2 : 2); t.m.position.z += v * dt; t.m.material.opacity = t.life * .5; t.m.scale.setScalar(.3 + (1 - t.life) * .5); });
    /* الأرض والنهر */
    groundTex.offset.y += v * dt / (420 / 24);
    if (riverTex) riverTex.offset.y += (v * dt + dt * 2) / (420 / 40);
    for (let i = decos.length - 1; i >= 0; i--) {
      const d = decos[i], z = P.dist - d.D;
      d.g.position.z = z; d.g.visible = !camBlock(d.g, z);
      if (d.g.userData.cloud) d.g.position.x += dt * .5;
      if (z > 20) { S.env.remove(d.g); decos.splice(i, 1); addDeco(d.D + J_VIEW + 20); }
    }
    /* العناصر */
    let far = P.dist;
    items.forEach(it => {
      if (it.dead) return;
      const z = P.dist - it.D;
      it.g.position.z = z; it.t += dt; if (it.kind !== 'row') it.g.visible = !camBlock(it.g, z);
      far = Math.max(far, it.D);
      if (it.kind === 'row') {
        it.rings.forEach(r => { r.userData.spin.rotation.z += dt * .6; if (r.userData.broken) { r.scale.multiplyScalar(1 - dt * 2.5); r.rotation.y += dt * 5; } if (r.userData.win) { if (r.scale.x < 1.5) r.scale.multiplyScalar(1 + dt * 1.2); else r.visible = false; } });
        if (!it.done && z >= 0) passRow(it);
        return;
      }
      const u = it.g.userData;
      if (it.kind === 'balloon') { it.g.position.y = it.y + Math.sin(it.t * .8) * .6; }
      if (it.kind === 'mine') { it.g.rotation.y += dt; it.g.rotation.x += dt * .6; it.g.position.y = it.y + Math.sin(it.t * 1.6) * .5; u.light.material.opacity = Math.floor(it.t * 3) % 2 ? 1 : .2; }
      if (it.kind === 'turbine') u.rot.rotation.z += dt * 1.6;
      if (it.kind === 'storm') { const f = Math.max(0, Math.sin(it.t * 2.3) * 3 - 2.4); u.flash.material.opacity = f; u.bolt.material.opacity = f > .1 ? 1 : 0; }
      if (it.kind === 'turbo') { u.core.rotation.y += dt * 3; u.core.rotation.x += dt; }
      if (!it.done && Math.abs(z) < 8 && collide(it, z)) {
        it.done = true;
        if (it.kind === 'turbo') { P.charges = Math.min(3, P.charges + 1); FX.play('good'); S.env.remove(it.g); it.dead = true; }
        else hurt(it.kind === 'storm');
      }
    });
    for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.dead || P.dist - it.D > 25) { S.env.remove(it.g); items.splice(i, 1); } }
    if (live && S.q && !S.answered && !Play.roundDone) fillRows();
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.life -= dt; const k = Math.max(0, p.life / p.max); p.m.position.addScaledVector(p.v, dt); p.m.position.z += v * dt; p.m.scale.setScalar(1 + (1 - k) * 2.5); p.m.material.opacity = k * .5; if (p.life <= 0) { S.env.remove(p.m); parts.splice(i, 1); } }
    const lk = Math.max(0, (v - 32) / 22) + (P.turbo > 0 ? .3 : 0);
    lines.forEach(l => { l.userData.z += v * 2 * dt; l.position.set(P.x + l.userData.ox, P.y + l.userData.oy, l.userData.z); l.material.opacity = Math.min(.5, lk * .5); if (l.userData.z > 8) resetLine(l); });
    /* الكاميرا خلف الطائرة */
    const sh = P.hit * .15 + (P.turbo > 0 ? .05 : 0);
    camera.position.x += (P.x * .85 - camera.position.x) * Math.min(1, dt * 4) + K3.rnd(-sh, sh);
    camera.position.y += (P.y + 2.4 - camera.position.y) * Math.min(1, dt * 4) + K3.rnd(-sh, sh);
    camera.position.z = 9 + (P.turbo > 0 ? 1.2 : 0);
    camera.lookAt(P.x * .9, P.y + .6, -16);
    camera.up.set(Math.sin(P.roll * .12), 1, 0).normalize();
    camera.fov += ((62 + (v - J_SPEED) * .35) - camera.fov) * Math.min(1, dt * 3); camera.updateProjectionMatrix();
    altI.style.bottom = ((P.y - J_Y0) / (J_Y1 - J_Y0) * 88) + 'px';
    pips.forEach((p, i) => { p.classList.toggle('on', i < P.charges); p.classList.toggle('burn', P.turbo > 0 && i === P.charges); });
    tBtn.classList.toggle('off', P.charges <= 0 && P.turbo <= 0);
  };
  S.size();
  return S;
}

Play.register({
  settings: ['lives', 'timer'],
  label: q => q.q,
  answer: q => answersOf(q).join('، '),
  round(q, i) {
    if (i === 0 || !JET || !JET.wrap.isConnected) {
      if (JET) JET.wrap.remove();
      JET = jetScene();
      Play.board.appendChild(JET.wrap);
      JET.size();
    }
    JET.paint = needHead(q.q, needAll(q) ? answersOf(q).length : 1);
    qOver(JET.wrap, JET.paint.el);
    K3.fonts.then(() => JET.setQuestion(q));
  },
});

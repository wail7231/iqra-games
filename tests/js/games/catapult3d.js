/* المنجنيق والقلعة (ثلاثي الأبعاد) — منجنيق خشبي يرمي حجارة على أبراج من مكعبات، وكل برج يرفع علمًا عليه إجابة.
   السحب بالفأرة معكوس كالمقلاع: السحب يمينًا يوجّه الرمية يسارًا والعكس (والأسهم مباشرة)، والسحب إلى الأسفل يشدّ الذراع: كلما زاد السحب زادت القوة،
   ونقاط بيضاء ترسم مسار الحجر قبل الإفلات. على لوحة المفاتيح: المسافة اضغط مطوّلًا للشد ثم أفلت.
   إصابة برج الإجابة الصحيحة تُسقط مكعباته ويطير علمه (نقطة إن كان أول اختيار)، والخاطئ يحمرّ ويرتد الحجر ويُنقص قلبًا.
   الشكل يتبع قالب الشكل. */
'use strict';

let CATA = null;
const CP = { g: 14, base: new THREE.Vector3(0, 0, 6.6) };

function catapultScene() {
  const S = K3.create({ fov: 50, fogNear: 34, fogFar: 95, ratio: .6, maxH: 540 });
  const { scene, camera } = S;
  const field = new THREE.Group();
  scene.add(field);
  let towers = [], blocks = [], stone = null, cat = null, dots = [], dust = [], decor = [];
  const A = { yaw: 0, power: 0, pulling: false, sx: 0, sy: 0, yaw0: 0 };
  S.q = null; S.collected = []; S.need = 1; S.missed = false; S.answered = false;
  camera.position.set(0, 7, 15.6);
  camera.lookAt(0, .2, -4);

  /* ---------- نقوش مرسومة: ألواح خشب وحجارة مرصوفة (رمادية فاتحة تأخذ لون الخامة) ---------- */
  function drawTex(w, h, paint, rx = 1, ry = 1) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
    return t;
  }
  const grey = v => `rgb(${v},${v},${v})`;
  const woodTex = () => drawTex(128, 128, g => {
    g.fillStyle = grey(225); g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 46; i++) { const y = Math.random() * 128; g.strokeStyle = `rgba(60,30,10,${K3.rnd(.08, .3)})`; g.lineWidth = K3.rnd(.6, 2); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + K3.rnd(-5, 5), 88, y + K3.rnd(-5, 5), 128, y); g.stroke(); }
    for (let i = 0; i < 2; i++) { const x = K3.rnd(20, 108), y = K3.rnd(20, 108); for (let k = 4; k > 0; k--) { g.strokeStyle = 'rgba(60,30,10,.4)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, k * 2.6, k * 1.5, 0, 0, 7); g.stroke(); } }
  });
  const brickTex = (nx, ny, rx = 1, ry = 1) => drawTex(256, 128, g => {
    g.fillStyle = grey(140); g.fillRect(0, 0, 256, 128);
    const bw = 256 / nx, bh = 128 / ny;
    for (let y = 0; y < ny; y++) for (let x = -1; x < nx; x++) {
      const X = x * bw + (y % 2 ? bw / 2 : 0), Y = y * bh, v = Math.round(K3.rnd(196, 248));
      for (const o of x < 0 ? [0, 256] : [0]) { g.fillStyle = grey(x < 0 ? 222 : v); g.beginPath(); g.roundRect(X + o + 2, Y + 2, bw - 4, bh - 4, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(X + o + 5, Y + 4, bw - 10, 2.5); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(X + o + 5, Y + bh - 6, bw - 10, 2.5); }
    }
  }, rx, ry);

  /* دمج القطع الثابتة ذات الخامة الواحدة في شكل واحد، فتبقى اللعبة خفيفة رغم كثرة التفاصيل */
  function bake(root, keep = []) {
    const by = new Map(), old = [];
    root.updateMatrixWorld(true);
    const inv = root.matrixWorld.clone().invert();
    (function walk(o) {
      if (keep.includes(o)) return;
      if (o.isMesh) { if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(o); old.push(o); }
      o.children.forEach(walk);
    })(root);
    for (const [mat, list] of by) {
      const parts = list.map(o => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); });
      const out = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const arr = new Float32Array(parts.reduce((n, g) => n + g.attributes.position.count, 0) * size); let at = 0;
        for (const g of parts) { arr.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
        out.setAttribute(name, new THREE.BufferAttribute(arr, size));
      }
      const m = new THREE.Mesh(out, mat); m.castShadow = m.receiveShadow = true; root.add(m);
    }
    old.forEach(o => { o.parent.remove(o); o.geometry.dispose(); });
  }
  const drop = o => { field.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); };

  S.onTheme = th => {
    K3.clear(field);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), K3.mat(th.ground, { map: K3.groundTexture(th, 30) }));
    ground.rotation.x = -Math.PI / 2; ground.position.z = -10; field.add(ground);
    /* ممر ترابي من المنجنيق نحو الأبراج، وسور حجري منخفض خلف الأبراج */
    const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 22), K3.mat(th.path, { transparent: true, opacity: .7 })); path.rotation.x = -Math.PI / 2; path.position.set(0, .01, 0); field.add(path);
    for (let x = -16; x <= 16; x += 2) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.1, .8), K3.mat(th.dark ? '#3A4A80' : '#9C8F80', { flatShading: true })); st.position.set(x, .55, -34); field.add(st); }
    K3.scatter(field, th, { x0: -30, x1: 30, z0: -35, z1: 16, count: 700, avoid: (x, z) => Math.abs(x) < 2.2 && z > -10 });
    for (let i = 0; i < 26; i++) { const a = Math.PI * (1 + i / 25), r = K3.rnd(24, 34); const p = K3.prop(th, K3.rnd(1.6, 2.6)); p.position.set(Math.cos(a) * r, 0, Math.sin(a) * r - 8); field.add(p); }
    for (let i = 0; i < 8; i++) { const p = K3.prop(th, K3.rnd(1, 1.6)); p.position.set((i % 2 ? 1 : -1) * K3.rnd(7, 14), 0, K3.rnd(-4, 12)); field.add(p); }
    K3.horizon(S, th, { radius: 80 });
    K3.weather(S, th, { w: 24, h: 14, d: 40, cz: -8 });
    if (cat) scene.remove(cat);
    cat = makeCatapult(th);
    scene.add(cat);
    for (const d of dots) scene.remove(d);
    dots = [];
    for (let i = 0; i < 16; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), K3.glow(K3.aimColor(th), { transparent: true, opacity: .85 })); d.visible = false; scene.add(d); dots.push(d); }
    if (S.q) buildTowers(towers.map(t => ({ a: t.a, state: t.state })));
  };

  /* ---------- المنجنيق: هيكل خشبي مربوط بالحديد والحبال، وعجلات بأسياخ، وبكرة شدّ، وذراع بسلّة فيها الحجر ---------- */
  function makeCatapult(th) {
    const g = new THREE.Group(), tex = woodTex();
    const wood = K3.mat('#B0763F', { map: tex }), light = K3.mat('#CE9657', { map: tex }), dark = K3.mat('#7A5232', { map: tex });
    const iron = new THREE.MeshPhongMaterial({ color: '#565C6B', shininess: 70, specular: '#9AA3B5' }), gold = new THREE.MeshPhongMaterial({ color: th.gold, shininess: 90, specular: '#FFFFFF' }), cloth = K3.mat(th.accent, { side: THREE.DoubleSide }), ropeM = K3.mat('#D8B978');
    const put = (geo, m, x, y, z, p = g, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o; };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n);
    const stud = new THREE.SphereGeometry(.05, 8, 6), H = Math.PI / 2, wheels = [];
    for (const sx of [-1, 1]) {
      put(box(.3, .34, 3.5), wood, sx * .9, .62, 0);
      for (const z of [-1.5, -.5, .5, 1.5]) { put(box(.35, .39, .12), iron, sx * .9, .62, z); put(stud, gold, sx * 1.08, .62, z); }
      for (const z of [-1.76, 1.76]) put(cyl(.1, .2, .16, 6), iron, sx * .9, .62, z, g, Math.sign(z) * H);
      /* العجلة: إطار خشبي بطوق حديد، وثمانية أسياخ، وصرّة ذهبية */
      for (const z of [-1.12, 1.12]) {
        const w = new THREE.Group(); w.position.set(sx * 1.24, .52, z); g.add(w); wheels.push(w);
        put(new THREE.TorusGeometry(.43, .085, 8, 26), dark, 0, 0, 0, w, 0, H);
        put(new THREE.TorusGeometry(.51, .035, 6, 28), iron, 0, 0, 0, w, 0, H);
        for (let i = 0; i < 4; i++) put(box(.07, .84, .075), light, 0, 0, 0, w, i * Math.PI / 4);
        put(cyl(.15, .15, .22), dark, 0, 0, 0, w, 0, 0, H); put(new THREE.SphereGeometry(.1, 12, 8), gold, sx * .12, 0, 0, w);
      }
      /* القائم المثلّث والمسند المائل */
      put(box(.27, 1.75, .3), wood, sx * .9, 1.55, .2);
      put(box(.17, 1.95, .17), light, sx * .9, 1.42, -.52, g, .5); put(box(.17, 1.95, .17), light, sx * .9, 1.42, .92, g, -.5);
      put(box(.33, .16, .36), iron, sx * .9, 2.32, .2); put(box(.33, .12, .36), iron, sx * .9, .95, .2);
      put(cyl(.2, .2, .1), gold, sx * 1.08, 2.1, .2, g, 0, 0, H); put(cyl(.11, .11, .14), iron, sx * 1.1, 2.1, .2, g, 0, 0, H);
      for (let i = 0; i < 4; i++) put(new THREE.TorusGeometry(.17, .035, 6, 14), ropeM, sx * (.3 + i * .075), 2.1, .2, g, 0, H);
      /* راية صغيرة على كل قائم */
      put(cyl(.025, .025, .9, 6), iron, sx * .9, 2.8, .2); put(stud, gold, sx * .9, 3.27, .2);
      const fl = new THREE.Shape(); fl.moveTo(0, 0); fl.lineTo(.55, -.14); fl.lineTo(0, -.32); fl.closePath();
      const pn = put(new THREE.ShapeGeometry(fl), cloth, sx * .9, 3.22, .2); pn.userData.wave = sx; (g.userData.pens = g.userData.pens || []).push(pn);
    }
    for (const z of [-1.3, 1.3]) put(box(1.9, .24, .24), wood, 0, .62, z);
    for (let i = 0; i < 5; i++) put(box(.29, .07, 1.3), i % 2 ? light : wood, -.6 + i * .3, .8, -.62);
    put(cyl(.11, .11, 2.25), iron, 0, 2.1, .2, g, 0, 0, H);
    /* عارضة الإيقاف مبطّنة بالقماش ومربوطة، وعليها نجمة ذهبية */
    put(box(1.95, .18, .2), wood, 0, 2.5, -.42); put(cyl(.17, .17, 1.35, 12), cloth, 0, 2.5, -.38, g, 0, 0, H);
    for (const x of [-.6, -.2, .2, .6]) put(new THREE.TorusGeometry(.18, .028, 6, 16), ropeM, x, 2.5, -.38, g, 0, H);
    /* بكرة الشدّ بمقبضين */
    const drum = new THREE.Group(); drum.position.set(0, 1.0, 1.42); g.add(drum);
    put(cyl(.13, .13, 2.1), dark, 0, 0, 0, drum, 0, 0, H); for (let i = 0; i < 7; i++) put(new THREE.TorusGeometry(.15, .035, 6, 14), ropeM, -.21 + i * .07, 0, 0, drum, 0, H);
    for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) put(box(.06, .72, .07), light, sx * 1.1, 0, 0, drum, i * H);
    for (const sx of [-1, 1]) put(box(.2, .5, .26), wood, sx * .9, .95, 1.42);
    const pull = put(cyl(.035, .035, 1, 6), ropeM, 0, 1.2, 1.4);
    /* الذراع: خشبة تستدق نحو السلّة بأطواق حديد، وصندوق ثقل مملوء حجارة */
    const arm = new THREE.Group(); arm.position.set(0, 2.1, .2); g.add(arm);
    put(cyl(.11, .17, 3.1, 8), light, 0, 0, .78, arm, H); 
    for (const z of [-.35, .45, 1.1, 1.8]) put(cyl(.175 - z * .012, .175 - z * .012, .1, 10), iron, 0, 0, z, arm, H);
    const cup = put(new THREE.SphereGeometry(.47, 20, 10, 0, Math.PI * 2, 0, H), K3.mat('#8A5E38', { map: tex, side: THREE.DoubleSide }), 0, .34, 2.72, arm, Math.PI);
    put(new THREE.TorusGeometry(.47, .06, 8, 24), gold, 0, .34, 2.72, arm, H); put(new THREE.TorusGeometry(.36, .035, 6, 22), ropeM, 0, .05, 2.72, arm, H);
    const ammo = put(new THREE.IcosahedronGeometry(.37, 1), K3.mat('#9A93A6', { flatShading: true }), 0, .42, 2.72, arm);
    put(box(.74, .6, .62), wood, 0, -.42, -.72, arm); for (const x of [-.26, .26]) put(box(.1, .64, .66), iron, x, -.42, -.72, arm);
    for (const [x, z] of [[-.18, -.85], [.16, -.8], [0, -.58]]) put(new THREE.DodecahedronGeometry(.17, 0), K3.mat('#8A8496', { flatShading: true }), x, -.08, z, arm);
    /* ترس القالب على الجانبين */
    for (const sx of [-1, 1]) { put(cyl(.34, .34, .07, 24), cloth, sx * 1.07, 1.45, .2, g, 0, 0, H); put(new THREE.TorusGeometry(.34, .045, 8, 26), gold, sx * 1.09, 1.45, .2, g, 0, H); put(new THREE.OctahedronGeometry(.15, 0), gold, sx * 1.11, 1.45, .2); }
    /* صندوق الذخيرة، وبرميل */
    const crate = new THREE.Group(); crate.position.set(2.35, 0, .7); crate.rotation.y = -.25; g.add(crate);
    put(box(1.15, .1, .95), dark, 0, .08, 0, crate);
    for (const y of [.2, .42]) { for (const z of [-.46, .46]) put(box(1.2, .17, .07), light, 0, y, z, crate); for (const x of [-.57, .57]) put(box(.07, .17, .92), wood, x, y, 0, crate); }
    for (const x of [-.57, .57]) for (const z of [-.46, .46]) put(box(.12, .56, .12), iron, x, .29, z, crate);
    [[-.28, .36, -.2], [.28, .36, -.2], [-.28, .36, .22], [.28, .36, .22], [0, .72, 0]].forEach(([x, y, z]) => put(new THREE.IcosahedronGeometry(.27, 1), K3.mat('#9A93A6', { flatShading: true }), x, y, z, crate));
    const brl = new THREE.Group(); brl.position.set(-2.3, 0, .9); g.add(brl);
    put(cyl(.33, .3, .42, 16), wood, 0, .63, 0, brl, Math.PI); put(cyl(.33, .3, .42, 16), wood, 0, .21, 0, brl); for (const y of [.14, .42, .7]) put(cyl(.345, .345, .06, 16), iron, 0, y, 0, brl); put(cyl(.27, .27, .03, 16), light, 0, .85, 0, brl);
    Object.assign(g.userData, { arm, cup, ammo, drum, pull, wheels });
    bake(arm, [ammo]); bake(drum); bake(g, [arm, drum, pull, ...g.userData.pens]);
    g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    g.position.copy(CP.base);
    return g;
  }

  /* ---------- الأبراج: حصون حجرية (مربعة ومستديرة) من قطع تتهدم، فوقها علم الإجابة ---------- */
  /* خامات القالب تُصنع مرة لكل بناء؛ والقطع الملوّنة تأخذ نسخة خاصة حتى لا يحمرّ برج بسبب غيره */
  let kitNow = null;
  function towerKit(th) {
    const mix = (c, d, k) => K3.col(c).lerp(K3.col(d), k);
    const base = th.sketch ? K3.col('#E8EEF7') : mix(th.wall, th.dark ? '#93A4DA' : '#F0DDBD', .5);
    return { base, low: base.clone().multiplyScalar(.82), trim: mix(th.sketch ? th.wall2 : base, th.dark ? '#DDE6FF' : '#FFF6E4', th.sketch ? .1 : .55), roof: th.dark ? th.wall2 : th.accent, sq: brickTex(4, 4), rd: brickTex(9, 4) };
  }
  /* نافذة مقوّسة مضيئة بإطار */
  const archShape = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2 - w / 2); s.absarc(0, h / 2 - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, -h / 2); return s; };
  function archWin(w, h, fill, frame) {
    const g = new THREE.Group(), f = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape(w + .14, h + .12), { depth: .06, bevelEnabled: false }), frame), p = new THREE.Mesh(new THREE.ShapeGeometry(archShape(w, h)), fill); p.position.z = .07; g.add(f, p);
    return g;
  }
  function towerPieces(th, kit, levels, round) {
    const out = [], W = 2.15, piece = (x, y, build) => { const m = new THREE.Group(); mats = {}; build(m); bake(m); out.push({ m, x, y }); };
    let mats = {};
    const once = (k, make) => () => mats[k] || (mats[k] = make());
    const stone = (c, map) => K3.mat(c, { map, side: round ? THREE.DoubleSide : THREE.FrontSide }), trim = once('t', () => K3.mat(kit.trim)), roof = once('r', () => K3.mat(kit.roof, { flatShading: true })), gold = once('g', () => K3.mat(th.gold)), bars = once('b', () => K3.mat('#3C4150')), timber = once('w', () => K3.mat('#5B3A22'));
    const lit = once('l', () => K3.glow(th.dark ? '#FFE08A' : '#4A2E1C')), add = (p, geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; p.add(o); return o; };
    for (let l = 0; l < levels; l++) {
      const y = .45 + l * .9, last = l === levels - 1, c = l === 0 ? kit.low : kit.base;
      if (last) {
        /* القمة: شرفة بارزة على كتائف، وشُرّافات، وبرجان صغيران بقبّتين مخروطيتين */
        piece(0, y, m => {
          const R = round ? 1.22 : 0;
          if (round) { add(m, new THREE.CylinderGeometry(1.05, 1.05, .5, 24), stone(c, kit.rd), 0, -.2, 0); add(m, new THREE.CylinderGeometry(R, 1.06, .2, 24), trim(), 0, .12, 0); add(m, new THREE.CylinderGeometry(R, R, .24, 24), stone(kit.base, kit.rd), 0, .33, 0); }
          else { add(m, new THREE.BoxGeometry(W, .5, W), stone(c, kit.sq), 0, -.2, 0); add(m, new THREE.BoxGeometry(W + .34, .16, W + .34), trim(), 0, .12, 0); add(m, new THREE.BoxGeometry(W + .34, .24, W + .34), stone(kit.base, kit.sq), 0, .32, 0); for (let i = 0; i < 5; i++) add(m, new THREE.BoxGeometry(.16, .2, .2), trim(), -.88 + i * .44, -.05, W / 2 + .07); }
          const mer = trim(), mg = new THREE.BoxGeometry(.32, .3, .24);
          if (round) for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; add(m, mg, mer, Math.sin(t) * (R - .12), .59, Math.cos(t) * (R - .12), t); }
          else for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = -.84 + i * .56; add(m, mg, mer, q, .59, s * 1.12); if (i === 1 || i === 2) add(m, mg, mer, s * 1.12, .59, q, Math.PI / 2); }
          if (!round) for (const s of [-1, 1]) { add(m, new THREE.CylinderGeometry(.27, .2, .95, 12), stone(kit.base, kit.sq), s * 1.16, .35, 1.12); add(m, new THREE.ConeGeometry(.38, .62, 12), roof(), s * 1.16, 1.13, 1.12); add(m, new THREE.SphereGeometry(.06, 8, 6), gold(), s * 1.16, 1.47, 1.12); }
          for (const x of [-.42, .42]) { const w = archWin(.18, .3, lit(), trim()); w.position.set(x, -.2, (round ? Math.sqrt(1.05 * 1.05 - x * x) : W / 2) + .005); m.add(w); }
        });
        continue;
      }
      /* طابق من نصفين: يتفكك كلٌّ وحده عند الانهيار */
      for (const s of [-1, 1]) piece(round ? 0 : s * W / 4, y, m => {
        if (round) {
          const r = 1.05 + (l === 0 ? .08 : 0), st = s > 0 ? 0 : Math.PI;
          add(m, new THREE.CylinderGeometry(1.05, r, .9, 14, 1, false, st, Math.PI), stone(c, kit.rd), 0, 0, 0);
          add(m, new THREE.CylinderGeometry(1.12, 1.12, .09, 14, 1, false, st, Math.PI), K3.mat(kit.trim, { side: THREE.DoubleSide }), 0, .41, 0);
          if (l) { const t = s * .5, w = archWin(.2, .42, lit(), trim()); w.position.set(Math.sin(t) * 1.05, 0, Math.cos(t) * 1.05); w.rotation.y = t; m.add(w); }
        } else {
          add(m, new THREE.BoxGeometry(W / 2, .9, W), stone(c, kit.sq), 0, 0, 0);
          add(m, new THREE.BoxGeometry(W / 2 + .06, .09, W + .12), trim(), s * .03, .41, 0);
          /* حجارة الزاوية البارزة */
          for (const k of [-.28, 0, .28]) add(m, new THREE.BoxGeometry(k ? .3 : .2, .2, .1), trim(), s * (W / 4 - (k ? .12 : .07)), k - .04, W / 2 + .02);
          if (l === 0) add(m, new THREE.BoxGeometry(W / 2 + .1, .16, W + .18), trim(), s * .05, -.38, 0);
          if (l) { const w = archWin(.2, .42, lit(), trim()); w.position.set(-s * .04, 0, W / 2 + .005); m.add(w); add(m, new THREE.BoxGeometry(.42, .07, .16), gold(), -s * .04, -.28, W / 2 + .07); }
        }
      });
      if (l === 0) piece(0, y, m => {
        /* بوابة مقوّسة بشبك حديد ومشعلان */
        const z = round ? 1.1 : W / 2 + .03, gt = archWin(.62, .72, timber(), trim()); gt.position.set(0, -.06, z); m.add(gt);
        for (const x of [-.2, 0, .2]) add(m, new THREE.BoxGeometry(.035, x ? .56 : .66, .03), bars(), x, x ? -.12 : -.08, z + .09); for (const q of [-.25, .02]) add(m, new THREE.BoxGeometry(.58, .035, .03), bars(), 0, q, z + .1);
        for (const s of [-1, 1]) { add(m, new THREE.CylinderGeometry(.035, .025, .24, 6), timber(), s * .56, .02, z + (round ? -.08 : .1)); add(m, new THREE.SphereGeometry(.075, 8, 6), K3.glow('#FFB53A'), s * .56, .18, z + (round ? -.08 : .1)); }
      });
      if (l === 1) piece(0, y, m => {
        /* راية طويلة بلون القالب بين النوافذ */
        const b = new THREE.Shape(); b.moveTo(-.17, .5); b.lineTo(.17, .5); b.lineTo(.17, -.42); b.lineTo(0, -.26); b.lineTo(-.17, -.42); b.closePath();
        const z = (round ? 1.05 : W / 2) + .12; add(m, new THREE.ShapeGeometry(b), K3.mat(kit.roof, { side: THREE.DoubleSide }), 0, 0, z); add(m, new THREE.CylinderGeometry(.03, .03, .5, 6), gold(), 0, .5, z).rotation.z = Math.PI / 2; add(m, new THREE.OctahedronGeometry(.085, 0), gold(), 0, .16, z + .03);
      });
    }
    return out;
  }
  function buildTowers(keep) {
    const th = K3.theme();
    towers.forEach(t => { drop(t.flag); t.blocks.forEach(b => drop(b.m)); });
    decor.forEach(drop); decor = [];
    if (kitNow) { kitNow.sq.dispose(); kitNow.rd.dispose(); }
    blocks = []; towers = [];
    const list = keep && keep.length ? keep : mixAnswers(S.q).map(a => ({ a }));
    const n = list.length, kit = kitNow = towerKit(th);
    {
      const rowsN = Math.ceil(n / Math.min(6, Math.ceil(n / Math.ceil(n / 6))));
      camera.position.set(0, 7 + (rowsN - 1) * 2.2, 15.6 + (rowsN - 1) * .8);
      camera.lookAt(0, .2 + (rowsN - 1) * 1.5, -4 - (rowsN - 1) * 3);
    }
    list.forEach((it, k) => {
      /* كل الإجابات أبراجٌ: حتى ستة في الصف، والصفوف الخلفية بين فراغات الأمامية فلا يحجب برجٌ برجًا */
      const per = Math.min(6, Math.ceil(n / Math.ceil(n / 6))), row = Math.floor(k / per), col = k % per, inRow = Math.min(per, n - row * per);
      const x = (col - (inRow - 1) / 2) * 5 + (row % 2 ? 2.5 : 0), z = -10 - row * 7.5 - (n <= 4 ? (k % 2) * 3 : 0) + K3.rnd(-.4, .4);
      const levels = 3 + Math.floor(Math.random() * 2), tb = [];
      towerPieces(th, kit, levels, k % 2 === 1).forEach(({ m, x: ox, y }) => {
        m.position.set(x + ox, y, z);
        field.add(m);
        const b = { m, v: new THREE.Vector3(), spin: new THREE.Vector3(), falling: false, rest: m.position.clone() };
        tb.push(b); blocks.push(b);
      });
      const top = .9 * levels;
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, .16, 18), K3.mat(th.dark ? '#3A4A80' : '#9C8F80', { flatShading: true })); plinth.position.set(x, .02, z); field.add(plinth);
      const target = new THREE.Mesh(new THREE.RingGeometry(2.08, 2.24, 40), K3.glow(th.gold, { transparent: true, opacity: .5 })); target.rotation.x = -Math.PI / 2; target.position.set(x, .04, z); field.add(target);
      decor.push(plinth, target);
      /* صخور وشجيرات حول القاعدة */
      for (let i = 0; i < 5; i++) { const t = K3.rnd(-.9, 3.9), rk = new THREE.Mesh(new THREE.DodecahedronGeometry(K3.rnd(.12, .26), 0), K3.mat(i % 2 ? kit.low : (th.dark ? '#56639A' : '#A79A88'), { flatShading: true })); rk.position.set(x + Math.cos(t) * 1.95, .1, z + Math.sin(t) * 1.95); rk.rotation.set(t, t * 2, 0); field.add(rk); decor.push(rk); }
      const flag = new THREE.Group();
      /* العمود خلف اللافتة، والراية في أعلاه فوق اللافتة، فلا يغطي شيء الكتابة */
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 3.7, 8), K3.mat("#5A4632")); pole.position.set(0, 1.85, -.18); flag.add(pole);
      const sign = K3.plate(it.a.t, 3.1, 1, { px: 76 }); sign.position.set(0, 1.55, .2); sign.renderOrder = 3; flag.add(sign);
      const board = new THREE.Mesh(new THREE.BoxGeometry(3.25, sign.geometry.parameters.height + .16, .08), K3.mat("#8A5A30")); board.position.set(0, 1.55, .1); flag.add(board);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), K3.mat(th.gold)); ball.position.set(0, 3.75, -.18); flag.add(ball);
      const pen = new THREE.Mesh(new THREE.ConeGeometry(.24, .8, 3), K3.mat(th.accent, { flatShading: true })); pen.rotation.z = -Math.PI / 2; pen.position.set(.42, 3.45, -.18); flag.add(pen); flag.userData.pen = pen;
      /* أعلام الصفوف الخلفية على أعمدة أطول، فتظهر لافتاتها فوق لافتات الصف الأمامي */
      const ext = row * 1.8;
      if (ext) { const ep = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, ext, 8), K3.mat("#5A4632")); ep.position.set(0, -ext / 2 + .02, -.18); flag.add(ep); }
      flag.position.set(x, top + ext, z);
      field.add(flag);
      towers.push({ a: it.a, x, z, top, ext, blocks: tb, flag, sign, state: it.state || '', fly: 0 });
    });
  }
  S.towers = () => towers;
  S.setQuestion = q => {
    S.q = q; S.collected = []; S.missed = false; S.answered = false;
    S.need = needAll(q) ? answersOf(q).length : 1;
    buildTowers();
  };

  /* ---------- الرمي: سرعة البداية من القوة والاتجاه ---------- */
  const launchVel = () => {
    const sp = 8 + A.power * 17;
    return new THREE.Vector3(-Math.sin(A.yaw) * Math.cos(.75) * sp, Math.sin(.75) * sp, -Math.cos(A.yaw) * Math.cos(.75) * sp);
  };
  const cupPos = () => new THREE.Vector3(CP.base.x, 2.6, CP.base.z - .6);
  S.fire = () => {
    if (stone || S.answered || Play.roundDone) return;
    stone = { m: new THREE.Mesh(new THREE.IcosahedronGeometry(.42, 1), K3.mat('#9A93A6', { flatShading: true })), v: launchVel(), t: 0, done: false };
    stone.m.position.copy(cupPos());
    scene.add(stone.m);
    A.release = 1; A.power = 0; A.pulling = false;
    dots.forEach(d => { d.visible = false; });
    FX.play('shoot');
  };
  S.aim = (yaw, power) => { A.yaw = yaw; A.power = power; A.pulling = true; };

  /* التحكم باللمس والفأرة: سحب أفقي للاتجاه، وسحب للأسفل للقوة، والإفلات يرمي */
  S.cv.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!S.started) { S.begin(); return; }
    if (stone) return;
    A.pulling = true; A.sx = e.clientX; A.sy = e.clientY; A.yaw0 = A.yaw;
    try { S.cv.setPointerCapture(e.pointerId); } catch (_) {}
  });
  S.cv.addEventListener('pointermove', e => {
    if (!A.pulling || stone) return;
    A.yaw = Math.max(-.7, Math.min(.7, A.yaw0 + (e.clientX - A.sx) * .004));
    A.power = Math.max(0, Math.min(1, (e.clientY - A.sy) / 180));
  });
  S.cv.addEventListener('pointerup', () => { if (A.pulling && A.power > .05) S.fire(); A.pulling = false; });
  /* لوحة المفاتيح */
  let charging = false;
  document.addEventListener('keydown', e => {
    if (!S.wrap.isConnected || !S.started || stone) return;
    if (e.code === 'ArrowLeft') A.yaw = Math.min(.7, A.yaw + .05);
    if (e.code === 'ArrowRight') A.yaw = Math.max(-.7, A.yaw - .05);
    if (e.code === 'Space' && !charging) { charging = true; A.pulling = true; A.power = 0; e.preventDefault(); }
  });
  document.addEventListener('keyup', e => { if (e.code === 'Space' && charging) { charging = false; if (S.wrap.isConnected) S.fire(); } });

  /* ---------- الإصابة ---------- */
  function hitTower(t, pos) {
    const pt = S.screen(pos.clone().add(new THREE.Vector3(0, 1, 0)));
    if (t.state || S.answered || Play.roundDone) return;
    if (t.a.ok) {
      t.state = 'good';
      t.blocks.forEach((b, i) => { b.falling = true; b.v.set(K3.rnd(-3, 3), K3.rnd(2, 6), K3.rnd(-4, 1)); b.spin.set(K3.rnd(-4, 4), K3.rnd(-4, 4), K3.rnd(-4, 4)); });
      t.fly = .01;
      for (let i = 0; i < 4; i++) puff(new THREE.Vector3(t.x + K3.rnd(-1, 1), K3.rnd(.4, t.top), t.z + 1));
      K3.tint(t.flag, '#4CAF50', .6);
      S.collected.push(t.a.t);
      Play.right(S.collected[S.collected.length - 1]); if (S.paint) S.paint(S.collected.length);
      FX.play('boom');
      if (S.collected.length < S.need) { FX.burst(pt, { count: 16 }); FX.floatText(pt, '✓'); return; }
      S.answered = true;
      FX.burst(pt, { count: 30 }); FX.floatText(pt, S.missed ? '✓' : '+١'); FX.play('ok');
      Play.finish(S.missed ? 0 : 1, { delay: 1600 });
    } else {
      t.state = 'bad';
      t.shake = .6;
      K3.tint(t.flag, '#C0392B', .7);
      t.blocks.forEach(b => K3.tint(b.m, '#C0392B', .35));
      S.missed = true;
      FX.floatText(pt, '✗', '#C0392B'); FX.play('bad');
      Play.mistake(t.a.t);
    }
  }
  function puff(pos) {
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(K3.rnd(.25, .45), 8, 6), new THREE.MeshBasicMaterial({ color: '#D9C9A8', transparent: true, opacity: .7 }));
      m.position.copy(pos); scene.add(m);
      const a = Math.random() * 6.28; dust.push({ m, v: new THREE.Vector3(Math.cos(a) * 2, K3.rnd(.8, 2), Math.sin(a) * 2), life: 1 });
    }
  }

  S.onFrame = dt => {
    /* المنجنيق: الاتجاه، وشدّ الذراع، والإفلات */
    if (cat) {
      cat.rotation.y += (A.yaw - cat.rotation.y) * Math.min(1, dt * 10);
      const arm = cat.userData.arm;
      if (charging) A.power = Math.min(1, A.power + dt * .8);
      if (A.release > 0) { A.release = Math.max(0, A.release - dt * 3); arm.rotation.x = -1.1 * Math.sin((1 - A.release) * Math.PI * .5) * (A.release > 0 ? 1 : 0); }
      else arm.rotation.x += ((A.pulling ? .2 + A.power * .7 : .2) - arm.rotation.x) * Math.min(1, dt * 10);
    }
    if (cat) {
      /* الحجر في السلّة حتى الرمي، والحبل مشدود بين البكرة والذراع، والبكرة تدور مع الشدّ */
      const u = cat.userData, rx = u.arm.rotation.x, busy = A.release > 0;
      u.ammo.visible = !stone; u.pull.visible = !busy; u.drum.rotation.x = -A.power * 7;
      const p0 = new THREE.Vector3(0, 1.1, 1.42), p1 = new THREE.Vector3(0, 2.1 - Math.sin(rx) * 1.8, .2 + Math.cos(rx) * 1.8), d = p1.clone().sub(p0), L = Math.max(.05, d.length());
      u.pull.position.copy(p0).addScaledVector(d, .5); u.pull.scale.y = L; u.pull.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L));
      u.pens.forEach(p => { p.rotation.y = Math.sin(S.t * 3 + p.userData.wave) * .4; });
    }
    /* نقاط المسار المتوقع أثناء الشد */
    const show = A.pulling && !stone && A.power > .02;
    if (show) {
      const v = launchVel(), p = cupPos();
      dots.forEach((d, i) => { const t = (i + 1) * .09; d.position.set(p.x + v.x * t, p.y + v.y * t - .5 * CP.g * t * t, p.z + v.z * t); d.visible = d.position.y > 0; d.material.opacity = .9 - i * .045; });
    } else dots.forEach(d => { d.visible = false; });
    /* الحجر: قذيفة بالجاذبية، يصطدم بالأبراج أو الأرض */
    if (stone) {
      stone.t += dt;
      stone.v.y -= CP.g * dt;
      stone.m.position.addScaledVector(stone.v, dt);
      stone.m.rotation.x += dt * 6; stone.m.rotation.y += dt * 4;
      const p = stone.m.position;
      if (!stone.done) {
        const t = towers.find(t => Math.abs(p.x - t.x) < 1.4 && Math.abs(p.z - t.z) < 1.4 && p.y < t.top + 1.4);
        if (t) {
          stone.done = true;
          hitTower(t, p.clone());
          if (t.a.ok) { stone.v.multiplyScalar(.3); } else { stone.v.set(-stone.v.x * .3, 4, -stone.v.z * .35); }
        }
      }
      if (p.y < .42) {
        if (!stone.done) { stone.done = true; puff(p.clone()); FX.play('tick'); }
        p.y = .42; stone.v.y = Math.abs(stone.v.y) * .3; stone.v.x *= .6; stone.v.z *= .6;
      }
      if (stone.t > 3.2) { scene.remove(stone.m); stone = null; }
    }
    /* المكعبات المتساقطة: جاذبية ودوران وارتداد على الأرض */
    blocks.forEach(b => {
      if (!b.falling) return;
      b.v.y -= CP.g * dt;
      b.m.position.addScaledVector(b.v, dt);
      b.m.rotation.x += b.spin.x * dt; b.m.rotation.y += b.spin.y * dt; b.m.rotation.z += b.spin.z * dt;
      if (b.m.position.y < .45) { b.m.position.y = .45; b.v.y = Math.abs(b.v.y) * .25; b.v.x *= .7; b.v.z *= .7; b.spin.multiplyScalar(.6); if (Math.abs(b.v.y) < .5) b.v.y = 0; }
    });
    towers.forEach(t => {
      if (t.fly) { t.fly += dt; t.flag.position.y = t.top + (t.ext || 0) + t.fly * 4; t.flag.rotation.y += dt * 5; t.flag.scale.setScalar(Math.max(.01, 1 - Math.max(0, t.fly - 1) * 1.5)); }
      if (t.shake > 0) { t.shake -= dt; const o = Math.sin(S.t * 60) * .06 * t.shake; t.blocks.forEach(b => { b.m.position.x = b.rest.x + o; }); }
      if (!t.fly) t.flag.userData.pen.rotation.x = Math.sin(S.t * 3 + t.x) * .35;
    });
    dust.forEach(d => { d.life -= dt * 1.2; d.m.position.addScaledVector(d.v, dt); d.m.scale.setScalar(1 + (1 - d.life) * 1.5); d.m.material.opacity = Math.max(0, d.life * .7); if (d.life <= 0) scene.remove(d.m); });
    dust = dust.filter(d => d.life > 0);
  };
  S.size();
  return S;
}

Play.register({
  settings: ['lives', 'timer'],
  label: q => q.q,
  answer: q => answersOf(q).join('، '),
  round(q, i) {
    if (i === 0 || !CATA || !CATA.wrap.isConnected) {
      if (CATA) CATA.wrap.remove();
      CATA = catapultScene();
      Play.board.appendChild(CATA.wrap);
      CATA.size();
    }
    CATA.paint = needHead(q.q, needAll(q) ? answersOf(q).length : 1);
    qOver(CATA.wrap, CATA.paint.el);
    K3.fonts.then(() => CATA.setQuestion(q));
  },
});

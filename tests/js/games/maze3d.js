/* المتاهة المجسّمة (ثلاثية الأبعاد) — متاهة كبيرة بجدران مرتفعة وكاميرا مائلة من فوق تتبع اللاعب.
   الحركة حرة في كل اتجاه (الأسهم، أو السحب بالإصبع كعصا تحكم)، والجدران تصدّ اللاعب.
   في نهايات الممرات المغلقة أبواب عليها الإجابات، وخريطة صغيرة في الزاوية تُظهر مكانها.
   دخول باب الصحيحة نقطة (إن كانت أول اختيار)، والخاطئ يُغلق ويرتدّ اللاعب ويُنقص قلبًا.
   في الممرات وحوش (أشكال شوكية متوهجة بلا وجوه) تتجول خانة خانة وتطارد اللاعب إذا اقترب منها على طريق المتاهة،
   فإن لمسته دفعته بقوة إلى الخلف. يطلق اللاعب عليها (F أو زر الإطلاق) فتفقد وعيها خمس ثوانٍ ثم تعود. */
'use strict';

let MZ3 = null;
const MZ = { cell: 2.5, wallH: 1.3, wallT: .34, R: .5 };
const MZ_MON = { speed: 2.1, chase: 2.6, detect: 5, lose: 3, stun: 5, push: 21 };   // خانة/ثانية، ومدى الكشف بعدد الخانات
const MZ_COLORS = ['#7B3FBF', '#D9452B', '#1F8A70', '#2F6FD6'];
function mz3Styles() {
  if (document.getElementById('mz3Css')) return;
  const st = document.createElement('style'); st.id = 'mz3Css';
  st.textContent = `.mz-fire { position: absolute; right: 14px; bottom: 14px; z-index: 4; width: 66px; height: 66px; border-radius: 50%; border: 3px solid rgba(255,255,255,.92); background: rgba(232,84,30,.55); color: #fff; display: grid; place-items: center; touch-action: none; user-select: none; cursor: pointer; box-shadow: 0 6px 16px rgba(0,0,0,.25); }
  .mz-fire svg { width: 30px; height: 30px; fill: none; stroke: currentColor; stroke-width: 2.4; stroke-linecap: round; }
  .mz-fire:active { transform: scale(.93); }
  .mz-hit { position: absolute; inset: 0; z-index: 3; pointer-events: none; box-shadow: inset 0 0 80px rgba(217,69,43,.65); opacity: 0; transition: opacity .25s; }
  .mz-hit.on { opacity: 1; transition: none; }`;
  document.head.appendChild(st);
}

function maze3dScene() {
  const S = K3.create({ fov: 50, fogNear: 22, fogFar: 70, ratio: .62 });
  const { scene, camera } = S;
  const world = new THREE.Group();
  scene.add(world);
  let M = null, hero, shadow;
  const P = S.P = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, knock: null, push: null, fireCd: 0, lock: 0, turnAt: -9, oldYaw: 0 };
  const shots = [], fx = [];
  let shake = 0, aimEl = null;
  mz3Styles();
  S.fire = () => fire();
  const joy = { x: 0, z: 0, o: null };
  S.q = null; S.collected = []; S.need = 1; S.missed = false; S.answered = false;

  camera.position.set(0, 10, 8);

  S.onTheme = th => {
    K3.horizon(S, th, { radius: 70 });
    K3.weather(S, th, { w: 18, h: 12, d: 30, cz: -4 });
    if (hero) scene.remove(hero, shadow);
    hero = K3.player();
    hero.scale.setScalar(1.25);
    shadow = K3.blob(.6, .3);
    /* سهم على الأرض أمام البطل يبيّن جهة التصويب */
    const sh = new THREE.Shape(); sh.moveTo(0, .42); sh.lineTo(.36, -.14); sh.lineTo(0, .04); sh.lineTo(-.36, -.14); sh.closePath();
    const tip = new THREE.Mesh(new THREE.ShapeGeometry(sh), K3.glow('#FFFFFF', { transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false }));
    const rim = new THREE.Mesh(tip.geometry, K3.glow(th.accent, { transparent: true, opacity: .95, side: THREE.DoubleSide, depthWrite: false })); rim.scale.setScalar(1.42); rim.position.set(0, -.04, -.005);
    if (aimEl) scene.remove(aimEl);
    const arrow = new THREE.Group(); arrow.add(rim, tip); arrow.rotation.x = -Math.PI / 2; arrow.position.set(0, .05, -1.05);
    aimEl = new THREE.Group(); aimEl.add(arrow);
    scene.add(hero, shadow, aimEl);
    if (M) draw();
  };

  /* ---------- توليد المتاهة: حفر عشوائي، ثم الأبواب في النهايات المغلقة الأبعد ---------- */
  // open[r][c]: 1 أعلى(−z) 2 يمين(+x) 4 أسفل(+z) 8 يسار(−x)
  const DIRS = { up: [0, -1, 1, 4], right: [1, 0, 2, 8], down: [0, 1, 4, 1], left: [-1, 0, 8, 2] };
  function carve(cols, rows, sc, sr) {
    const open = [...Array(rows)].map(() => Array(cols).fill(0));
    const seen = [...Array(rows)].map(() => Array(cols).fill(false));
    const stack = [[sc, sr]];
    seen[sr][sc] = true;
    while (stack.length) {
      const [c, r] = stack[stack.length - 1];
      const nx = shuffle(Object.values(DIRS)).filter(([dc, dr]) => { const nc = c + dc, nr = r + dr; return nc >= 0 && nr >= 0 && nc < cols && nr < rows && !seen[nr][nc]; });
      if (!nx.length) { stack.pop(); continue; }
      const [dc, dr, b, ob] = nx[0];
      open[r][c] |= b; open[r + dr][c + dc] |= ob;
      seen[r + dr][c + dc] = true;
      stack.push([c + dc, r + dr]);
    }
    /* فتحات إضافية قليلة حتى لا يكون الطريق واحدًا فقط */
    for (let k = 0; k < Math.floor(cols * rows * .08); k++) {
      const c = 1 + Math.floor(Math.random() * (cols - 2)), r = 1 + Math.floor(Math.random() * (rows - 2));
      const [dc, dr, b, ob] = Object.values(DIRS)[Math.floor(Math.random() * 4)];
      open[r][c] |= b; open[r + dr][c + dc] |= ob;
    }
    return open;
  }
  const bits = o => [1, 2, 4, 8].filter(b => o & b).length;
  function makeMaze(n) {
    const cols = n > 22 ? 29 : n > 16 ? 25 : n > 10 ? 21 : n > 7 ? 19 : n > 4 ? 15 : 13, rows = n > 22 ? 23 : n > 16 ? 21 : n > 10 ? 17 : n > 7 ? 15 : n > 4 ? 13 : 11;
    const sc = Math.floor(cols / 2), sr = rows - 1;
    for (let tries = 0; tries < 60; tries++) {
      const open = carve(cols, rows, sc, sr);
      /* المسافة من البداية لكل خانة */
      const dist = [...Array(rows)].map(() => Array(cols).fill(-1));
      dist[sr][sc] = 0;
      const q = [[sc, sr]];
      while (q.length) {
        const [c, r] = q.shift();
        for (const [dc, dr, b] of Object.values(DIRS)) if (open[r][c] & b && dist[r + dr][c + dc] < 0) { dist[r + dr][c + dc] = dist[r][c] + 1; q.push([c + dc, r + dr]); }
      }
      const ends = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (bits(open[r][c]) === 1 && dist[r][c] > (tries > 30 ? 2 : 5)) ends.push({ c, r, d: dist[r][c] });
      if (ends.length < n) continue;
      /* أبواب متباعدة: نختار الأبعد ثم الأبعد عن المختارة */
      const pick = [ends.sort((a, b) => b.d - a.d)[Math.floor(Math.random() * Math.min(3, ends.length))]];
      while (pick.length < n) {
        const best = ends.filter(e => !pick.includes(e)).map(e => ({ e, s: Math.min(...pick.map(p => Math.abs(p.c - e.c) + Math.abs(p.r - e.r))) + e.d * .3 })).sort((a, b) => b.s - a.s)[0];
        pick.push(best.e);
      }
      return { cols, rows, open, sc, sr, dist0: dist, doors: shuffle(pick) };
    }
    return null;
  }
  const at = (c, r) => new THREE.Vector3((c - (M.cols - 1) / 2) * MZ.cell, 0, (r - (M.rows - 1) / 2) * MZ.cell);

  /* ---------- الرسم ---------- */
  function draw() {
    const th = K3.theme();
    K3.clear(world);
    const W = M.cols * MZ.cell, H = M.rows * MZ.cell;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), K3.mat(th.ground, { map: K3.groundTexture(th, 30) }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -.03;
    world.add(ground);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W + .6, .16, H + .6), K3.mat(th.path));
    floor.position.y = -.08; world.add(floor);
    /* الجدران: قطع مكررة (InstancedMesh) لتبقى خفيفة */
    const segs = [];
    for (let r = 0; r < M.rows; r++) for (let c = 0; c < M.cols; c++) {
      const o = M.open[r][c], p = at(c, r);
      if (!(o & 1)) segs.push([p.x, p.z - MZ.cell / 2, true]);
      if (!(o & 8)) segs.push([p.x - MZ.cell / 2, p.z, false]);
      if (r === M.rows - 1 && !(o & 4)) segs.push([p.x, p.z + MZ.cell / 2, true]);
      if (c === M.cols - 1 && !(o & 2)) segs.push([p.x + MZ.cell / 2, p.z, false]);
    }
    const geo = new THREE.BoxGeometry(MZ.cell + MZ.wallT, MZ.wallH, MZ.wallT);
    const walls = new THREE.InstancedMesh(geo, K3.mat(th.wall, th.dark ? { emissive: K3.col(th.wall2).multiplyScalar(.25) } : {}), segs.length);
    const capGeo = new THREE.BoxGeometry(MZ.cell + MZ.wallT + .04, .1, MZ.wallT + .06);
    const caps = new THREE.InstancedMesh(capGeo, K3.mat(th.wall2, th.dark ? { emissive: K3.col(th.wall2).multiplyScalar(.5) } : {}), segs.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
    segs.forEach(([x, z, h], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), h ? 0 : Math.PI / 2);
      m4.compose(new THREE.Vector3(x, MZ.wallH / 2, z), q, one); walls.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, MZ.wallH + .05, z), q, one); caps.setMatrixAt(i, m4);
    });
    world.add(walls, caps);
    /* صناديق التصادم للحركة الحرة */
    M.boxes = segs.map(([x, z, h]) => ({ x, z, hw: h ? (MZ.cell + MZ.wallT) / 2 : MZ.wallT / 2, hd: h ? MZ.wallT / 2 : (MZ.cell + MZ.wallT) / 2 }));
    M.doors.forEach(d => { if (d.state === 'bad') block(d); });
    paintMap();
    if (th.sketch) {
      const e = new THREE.LineBasicMaterial({ color: '#2B4C7E' });
      segs.forEach(([x, z, h]) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), e); l.position.set(x, MZ.wallH / 2, z); l.rotation.y = h ? 0 : Math.PI / 2; world.add(l); });
    }
    /* عشب وحصى وأزهار حول المتاهة، وحصى قليل في الممرات */
    K3.scatter(world, th, { x0: -W / 2 - 14, x1: W / 2 + 14, z0: -H / 2 - 14, z1: H / 2 + 10, count: 520, avoid: (x, z) => Math.abs(x) < W / 2 + .7 && Math.abs(z) < H / 2 + .7 });
    /* زينة حول المتاهة */
    for (let i = 0, n = 0; i < 400 && n < 26; i++) {
      const x = K3.rnd(-W / 2 - 11, W / 2 + 11), z = K3.rnd(-H / 2 - 11, H / 2 + 6);
      if (Math.abs(x) < W / 2 + 2.6 && Math.abs(z) < H / 2 + 2.6) continue;
      const p = K3.prop(th, K3.rnd(1, 1.6));
      p.position.set(x, 0, z);
      world.add(p); n++;
    }
    /* الأبواب */
    M.doors.forEach(d => {
      const p = at(d.c, d.r), o = M.open[d.r][d.c];
      const side = Object.entries(DIRS).find(([, v]) => o & v[2]);   // الجهة المفتوحة الوحيدة
      const g = new THREE.Group();
      g.position.copy(p);
      g.rotation.y = { up: Math.PI, down: 0, left: -Math.PI / 2, right: Math.PI / 2 }[side[0]];
      const arch = new THREE.Mesh(new THREE.TorusGeometry(.78, .12, 8, 24, Math.PI), K3.mat(th.gold));
      arch.position.set(0, 1.0, 0); g.add(arch);
      for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.22, 1.05, .22), K3.mat(th.wall2)); post.position.set(sx * .78, .5, 0); g.add(post); }
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .06, 24), K3.glow(th.gold, { transparent: true, opacity: .55 }));
      pad.position.y = .02; g.add(pad);
      const s = K3.sign(d.a.t, { h: .7, px: 64 });
      const maxW = 3.2;
      if (s.scale.x > maxW) s.scale.set(maxW, maxW / s.userData.ratio, 1);
      s.position.set(p.x, 2.25, p.z);
      world.add(g, s);
      d.g = g; d.s = s; d.pad = pad;
      if (d.state) paintDoor(d);
    });
    shots.length = fx.length = 0;
    (M.mons || []).forEach(m => { m.g = monMesh(m.color); world.add(m.g); });
  }

  /* ---------- الوحوش: شكل شوكي متوهج بلا وجه، يطفو ويدور ---------- */
  function monMesh(color) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const skin = new THREE.MeshPhongMaterial({ color, emissive: K3.col(color).multiplyScalar(.25), shininess: 60, flatShading: true });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.46, 0), skin); body.add(core);
    const spikeGeo = new THREE.ConeGeometry(.12, .42, 5);
    const dirs = new THREE.IcosahedronGeometry(1, 0).attributes.position;
    for (let i = 0; i < dirs.count; i += 3) {
      const v = new THREE.Vector3(dirs.getX(i), dirs.getY(i), dirs.getZ(i)).normalize();
      const sp = new THREE.Mesh(spikeGeo, skin); sp.position.copy(v).multiplyScalar(.5);
      sp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v); body.add(sp);
    }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(2.2, 2.2, 1); g.add(glow);
    /* نجيمات الدوار تدور فوقه حين يفقد وعيه */
    const daze = new THREE.Group(); daze.visible = false; g.add(daze);
    for (let i = 0; i < 4; i++) {
      const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color: '#FFE45C', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      st.scale.set(.32, .32, 1); const a = i / 4 * Math.PI * 2; st.position.set(Math.cos(a) * .55, 0, Math.sin(a) * .55); daze.add(st);
    }
    daze.position.y = 1.05;
    const sh = K3.blob(.55, .3); g.add(sh);
    g.userData = { body, skin, glow, daze, sh, color };
    return g;
  }
  /* المسافة على طريق المتاهة من خانة اللاعب إلى كل خانة */
  function pathMap(c0, r0) {
    const d = [...Array(M.rows)].map(() => Array(M.cols).fill(99));
    d[r0][c0] = 0; const q = [[c0, r0]];
    for (let h = 0; h < q.length; h++) {
      const [c, r] = q[h];
      for (const [dc, dr, b] of Object.values(DIRS)) if (M.open[r][c] & b && d[r + dr][c + dc] > d[r][c] + 1) { d[r + dr][c + dc] = d[r][c] + 1; q.push([c + dc, r + dr]); }
    }
    return d;
  }
  const isDoor = (c, r) => M.doors.some(d => d.c === c && d.r === r);
  function spawnMons() {
    /* عدد الوحوش يختاره المعلم (١–٥)؛ الألعاب القديمة بلا إعداد تبقى على العدد حسب حجم المتاهة */
    const set = +Play.cfg.mons, n = set >= 1 ? Math.min(5, Math.round(set)) : M.cols >= 25 ? 4 : M.cols >= 19 ? 3 : 2;
    const pool = [];
    for (let r = 0; r < M.rows; r++) for (let c = 0; c < M.cols; c++) if (M.dist0[r][c] > 7 && !isDoor(c, r)) pool.push({ c, r, k: M.dist0[r][c] + Math.random() * 6 });
    pool.sort((a, b) => b.k - a.k);
    const spots = [];
    for (const gap of [5, 3, 1]) for (const p of pool) { if (spots.length >= n) break; if (!spots.includes(p) && spots.every(s => Math.abs(s.c - p.c) + Math.abs(s.r - p.r) >= gap)) spots.push(p); }
    M.mons = spots.map((p, i) => ({ c: p.c, r: p.r, nc: p.c, nr: p.r, t: 1, dir: null, chasing: false, stun: 0, rest: 0, color: MZ_COLORS[i % MZ_COLORS.length], ph: Math.random() * 6 }));
  }
  function stepMon(m) {
    if (m.dir != null) { m.c = m.nc; m.r = m.nr; }
    m.t = 0;
    const far = M.pmap[m.r][m.c];
    if (!m.chasing && far <= MZ_MON.detect) m.chasing = true;
    else if (m.chasing && far > MZ_MON.detect + MZ_MON.lose) m.chasing = false;
    const opts = [];
    for (const [key, [dc, dr, b]] of Object.entries(DIRS)) if (M.open[m.r][m.c] & b && !isDoor(m.c + dc, m.r + dr)) opts.push(key);
    if (!opts.length) { m.dir = null; return; }
    const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
    let d;
    if (m.chasing && Math.random() < .9) {
      const to = k => M.pmap[m.r + DIRS[k][1]][m.c + DIRS[k][0]];
      d = opts.reduce((a, b) => to(b) < to(a) ? b : a);
    } else {
      let ch = opts.filter(k => k !== OPP[m.dir]); if (!ch.length) ch = opts;
      d = ch[Math.floor(Math.random() * ch.length)];
    }
    m.dir = d; m.nc = m.c + DIRS[d][0]; m.nr = m.r + DIRS[d][1];
  }
  const monPos = m => { const a = at(m.c, m.r), b = at(m.nc, m.nr), t = Math.min(1, m.t); return [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t]; };
  const inWall = (x, z) => M.boxes.some(b => Math.abs(x - b.x) < b.hw + .05 && Math.abs(z - b.z) < b.hd + .05);

  /* ---------- الإطلاق: كرة طاقة في اتجاه البطل، تميل قليلًا نحو أقرب وحش أمامه ---------- */
  function fire() {
    if (!S.started || !M || P.fireCd > 0 || S.answered || Play.finished) return;
    P.fireCd = .3;
    const m = orb();
    let dx = -Math.sin(P.yaw), dz = -Math.cos(P.yaw);
    let best = null, bd = 9;
    (M.mons || []).forEach(o => { if (o.stun > 0) return; const [x, z] = monPos(o), vx = x - P.x, vz = z - P.z, d = Math.hypot(vx, vz); if (d < bd && (vx * dx + vz * dz) / d > .75) { bd = d; best = [vx / d, vz / d]; } });
    if (best) { dx = best[0]; dz = best[1]; }
    m.position.set(P.x + dx * .5, .85, P.z + dz * .5);
    world.add(m);
    m.rotation.y = Math.atan2(-dx, -dz);
    shots.push({ m, dx, dz, life: 1.2, tr: 0 });
    puff(m.position.x, .85, m.position.z, '#9FF6FF', { s: .5, grow: 5, life: .16, o: .9 });
    FX.play('shoot');
  }
  /* كرة الطاقة: نواة مضيئة وهالتان وحلقتان تدوران حولها، وخلفها ذيل من الشرر */
  const orbGeo = new THREE.IcosahedronGeometry(.17, 1), ringGeo = new THREE.TorusGeometry(.33, .032, 6, 28), waveGeo = new THREE.RingGeometry(.78, 1, 40), chipGeo = new THREE.TetrahedronGeometry(.15, 0);
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const dot = (color, s, o = 1, solid = false) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color, opacity: o, ...add, ...(solid ? { blending: THREE.NormalBlending } : {}) })); p.scale.set(s, s, 1); return p; };
  function orb() {
    const g = new THREE.Group();
    g.add(dot('#2F7BFF', 1.5, .85, true), dot('#5CF2FF', 1, .95), new THREE.Mesh(orbGeo, K3.glow('#FFFFFF')));
    const r1 = new THREE.Mesh(ringGeo, K3.glow('#FFD84A', { transparent: true, opacity: .95 })), r2 = new THREE.Mesh(ringGeo, K3.glow('#4FE3FF', { transparent: true, opacity: .95 }));
    r1.rotation.x = 1.1; r2.rotation.x = -1.1; r2.scale.setScalar(.82);
    g.add(r1, r2); g.userData = { r1, r2 };
    return g;
  }
  /* جسيم واحد: يتحرك ويكبر ويخفت ثم يزول */
  function puff(x, y, z, color, { s = .3, grow = 0, life = .4, o = 1, v = null, g = 0, solid = false } = {}) {
    const m = dot(color, s, o, solid); m.position.set(x, y, z); world.add(m);
    fx.push({ m, v: v || new THREE.Vector3(), life, max: life, grow, g, o });
  }
  /* انفجار الإصابة: ومضة، وموجة تتسع على الأرض، وشظايا بلون الوحش، وشرر ودخان */
  function boom(x, y, z, color) {
    puff(x, y, z, '#FFFFFF', { s: 1.3, grow: 9, life: .16 });
    puff(x, y, z, '#FF7A1A', { s: 1.5, grow: 6, life: .42, solid: true });
    puff(x, y, z, '#FFD23A', { s: 1, grow: 5, life: .34, solid: true });
    for (let i = 0; i < 8; i++) { const an = i / 8 * 6.28; puff(x, y, z, i % 2 ? '#FF9A2E' : '#F0521C', { s: .75, grow: -.9, life: K3.rnd(.35, .55), solid: true, v: new THREE.Vector3(Math.cos(an) * 2.6, K3.rnd(.4, 2), Math.sin(an) * 2.6) }); }
    for (const [c, sp, life] of [['#FF9A2E', 5.5, .42], [color, 3.6, .55]]) {
      const w = new THREE.Mesh(waveGeo, K3.glow(c, { side: THREE.DoubleSide, transparent: true, depthWrite: false })); w.rotation.x = -Math.PI / 2; w.position.set(x, .08, z); w.scale.setScalar(.4); world.add(w);
      fx.push({ m: w, v: new THREE.Vector3(), life, max: life, grow: sp, g: 0, o: .9 });
    }
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Mesh(chipGeo, new THREE.MeshLambertMaterial({ color, emissive: K3.col(color).multiplyScalar(.4), transparent: true })); c.position.set(x, y, z); c.scale.setScalar(K3.rnd(.6, 1.3)); world.add(c);
      const an = i / 12 * Math.PI * 2 + Math.random() * .4, sp = K3.rnd(2.5, 5);
      fx.push({ m: c, v: new THREE.Vector3(Math.cos(an) * sp, K3.rnd(2.5, 5.5), Math.sin(an) * sp), life: K3.rnd(.6, .95), max: .95, g: 13, spin: K3.rnd(-14, 14), o: 1 });
    }
    for (let i = 0; i < 7; i++) { const an = Math.random() * 6.28; const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color: '#6A6470', transparent: true, opacity: .4, depthWrite: false })); m.scale.set(.6, .6, 1); m.position.set(x, y, z); world.add(m); fx.push({ m, v: new THREE.Vector3(Math.cos(an) * 1.2, K3.rnd(.6, 1.6), Math.sin(an) * 1.2), life: .8, max: .8, grow: 1.6, g: 0, o: .4 }); }
    sparks(x, y, z, '#FFD84A', 16);
    shake = Math.max(shake, .22);
    FX.play('boom');
  }
  function sparks(x, y, z, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color: i % 2 ? color : '#FFFFFF', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.set(.28, .28, 1); s.position.set(x, y, z); world.add(s);
      const a = Math.random() * Math.PI * 2, sp = K3.rnd(1.5, 4);
      fx.push({ m: s, v: new THREE.Vector3(Math.cos(a) * sp, K3.rnd(1, 4), Math.sin(a) * sp), life: K3.rnd(.4, .8), max: .8, g: 9, o: 1 });
    }
  }
  const hitEl = el('div', 'mz-hit');
  const fireBtn = el('button', 'mz-fire', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>');
  fireBtn.setAttribute('aria-label', 'إطلاق');
  fireBtn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!S.started) { S.begin(); return; } fire(); });
  const onKey = e => {
    if (!S.wrap.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (e.repeat || !S.started) return;
    if (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyJ') { e.preventDefault(); fire(); }
  };
  document.addEventListener('keydown', onKey);
  S.wrap.append(hitEl, fireBtn);
  function paintDoor(d) {
    if (d.state === 'good') {
      K3.tint(d.g, '#4CAF50', .7);
      K3.recolorSign(d.s, '✓ ' + d.a.t, { bg: '#4CAF50', fg: '#FFFFFF', edge: '#2E7D32', px: 64 });
    } else {
      K3.tint(d.g, '#C0392B', .6);
      for (let i = -2; i <= 2; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.2, 6), K3.mat('#5A5A66')); b.position.set(i * .3, .6, .1); d.g.add(b); }
      K3.recolorSign(d.s, d.a.t, { bg: '#C0392B', fg: '#FFFFFF', edge: '#7A1F15', px: 64 });
    }
  }
  S.maze = () => M;
  /* الباب الخاطئ يُغلق بحاجز عند مدخله */
  function block(d) {
    const o = M.open[d.r][d.c], p = at(d.c, d.r);
    const [, [dc, dr]] = Object.entries(DIRS).find(([, v]) => o & v[2]);
    const x = p.x + dc * MZ.cell * .5, z = p.z + dr * MZ.cell * .5;
    M.boxes.push(dc ? { x, z, hw: MZ.wallT / 2, hd: MZ.cell / 2 } : { x, z, hw: MZ.cell / 2, hd: MZ.wallT / 2 });
  }

  /* ---------- خريطة صغيرة في الزاوية: الجدران والأبواب واللاعب ---------- */
  const map = el('canvas', 'k3-map');
  const joyEl = el('div', 'k3-joy', '<i></i>');
  S.wrap.append(map, joyEl);
  let mapBase = null;
  const MK = 9;
  function paintMap() {
    const th = K3.theme(), W = M.cols * MK + 8, H = M.rows * MK + 8, dpr = window.devicePixelRatio || 1;
    map.width = W * dpr; map.height = H * dpr;
    map.style.width = W + 'px'; map.style.height = H + 'px';
    const g = map.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    g.fillStyle = th.dark ? 'rgba(10,10,30,.72)' : 'rgba(255,255,255,.85)';
    g.beginPath(); g.roundRect(0, 0, W, H, 8); g.fill();
    g.strokeStyle = th.wall2; g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath();
    for (let r = 0; r < M.rows; r++) for (let c = 0; c < M.cols; c++) {
      const o = M.open[r][c], X = 4 + c * MK, Y = 4 + r * MK;
      if (!(o & 1)) { g.moveTo(X, Y); g.lineTo(X + MK, Y); }
      if (!(o & 8)) { g.moveTo(X, Y); g.lineTo(X, Y + MK); }
      if (r === M.rows - 1) { g.moveTo(X, Y + MK); g.lineTo(X + MK, Y + MK); }
      if (c === M.cols - 1) { g.moveTo(X + MK, Y); g.lineTo(X + MK, Y + MK); }
    }
    g.stroke();
    mapBase = g.getImageData(0, 0, map.width, map.height);
  }
  function drawMap() {
    if (!mapBase) return;
    const g = map.getContext('2d'), th = K3.theme();
    g.putImageData(mapBase, 0, 0);
    const toMap = (x, z) => [4 + (x / MZ.cell + (M.cols - 1) / 2 + .5) * MK, 4 + (z / MZ.cell + (M.rows - 1) / 2 + .5) * MK];
    M.doors.forEach(d => {
      const p = at(d.c, d.r), [x, y] = toMap(p.x, p.z);
      g.fillStyle = d.state === 'good' ? '#4CAF50' : d.state === 'bad' ? '#C0392B' : th.gold;
      g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
    });
    (M.mons || []).forEach(m => { const [x, z] = monPos(m), [mx, my] = toMap(x, z); g.fillStyle = m.stun > 0 ? '#9A9AA6' : m.color; g.beginPath(); g.arc(mx, my, 3, 0, 7); g.fill(); });
    const [px, py] = toMap(P.x, P.z);
    g.fillStyle = th.accent; g.strokeStyle = '#FFFFFF'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(px, py, 3.8, 0, 7); g.fill(); g.stroke();
  }

  S.setQuestion = q => {
    S.q = q; S.collected = []; S.missed = false; S.answered = false;
    S.need = needAll(q) ? answersOf(q).length : 1;
    const answers = mixAnswers(q);
    M = makeMaze(answers.length);
    M.doors.forEach((d, k) => { d.a = answers[k]; d.state = ''; });
    const p = at(M.sc, M.sr);
    P.x = p.x; P.z = p.z; P.vx = P.vz = 0; P.knock = null; P.push = null; P.yaw = 0; P.lock = 0; P.turnAt = -9;
    spawnMons();
    M.pcell = [M.sc, M.sr]; M.pmap = pathMap(M.sc, M.sr);
    draw();
    camera.position.set(p.x, 12, p.z + 7);
  };

  /* ---------- الحركة الحرة مع التصادم بالجدران ---------- */
  function collide(nx, nz) {
    const R = MZ.R;
    for (let it = 0; it < 2; it++) for (const b of M.boxes) {
      const cx = Math.max(b.x - b.hw, Math.min(nx, b.x + b.hw)), cz = Math.max(b.z - b.hd, Math.min(nz, b.z + b.hd));
      const dx = nx - cx, dz = nz - cz, d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = cx + dx / d * R; nz = cz + dz / d * R; }
      else if (b.hw < b.hd) nx = b.x + Math.sign(nx - b.x || 1) * (b.hw + R);
      else nz = b.z + Math.sign(nz - b.z || 1) * (b.hd + R);
    }
    return [nx, nz];
  }
  function reach(door) {
    const pt = new THREE.Vector3(door.s.position.x, 2.2, door.s.position.z);
    if (door.a.ok) {
      door.state = 'good';
      paintDoor(door);
      S.collected.push(door.a.t);
      Play.right(S.collected[S.collected.length - 1]); if (S.paint) S.paint(S.collected.length);
      if (S.collected.length < S.need) { K3.burstAt(S, pt, true, '✓'); FX.play('good'); return; }
      S.answered = true;
      K3.burstAt(S, pt, true, S.missed ? '✓' : '+١');
      FX.play('ok');
      Play.finish(S.missed ? 0 : 1, { delay: 1100 });
    } else {
      door.state = 'bad';
      paintDoor(door);
      S.missed = true;
      K3.burstAt(S, pt, false);
      FX.play('bad');
      /* يرتدّ اللاعب إلى الخانة المجاورة ثم يُغلق الباب */
      const o = M.open[door.r][door.c], [, [dc, dr]] = Object.entries(DIRS).find(([, v]) => o & v[2]);
      const to = at(door.c + dc, door.r + dr);
      P.knock = { fx: P.x, fz: P.z, tx: to.x, tz: to.z, t: 0, door };
      P.vx = P.vz = 0;
      Play.mistake(door.a.t);
    }
  }
  /* عصا التحكم: اسحب بإصبعك من أي مكان في اللوحة */
  K3.controls(S, {
    hold(e, phase) {
      if (phase === 'down' && e) {
        joy.o = { x: e.clientX, y: e.clientY };
        const r = S.wrap.getBoundingClientRect();
        joyEl.style.left = (e.clientX - r.left) + 'px'; joyEl.style.top = (e.clientY - r.top) + 'px';
        joyEl.classList.add('on');
      } else if (phase === 'move' && joy.o && e) {
        const dx = e.clientX - joy.o.x, dy = e.clientY - joy.o.y, len = Math.hypot(dx, dy);
        const k = len < 6 ? 0 : Math.min(1, len / 55) / len;
        joy.x = dx * k; joy.z = dy * k;
        joyEl.firstChild.style.transform = `translate(${Math.max(-28, Math.min(28, dx))}px, ${Math.max(-28, Math.min(28, dy))}px)`;
      } else if (phase === 'up') {
        joy.o = null; joy.x = joy.z = 0;
        joyEl.classList.remove('on'); joyEl.firstChild.style.transform = '';
      }
    },
  });

  S.onFrame = dt => {
    if (!M) return;
    const k = S.keys;
    let ix = joy.x, iz = joy.z;
    if (k.ArrowLeft || k.KeyA) ix -= 1;
    if (k.ArrowRight || k.KeyD) ix += 1;
    if (k.ArrowUp || k.KeyW) iz -= 1;
    if (k.ArrowDown || k.KeyS) iz += 1;
    const len = Math.hypot(ix, iz);
    if (len > 1) { ix /= len; iz /= len; }
    const sp = 4.8, live = S.started && !S.answered && !Play.roundDone && !Play.finished;
    P.fireCd = Math.max(0, P.fireCd - dt);
    if (P.push) {
      /* دفعة الوحش: اندفاع قوي إلى الخلف ينزلق على الجدران ويتباطأ */
      const u = P.push; u.t -= dt;
      const k = Math.max(0, u.t / u.max);
      [P.x, P.z] = collide(P.x + u.vx * k * dt, P.z + u.vz * k * dt);
      P.vx = P.vz = 0;
      if (u.t <= 0) P.push = null;
    } else if (P.knock) {
      const n = P.knock;
      n.t = Math.min(1, n.t + dt * 3.2);
      const e = K3.ease(n.t);
      P.x = n.fx + (n.tx - n.fx) * e; P.z = n.fz + (n.tz - n.fz) * e;
      if (n.t >= 1) { block(n.door); P.knock = null; }
    } else {
      P.vx += ((live ? ix : 0) * sp - P.vx) * Math.min(1, dt * 10);
      P.vz += ((live ? iz : 0) * sp - P.vz) * Math.min(1, dt * 10);
      [P.x, P.z] = collide(P.x + P.vx * dt, P.z + P.vz * dt);
      if (live) {
        const door = M.doors.find(d => { if (d.state) return false; const p = at(d.c, d.r); return Math.hypot(p.x - P.x, p.z - P.z) < 1; });
        if (door) reach(door);
      }
    }
    const moving = Math.hypot(P.vx, P.vz);
    if (hero) {
      /* بعد دفعة الوحش تبقى جهة التصويب كما كانت قبلها، ولو ضغط اللاعب للهرب */
      P.lock = Math.max(0, P.lock - dt);
      if (moving > .3 && !P.lock && !P.push) {
        const y = Math.atan2(-P.vx, -P.vz);
        if (Math.cos(y - P.yaw) < 0) { P.oldYaw = P.yaw; P.turnAt = S.t; }
        P.yaw = y;
      }
      hero.rotation.y += ((P.yaw - hero.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 10);
      hero.position.set(P.x, .65 + Math.abs(Math.sin(S.t * 8)) * Math.min(.14, moving * .03), P.z);
      if (!P.push && !P.lock) hero.userData.body.rotation.y += dt * (1 + moving * .4);
      aimEl.position.set(P.x, 0, P.z); aimEl.rotation.y = hero.rotation.y;
      shadow.position.set(P.x, .02, P.z);
    }
    M.doors.forEach(d => { if (d.pad && !d.state) d.pad.material.opacity = .35 + Math.sin(S.t * 4) * .25; });
    /* خانة اللاعب: تُحدَّث خريطة المسافات حين يتغير */
    const pc = Math.max(0, Math.min(M.cols - 1, Math.round(P.x / MZ.cell + (M.cols - 1) / 2))), pr = Math.max(0, Math.min(M.rows - 1, Math.round(P.z / MZ.cell + (M.rows - 1) / 2)));
    if (pc !== M.pcell[0] || pr !== M.pcell[1]) { M.pcell = [pc, pr]; M.pmap = pathMap(pc, pr); }
    (M.mons || []).forEach(m => {
      const u = m.g && m.g.userData; if (!u) return;
      if (m.stun > 0) {
        m.stun -= dt;
        u.body.rotation.z += (1.25 - u.body.rotation.z) * Math.min(1, dt * 6);
        u.daze.visible = true; u.daze.rotation.y += dt * 5;
        u.glow.material.opacity = .12;
        if (m.stun <= 0) { u.skin.color.set(u.color); u.skin.emissive.copy(K3.col(u.color).multiplyScalar(.25)); u.daze.visible = false; m.rest = .4; sparks(...monPos(m).flatMap((v, i) => i ? [.9, v] : [v]), u.color, 10); }
      } else {
        u.body.rotation.z *= 1 - Math.min(1, dt * 6);
        u.glow.material.opacity = .35 + Math.sin(S.t * 5 + m.ph) * .15;
        if (m.rest > 0) m.rest -= dt;
        else if (live) { m.t += (m.chasing ? MZ_MON.chase : MZ_MON.speed) * dt; if (m.t >= 1 || m.dir == null) stepMon(m); }
      }
      const [x, z] = monPos(m), bob = m.stun > 0 ? .45 : .85 + Math.sin(S.t * 3 + m.ph) * .12;
      m.g.position.set(x, 0, z);
      u.body.position.y = bob; u.body.rotation.y += dt * (m.stun > 0 ? .3 : m.chasing ? 4 : 1.6);
      u.glow.position.y = bob;
      u.sh.position.y = -bob + .02 + bob;
      /* اللمس: دفعة قوية بعيدًا عن الوحش */
      if (live && m.stun <= 0 && !P.push && !P.knock && Math.hypot(x - P.x, z - P.z) < .95) {
        let vx = P.x - x, vz = P.z - z, d = Math.hypot(vx, vz) || 1;
        if (d < .05) { vx = Math.sin(P.yaw); vz = Math.cos(P.yaw); d = 1; }
        P.push = { vx: vx / d * MZ_MON.push, vz: vz / d * MZ_MON.push, t: .6, max: .6 };
        /* استدار هاربًا قبل اللمسة بلحظة؟ تعود جهته إلى ما كانت عليه */
        if (S.t - P.turnAt < .45 && (Math.sin(P.oldYaw) * vx + Math.cos(P.oldYaw) * vz) / d > .5) P.yaw = P.oldYaw;
        P.turnAt = -9; P.lock = 1.5;
        m.rest = 1.2; shake = .35;
        hitEl.classList.add('on'); setTimeout(() => hitEl.classList.remove('on'), 120);
        sparks(P.x, .9, P.z, '#FF7043', 12);
        FX.play('nope');
      }
    });
    /* الطلقات */
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.life -= dt;
      const nx = s.m.position.x + s.dx * 16 * dt, nz = s.m.position.z + s.dz * 16 * dt;
      let done = s.life <= 0;
      if (!done && inWall(nx, nz)) { done = true; const q = s.m.position; puff(q.x, .85, q.z, '#BFFBFF', { s: .8, grow: 6, life: .2 }); sparks(q.x, .85, q.z, '#7DF9FF', 9); FX.play('pop'); }
      s.m.position.set(nx, .85, nz);
      s.m.userData.r1.rotation.y += dt * 14; s.m.userData.r2.rotation.y -= dt * 11; s.m.scale.setScalar(1 + Math.sin(S.t * 40) * .08);
      for (s.tr += dt; s.tr > .018; s.tr -= .018) puff(nx - s.dx * 16 * s.tr + K3.rnd(-.06, .06), .85 + K3.rnd(-.06, .06), nz - s.dz * 16 * s.tr + K3.rnd(-.06, .06), Math.random() < .3 ? '#FFD84A' : '#45C8FF', { s: K3.rnd(.4, .62), grow: -1.6, life: .3, o: .85, solid: true });
      if (!done) for (const m of M.mons || []) {
        if (m.stun > 0) continue;
        const [x, z] = monPos(m);
        if (Math.hypot(x - nx, z - nz) < .75) {
          done = true; m.stun = MZ_MON.stun; m.chasing = false;
          const u = m.g.userData; u.skin.color.set('#9A9AA6'); u.skin.emissive.setRGB(0, 0, 0);
          boom(x, .9, z, m.color);
          break;
        }
      }
      if (done) { world.remove(s.m); shots.splice(i, 1); }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const p = fx[i]; p.life -= dt; p.v.y -= p.g * dt; p.m.position.addScaledVector(p.v, dt);
      if (p.grow) { const k = Math.max(.02, p.m.scale.x + p.grow * dt); p.m.scale.set(k, k, p.m.isSprite ? 1 : k); }
      if (p.spin) { p.m.rotation.x += p.spin * dt; p.m.rotation.z += p.spin * .7 * dt; if (p.m.position.y < .1) { p.m.position.y = .1; p.v.y = Math.abs(p.v.y) * .4; } }
      p.m.material.opacity = Math.max(0, p.life / p.max) * p.o;
      if (p.life <= 0) { world.remove(p.m); p.m.material.dispose(); fx.splice(i, 1); }
    }
    shake = Math.max(0, shake - dt * 1.5);
    drawMap();
    camera.position.x += (P.x - camera.position.x) * Math.min(1, dt * 4);
    camera.position.z += (P.z + 7 - camera.position.z) * Math.min(1, dt * 4);
    camera.position.y += (12 - camera.position.y) * Math.min(1, dt * 3);
    const sk = shake * .35;
    camera.position.x += K3.rnd(-sk, sk); camera.position.z += K3.rnd(-sk, sk);
    camera.lookAt(camera.position.x, 0, camera.position.z - 9);
  };
  S.size();
  return S;
}

Play.register({
  settings: [
    { key: 'mons', label: 'عدد الوحوش', kind: 'range', min: 1, max: 5, def: 3 },
    'lives', 'timer',
  ],
  label: q => q.q,
  answer: q => answersOf(q).join('، '),
  round(q, i) {
    if (i === 0 || !MZ3 || !MZ3.wrap.isConnected) {
      if (MZ3) MZ3.wrap.remove();
      MZ3 = maze3dScene();
      Play.board.appendChild(MZ3.wrap);
      MZ3.size();
    }
    MZ3.paint = needHead(q.q, needAll(q) ? answersOf(q).length : 1);

    qOver(MZ3.wrap, MZ3.paint.el);
    K3.fonts.then(() => MZ3.setQuestion(q));
  },
});

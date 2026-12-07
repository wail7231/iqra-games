/* الجزر الطائرة (ثلاثي الأبعاد) — جزر صغيرة تطفو في السماء على شبكة، وعلى بعضها لافتات الإجابات.
   يقفز اللاعب من جزيرة إلى جارتها: أعلى = للأمام، أسفل = للخلف، يمين ويسار (بالأسهم أو السحب، أو لمس الجزيرة المجاورة).
   الهبوط على جزيرة إجابة = اختيارها: الصحيحة تخضرّ (نقطة إن كانت أول اختيار)، والخاطئة تهتز وتسقط ويعود اللاعب.
   الجزر متاهة معلّقة في السماء: ممرات تتفرع وتنتهي بطرق مسدودة، والإجابات في نهايات فروع مختلفة،
   فلا يصل اللاعب إلى إجابة إلا بطريقها الخاص. وبعض الإجابات في قفص ملوّن لا يُفتح إلا بالمرور على
   جزيرة المفتاح التي بلونه، وهي في فرع آخر. مع كل سؤال تغوص الجزر القديمة وتصعد جزر جديدة. */
'use strict';

const ISL = { cols: 9, rows: 9, dx: 2.4, dz: 2.6 };
const ISL_LOCKS = ['#2F80ED', '#9B51E0', '#E07B00'];
const ISL_START = Math.floor(ISL.cols / 2);
let ISLE = null;

function islandsScene() {
  const S = K3.create({ fov: 50, fogNear: 30, fogFar: 80, ratio: .62 });
  const { scene, camera } = S;
  const board = new THREE.Group();
  scene.add(board);
  let cells = [], hero, shadow, old = null;
  const P = S.P = { c: ISL_START, r: 0, prev: null, hop: null, x: 0, z: 0, y: 0 };
  S.q = null; S.collected = []; S.need = 1; S.missed = false; S.answered = false;
  const pos = (c, r) => new THREE.Vector3((c - (ISL.cols - 1) / 2) * ISL.dx, 0, -r * ISL.dz);

  camera.position.set(0, 7.5, 8);

  S.onTheme = th => {
    K3.horizon(S, th, { radius: 70, y: -14, hills: false });
    K3.weather(S, th, { w: 26, h: 16, d: 50, cz: -8, cy: -6 });
    /* غيوم تحت الجزر */
    for (let i = 0; i < 24; i++) {
      const c = K3.cloud(K3.rnd(.8, 1.6), th.dark ? '#3A4A80' : '#FFFFFF', th.dark ? .55 : .92);
      c.position.set(K3.rnd(-20, 20), K3.rnd(-7, -3.5), K3.rnd(-48, 6));
      c.userData.drift = K3.rnd(.2, .6);
      S.env.add(c);
    }
    S.fx.push(dt => S.env.children.forEach(c => { if (c.userData.drift) { c.position.x += c.userData.drift * dt; if (c.position.x > 18) c.position.x = -18; } }));
    if (hero) scene.remove(hero, shadow);
    hero = K3.player();
    shadow = K3.blob(.5, .3);
    scene.add(hero, shadow);
    if (S.q) build(true);
  };

  /* ---------- جزيرة واحدة: سطح بلون الأرض وصخرة مقلوبة تحتها وزينة صغيرة ---------- */
  function island(th, big, a) {
    const g = new THREE.Group();
    const R = big ? 1.05 : .9;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(R, R * .92, .32, 9), K3.mat(th.ground, { flatShading: true }));
    top.position.y = -.16; g.add(top);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(R * .9, R * 1.7, 9), K3.mat(th.dark ? '#2A2550' : th.sketch ? '#FFFFFF' : '#9C7A55', { flatShading: true }));
    rock.rotation.x = Math.PI; rock.position.y = -.32 - R * .85; g.add(rock);
    if (th.sketch) { [top, rock].forEach(m => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: '#2B4C7E' })); e.position.copy(m.position); e.rotation.copy(m.rotation); g.add(e); }); }
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.02, R * 1.02, .08, 9), K3.mat(th.ground2, { flatShading: true }));
    lip.position.y = -.3; g.add(lip);
    const patch = K3.tuftPatch(th, a ? 4 : 7); patch.scale.setScalar(.75); patch.position.y = 0; g.add(patch);
    if (!a && Math.random() < .55) {
      const p = K3.prop(th, .38);
      p.position.set(K3.rnd(-.4, .4), 0, K3.rnd(-.5, -.2));
      g.add(p);
    }
    if (a) {
      /* لافتة الإجابة على عمود */
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.1, 6), K3.mat(th.wall2));
      post.position.set(0, .55, -.55); g.add(post);
      const s = K3.sign(a.t, { h: .74, px: 64 });
      const maxW = 2.45;
      if (s.scale.x > maxW) s.scale.set(maxW, maxW / s.userData.ratio, 1);
      s.position.set(0, 1.35, -.55);
      g.add(s);
      g.userData.sign = s;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(R * .75, .05, 6, 32), K3.glow(th.gold));
      ring.rotation.x = Math.PI / 2; ring.position.y = .02; g.add(ring);
      g.userData.ring = ring;
    }
    g.userData.R = R;
    g.userData.top = top;
    return g;
  }

  /* ---------- الشبكة: متاهة من الجزر. العُقد في الخانات الزوجية، وبين كل عقدتين متصلتين جزيرة جسر ----------
     الإجابات في الطرق المسدودة الأبعد (فلا تقطع طريقًا إن سقطت)، والمفاتيح في طرق مسدودة أخرى */
  function layout(answers) {
    for (let tries = 0; tries < 120; tries++) {
      const NC = 5, NR = Math.min(8, 5 + Math.floor(tries / 30) + (answers.length > 6 ? 2 : answers.length > 4 ? 1 : 0));
      const cols = NC * 2 - 1, rows = NR * 2 - 1, sN = 2;
      const grid = [...Array(rows)].map(() => Array(cols).fill(null));
      const seen = [...Array(NR)].map(() => Array(NC).fill(false));
      const stack = [[sN, 0]]; seen[0][sN] = true; grid[0][sN * 2] = 'plain';
      while (stack.length) {
        const [c, r] = stack[stack.length - 1];
        const nb = shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]]).filter(([dc, dr]) => c + dc >= 0 && r + dr >= 0 && c + dc < NC && r + dr < NR && !seen[r + dr][c + dc]);
        if (!nb.length) { stack.pop(); continue; }
        const [dc, dr] = nb[0];
        seen[r + dr][c + dc] = true;
        grid[r * 2 + dr][c * 2 + dc] = 'plain'; grid[(r + dr) * 2][(c + dc) * 2] = 'plain';
        stack.push([c + dc, r + dr]);
      }
      /* حلقات قليلة حتى لا يكون كل شيء طريقًا واحدًا */
      for (let k = 0; k < 2; k++) { const c = 1 + 2 * Math.floor(Math.random() * (NC - 1)), r = 2 * Math.floor(Math.random() * NR); if (grid[r][c] === null) grid[r][c] = 'plain'; }
      /* المسافة من البداية والطرق المسدودة */
      const dist = [...Array(rows)].map(() => Array(cols).fill(-1)); dist[0][sN * 2] = 0;
      const q = [[sN * 2, 0]];
      const nbs = (c, r) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => [c + dc, r + dr]).filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows && grid[y][x] !== null);
      for (let h = 0; h < q.length; h++) { const [c, r] = q[h]; for (const [x, y] of nbs(c, r)) if (dist[y][x] < 0) { dist[y][x] = dist[r][c] + 1; q.push([x, y]); } }
      const ends = [];
      for (let r = 0; r < rows; r += 2) for (let c = 0; c < cols; c += 2) if (grid[r][c] && nbs(c, r).length === 1 && dist[r][c] >= 4) ends.push({ c, r, d: dist[r][c] });
      const nLock = answers.length >= 5 ? 2 : answers.length >= 3 ? 1 : 0;
      if (ends.length < answers.length + nLock) continue;
      /* الإجابات: الأبعد ثم الأبعد عن المختارة، والمفاتيح في الباقي */
      const pick = [ends.sort((a, b) => b.d - a.d)[0]];
      while (pick.length < answers.length) pick.push(ends.filter(e => !pick.includes(e)).map(e => ({ e, s: Math.min(...pick.map(p => Math.abs(p.c - e.c) + Math.abs(p.r - e.r))) + e.d * .4 })).sort((a, b) => b.s - a.s)[0].e);
      const rest = shuffle(ends.filter(e => !pick.includes(e)));
      shuffle(pick).forEach((p, k) => { grid[p.r][p.c] = { k }; });
      /* القفل على الصحيحة غالبًا وعلى خاطئة أحيانًا */
      const okIdx = answers.map((a, k) => a.ok ? k : -1).filter(k => k >= 0), badIdx = answers.map((a, k) => a.ok ? -1 : k).filter(k => k >= 0);
      const lockOn = [];
      for (let i = 0; i < nLock; i++) { const pool = (i === 0 && Math.random() < .75 ? okIdx : badIdx).filter(k => !lockOn.includes(k)); if (pool.length) lockOn.push(pool[Math.floor(Math.random() * pool.length)]); }
      lockOn.forEach((k, i) => {
        const cell = pick.find(p => grid[p.r][p.c].k === k); grid[cell.r][cell.c].lock = i;
        const sw = rest[i]; grid[sw.r][sw.c] = { sw: i };
      });
      return { grid, cols, rows };
    }
    /* احتياط نادر: صف مستقيم */
    const grid = [...Array(5)].map(() => Array(9).fill('plain'));
    answers.forEach((a, k) => { grid[4][k % 9] = { k }; });
    return { grid, cols: 9, rows: 5 };
  }
  /* قفص ملوّن حول جزيرة الإجابة المقفلة */
  function cage(color) {
    const g = new THREE.Group(), m = K3.mat(color, { emissive: K3.col(color).multiplyScalar(.3) });
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, b = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.5, 6), m); b.position.set(Math.cos(a) * .78, .75, Math.sin(a) * .78); g.add(b); }
    for (const y of [.05, 1.5]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.8, .06, 6, 30), m); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, .14), m); lock.position.set(0, .75, .82); g.add(lock);
    const sh = new THREE.Mesh(new THREE.TorusGeometry(.1, .035, 6, 16, Math.PI), m); sh.position.set(0, .92, .82); g.add(sh);
    return g;
  }
  /* جزيرة المفتاح: بلّورة بلون القفل تدور فوق قاعدة */
  function switchDeco(color) {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.32, .4, .22, 8), K3.mat('#E9E3D6')); base.position.y = .11; g.add(base);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.32, 0), K3.mat(color, { emissive: K3.col(color).multiplyScalar(.45), flatShading: true })); gem.position.y = .75; gem.scale.y = 1.4; g.add(gem);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: K3.dotTex(), color, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(1.6, 1.6, 1); glow.position.y = .75; g.add(glow);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.7, .05, 6, 30), K3.glow(color)); ring.rotation.x = Math.PI / 2; ring.position.y = .03; g.add(ring);
    g.userData = { gem, glow };
    return g;
  }
  function build(keep) {
    const th = K3.theme();
    if (old) { old.forEach(c => board.remove(c.g)); old = null; }
    if (cells.length) { old = cells; old.forEach(c => { c.sink = 0; }); }
    const answers = keep && S.answers ? S.answers : mixAnswers(S.q, Infinity, S.collected);
    S.answers = answers;
    /* الأرخبيل يطول بعدد الإجابات: ثلاث إجابات تقريبًا لكل صف إضافي */
    const L = keep && S.layout ? S.layout : layout(answers);
    S.layout = L;
    ISL.cols = L.cols; ISL.rows = L.rows;
    const grid = L.grid;
    cells = [];
    for (let r = 0; r < ISL.rows; r++) for (let c = 0; c < ISL.cols; c++) {
      const v = grid[r][c], p = pos(c, r);
      if (v === null) {
        /* صخور صغيرة طافية في الفجوات للزينة فقط (لا يُقفز إليها) */
        if (Math.random() < .3) { const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(K3.rnd(.18, .34), 0), K3.mat(th.dark ? '#3A3570' : '#A8896A', { flatShading: true })); rk.position.set(p.x + K3.rnd(-.6, .6), K3.rnd(-2.4, -1.2), p.z + K3.rnd(-.6, .6)); board.add(rk); cells.push({ c: -9, r: -9, g: rk, deco: true, rise: 1, ph: Math.random() * 6, base: rk.position.y }); }
        continue;
      }
      const a = v && typeof v === 'object' && 'k' in v ? answers[v.k] : null;
      const g = island(th, !!a, a);
      const cell = { c, r, a, g, rise: -(r * .1 + c * .04), state: '', ph: Math.random() * 6, lock: v && v.lock != null ? v.lock : null, sw: v && v.sw != null ? v.sw : null };
      if (cell.lock != null) { const cg = cage(ISL_LOCKS[cell.lock]); g.add(cg); g.userData.cage = cg; cell.locked = !(keep && S.unlocked && S.unlocked.includes(cell.lock)); if (!cell.locked) cg.visible = false; }
      if (cell.sw != null) { const sd = switchDeco(ISL_LOCKS[cell.sw]); g.add(sd); g.userData.sw = sd; cell.pressed = !!(keep && S.unlocked && S.unlocked.includes(cell.sw)); }
      g.position.set(p.x, -9, p.z);
      g.rotation.y = K3.rnd(-.3, .3);
      board.add(g);
      cells.push(cell);
    }
    P.c = ISL_START; P.r = 0; P.prev = null; P.hop = null;
  }
  S.cells = () => cells;
  const cellAt = (c, r) => cells.find(x => x.c === c && x.r === r && x.state !== 'gone' && !x.deco);
  S.setQuestion = q => {
    S.q = q; S.collected = []; S.missed = false; S.answered = false; S.answers = null; S.layout = null; S.unlocked = [];
    S.need = needAll(q) ? answersOf(q).length : 1;
    build(false);
  };

  /* ---------- الحركة: قفزة من جزيرة إلى جارتها ---------- */
  function hopTo(c, r, back) {
    if (P.hop || S.answered || Play.roundDone) return;
    const to = cellAt(c, r);
    if (!to || to.state === 'bad' || (to.locked && !back)) {
      if (!back) { FX.play(to && to.locked ? 'nope' : 'tick'); hero.userData.nudge = { t: 0, dc: c - P.c, dr: r - P.r }; if (to && to.locked) to.rattle = .4; }
      return;
    }
    P.hop = { from: { c: P.c, r: P.r }, to, t: 0, back };
    if (!back) P.prev = { c: P.c, r: P.r };
    P.c = c; P.r = r;
    FX.play('tick');
  }
  function land(cell) {
    if (cell.sw != null && !cell.pressed) {
      /* المفتاح: تنطفئ البلّورة ويُفتح القفص الذي بلونها */
      cell.pressed = true; S.unlocked.push(cell.sw);
      const sd = cell.g.userData.sw; sd.userData.gem.material.color.set('#FFFFFF'); sd.userData.glow.material.opacity = .15;
      const tgt = cells.find(x => x.lock === cell.sw);
      if (tgt) { tgt.locked = false; tgt.opening = 0; K3.burstAt(S, tgt.g.position.clone().add(new THREE.Vector3(0, 1.4, 0)), true, '🔓'); }
      FX.play('good');
      return;
    }
    if (!cell.a || cell.state) return;
    const pt = cell.g.position.clone().add(new THREE.Vector3(0, 1.3, 0));
    if (cell.a.ok) {
      cell.state = 'good';
      K3.tint(cell.g, '#4CAF50', .55);
      K3.recolorSign(cell.g.userData.sign, '✓ ' + cell.a.t, { bg: '#4CAF50', fg: '#FFFFFF', edge: '#2E7D32', px: 64 });
      S.collected.push(cell.a.t);
      Play.right(S.collected[S.collected.length - 1]); if (S.paint) S.paint(S.collected.length);
      if (S.collected.length < S.need) { K3.burstAt(S, pt, true, '✓'); FX.play('good'); return; }
      S.answered = true;
      K3.burstAt(S, pt, true, S.missed ? '✓' : '+١');
      FX.play('ok');
      Play.finish(S.missed ? 0 : 1, { delay: 1300 });
    } else {
      cell.state = 'bad';
      cell.fall = 0;
      K3.tint(cell.g, '#C0392B', .5);
      S.missed = true;
      K3.burstAt(S, pt, false);
      FX.play('bad');
      if (!Play.mistake(cell.a.t)) setTimeout(() => { if (P.prev) hopTo(P.prev.c, P.prev.r, true); }, 380);
    }
  }
  const move = d => {
    if (d === 'up') hopTo(P.c, P.r + 1);
    if (d === 'down') hopTo(P.c, P.r - 1);
    if (d === 'left') hopTo(P.c - 1, P.r);
    if (d === 'right') hopTo(P.c + 1, P.r);
  };
  K3.controls(S, {
    dir: move,
    tap(e) {
      if (!e) return;
      /* لمس جزيرة مجاورة = القفز إليها */
      const hit = K3.pick(S, e, cells.map(c => c.g));
      if (!hit) return;
      const cell = cells.find(c => { let o = hit.object; while (o && o !== c.g) o = o.parent; return o === c.g; });
      if (cell && Math.abs(cell.c - P.c) + Math.abs(cell.r - P.r) === 1) hopTo(cell.c, cell.r);
    },
  });

  S.onFrame = dt => {
    /* صعود الجزر الجديدة وغوص القديمة */
    cells.forEach(c => {
      if (c.deco) { c.g.position.y = c.base + Math.sin(S.t * 1.1 + c.ph) * .12; c.g.rotation.y += dt * .3; return; }
      const u = c.g.userData;
      if (u.sw) { u.sw.userData.gem.rotation.y += dt * (c.pressed ? .4 : 2); u.sw.userData.gem.position.y = .75 + Math.sin(S.t * 3 + c.ph) * .08; }
      if (u.cage) {
        if (c.opening != null) { c.opening += dt; u.cage.position.y = -c.opening * c.opening * 6; u.cage.scale.setScalar(Math.max(.01, 1 - c.opening)); if (c.opening > 1) { u.cage.visible = false; c.opening = null; } }
        if (c.rattle > 0) { c.rattle -= dt; u.cage.rotation.y = Math.sin(S.t * 50) * .08 * c.rattle / .4; }
      }
      c.rise = Math.min(1, c.rise + dt * 1.6);
      const k = K3.ease(Math.max(0, c.rise));
      let y = -9 + k * 9 + Math.sin(S.t * 1.4 + c.ph) * .08;
      if (c.state === 'bad') { c.fall += dt; y -= c.fall > .35 ? (c.fall - .35) * (c.fall - .35) * 18 : 0; c.g.position.x += Math.sin(S.t * 60) * .01; if (c.fall > 2) { c.state = 'gone'; board.remove(c.g); } }
      c.g.position.y = y;
      if (c.g.userData.ring) c.g.userData.ring.material.opacity = .6 + Math.sin(S.t * 4) * .3;
    });
    if (old) {
      old.forEach(c => { c.sink += dt * 1.2; c.g.position.y -= c.sink * c.sink * .5; });
      if (old[0] && old[0].sink > 2) { old.forEach(c => board.remove(c.g)); old = null; }
    }
    /* اللاعب يتبع الجزيرة التي يقف عليها، أو يطير في قفزة */
    const here = cellAt(P.c, P.r);
    let target = pos(P.c, P.r), baseY = here ? here.g.position.y : 0;
    if (P.hop) {
      P.hop.t = Math.min(1, P.hop.t + dt * 2.8);
      const k = P.hop.t, a = pos(P.hop.from.c, P.hop.from.r), b = pos(P.hop.to.c, P.hop.to.r);
      target = a.clone().lerp(b, k);
      const fromCell = cellAt(P.hop.from.c, P.hop.from.r);
      baseY = (fromCell ? fromCell.g.position.y : 0) * (1 - k) + P.hop.to.g.position.y * k + Math.sin(k * Math.PI) * 1.4;
      if (k >= 1) { const to = P.hop.to, back = P.hop.back; P.hop = null; if (!back) land(to); }
    }
    P.x += (target.x - P.x) * (P.hop ? 1 : Math.min(1, dt * 10));
    P.z += (target.z - P.z) * (P.hop ? 1 : Math.min(1, dt * 10));
    if (hero) {
      let nx = 0, nz = 0;
      const n = hero.userData.nudge;
      if (n) { n.t += dt * 4; const s = Math.sin(Math.min(1, n.t) * Math.PI) * .25; nx = n.dc * s; nz = -n.dr * s; if (n.t >= 1) hero.userData.nudge = null; }
      hero.position.set(P.x + nx, baseY + .5, P.z + nz);
      hero.userData.body.rotation.y += dt * 1.2;
      if (P.hop) hero.userData.body.rotation.x = P.hop.t * Math.PI * 2;
      else hero.userData.body.rotation.x *= .8;
      shadow.position.set(P.x, (here ? here.g.position.y : -9) + .01, P.z);
      shadow.visible = !P.hop;
    }
    /* الكاميرا خلف اللاعب ومن فوق، تتبعه بنعومة */
    const cx = P.x * .55, cz = P.z;
    camera.position.x += (cx - camera.position.x) * Math.min(1, dt * 3);
    camera.position.z += (cz + 7.4 - camera.position.z) * Math.min(1, dt * 3);
    camera.position.y += (7 - camera.position.y) * Math.min(1, dt * 3);
    camera.lookAt(camera.position.x * .9, -.6, camera.position.z - 9.6);
  };
  S.size();
  return S;
}

Play.register({
  settings: ['lives', 'timer'],
  label: q => q.q,
  answer: q => answersOf(q).join('، '),
  round(q, i) {
    if (i === 0 || !ISLE || !ISLE.wrap.isConnected) {
      if (ISLE) ISLE.wrap.remove();
      ISLE = islandsScene();
      Play.board.appendChild(ISLE.wrap);
      ISLE.size();
    }
    ISLE.paint = needHead(q.q, needAll(q) ? answersOf(q).length : 1);
    qOver(ISLE.wrap, ISLE.paint.el);
    K3.fonts.then(() => ISLE.setQuestion(q));
  },
});

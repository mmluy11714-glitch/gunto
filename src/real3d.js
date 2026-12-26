/* 盤を写実に見せる立体：光の計算、家・塔・道・麦の作り込み。絵は使わず、形と材質だけで作る。
   乱数は自前の物を使う（対戦の同期に使う乱数の順番を動かさないため）                       */
(() => {
  /* 光を正しい明るさ（リニア）で計算する。色は画面用の値のまま書いてあるので、
     材質の色がそろった所でまとめて直し、最後に画面用へ戻す（renderer.outputEncoding） */
  const fix = '#include <alphatest_fragment>\ndiffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(0.)), vec3(2.2));';
  ['standard', 'physical', 'basic'].forEach(k => {
    const s = THREE.ShaderLib[k];
    s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', fix);
  });
})();

const R3 = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rr = (a, b) => a + rnd() * (b - a);
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const grey = v => new THREE.Color(v, v, v);
  const warm = (hex, v) => new THREE.Color(hex).multiplyScalar(v);

  // 切妻屋根：段ごとに瓦を1枚ずつ少しずらして葺く。棟は X 方向
  function tiles(parts, o){
    const {L, half, rise, y, x = 0, z = 0} = o, a = Math.atan2(rise, half), S = Math.hypot(half, rise);
    const rows = o.rows, cols = o.cols, th = S / rows, tw = L / cols;
    for(const s of [1, -1]) for(let r = 0; r < rows; r++){
      const d = (r + .5) * th;                                  // 軒から棟へ
      const zz = half - d * Math.cos(a), yy = d * Math.sin(a);
      const n = cols + (r % 2);
      for(let c = 0; c < n; c++){
        let w = tw, xx = -L / 2 + (c + .5 - (r % 2) * .5) * tw;
        if(r % 2 && (c === 0 || c === n - 1)){ w = tw / 2; xx = c ? L / 2 - w / 2 : -L / 2 + w / 2; }
        parts.push(part(box(w * .95, .011, th * 1.25), grey(rr(.62, 1)), [x + xx, y + yy + .008 + rr(0, .003), z + s * zz],
                        [s * (a - .1), rr(-.02, .02), 0], null, true));
      }
    }
    parts.push(part(new THREE.CylinderGeometry(.013, .013, L * 1.01, 7), grey(.62), [x, y + rise + .012, z], [0, 0, Math.PI / 2], null, true));
  }
  // 妻壁つきの箱（上が三角の壁）
  function gableWall(w, h, d, rise){
    const sh = new THREE.Shape();
    sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(d / 2, h); sh.lineTo(0, h + rise); sh.lineTo(-d / 2, h); sh.lineTo(-d / 2, 0);
    const g = new THREE.ExtrudeGeometry(sh, {depth: w, bevelEnabled: false});
    g.translate(0, 0, -w / 2); g.rotateY(Math.PI / 2);
    const uv = g.attributes.uv; for(let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.2, uv.getY(i) * 2.2);
    return g;
  }
  const WOOD = 0x6a4a30, STONE = 0x9a9284;
  // 積み石の帯（家の土台・煙突）
  function stones(parts, w, d, h, at, rows, size){
    for(let r = 0; r < rows; r++){
      const hh = h / rows, y = at[1] + (r + .5) * hh;
      const side = (len, f) => { const n = Math.max(1, Math.round(len / size)); for(let i = 0; i < n; i++) f((-.5 + (i + .5) / n) * len + (r % 2 ? .004 : -.004), len / n * .94); };
      const put = (x, z, a, b) => parts.push(part(box(a, hh * .92, b), warm(STONE, rr(.66, 1.05)), [at[0] + x, y, at[2] + z], [0, rr(-.05, .05), 0]));
      for(const s of [1, -1]){ side(w, (x, l) => put(x, s * d / 2, l, .02 + rr(0, .006))); side(d, (z, l) => put(s * w / 2, z, .02 + rr(0, .006), l)); }
    }
  }
  // 窓：枠・桟・暗い硝子・鎧戸。z 正面向き
  function windowAt(parts, x, y, z, w, h, ry){
    const g = [part(box(w, h, .008), 0x2a3338, [0, 0, 0])];
    const bar = (a, b, px, py) => g.push(part(box(a, b, .016), 0xd9ccb2, [px, py, .003]));
    bar(w + .014, .009, 0, h / 2); bar(w + .02, .012, 0, -h / 2); bar(.009, h, w / 2, 0); bar(.009, h, -w / 2, 0); bar(.005, h, 0, 0); bar(w, .005, 0, 0);
    for(const s of [1, -1]) g.push(part(box(w * .5, h * 1.05, .008), 0x5d6b52, [s * (w * .78 + .004), 0, .003]));
    g.forEach(q => { q.rotateY(ry || 0); q.translate(x, y, z); parts.push(q); });
  }
  function doorAt(parts, x, y, z, w, h){
    for(let i = 0; i < 4; i++) parts.push(part(box(w / 4 * .92, h, .012), warm(0x7a5334, rr(.75, 1.1)), [x + (-1.5 + i) * w / 4, y + h / 2, z]));
    parts.push(part(box(w + .03, .014, .02), WOOD, [x, y + h + .006, z]));
    for(const s of [1, -1]) parts.push(part(box(.013, h, .02), WOOD, [x + s * (w / 2 + .007), y + h / 2, z]));
    parts.push(part(box(w + .04, .018, .05), warm(STONE, .95), [x, .009, z + .022]));
    parts.push(part(new THREE.SphereGeometry(.006, 6, 4), 0x2b2620, [x + w * .33, y + h * .48, z + .009]));
  }
  // 木組み（角柱・梁・筋かい）
  function timber(parts, w, d, h, rise, at){
    const [X, , Z] = at, t = .017, add = (a, b, c, p, r) => parts.push(part(box(a, b, c), warm(WOOD, rr(.8, 1.1)), [X + p[0], p[1], Z + p[2]], r));
    for(const sx of [1, -1]) for(const sz of [1, -1]) add(t, h, t, [sx * w / 2, h / 2, sz * d / 2]);
    for(const s of [1, -1]){
      add(w, t, t * .8, [0, h - .008, s * d / 2]); add(t * .8, t, d, [s * w / 2, h - .008, 0]);
      add(t * .7, rise + h * .1, t * .8, [s * w / 2, h + rise / 2 - .02, 0]);
      add(t * .7, h * .92, t * .7, [s * w / 2, h * .52, -d * .22], [.5, 0, 0]);
      add(t * .7, h * .92, t * .7, [s * w / 2, h * .52, d * .22], [-.5, 0, 0]);
    }
  }
  const cache = {};
  function shell(kind){
    if(cache[kind]) return cache[kind];
    seed = kind === 's' ? 11 : 23;
    const lo = LITE, wall = [], roof = [], det = [], W = (g, p, r) => wall.push(part(g, 0xffffff, p, r || null, null, true));
    if(kind !== 'c'){           // s＝開拓地、h＝港の入植地（ひとまわり大きい）
      const w = .33, d = .27, h = .19, rise = .15;
      W(gableWall(w, h, d, rise), [0, .02, 0]);
      tiles(roof, {L: .39, half: .18, rise: .2, y: .172, rows: lo ? 6 : 8, cols: lo ? 7 : 10});
      stones(det, w + .012, d + .012, .045, [0, 0, 0], 2, .05);
      timber(det, w + .004, d + .004, h + .02, rise, [0, 0, 0]);
      doorAt(det, .0, .02, d / 2 + .006, .072, .125);
      windowAt(det, -.105, .125, d / 2 + .004, .04, .052); windowAt(det, .105, .125, d / 2 + .004, .04, .052);
      windowAt(det, w / 2 + .004, .13, 0, .045, .052, Math.PI / 2); windowAt(det, -w / 2 - .004, .13, 0, .045, .052, -Math.PI / 2);
      stones(det, .05, .05, .2, [.1, .24, -.075], 5, .03); det.push(part(box(.07, .014, .07), warm(STONE, .8), [.1, .445, -.075]), part(box(.036, .02, .036), 0x1d1a18, [.1, .45, -.075]));
    } else {
      // 都市：母屋・別棟・石の塔
      const w = .36, d = .29, h = .24, rise = .16;
      W(gableWall(w, h, d, rise), [-.06, .02, .02]);
      tiles(roof, {L: .42, half: .195, rise: .215, y: .222, x: -.06, z: .02, rows: lo ? 6 : 9, cols: lo ? 7 : 11});
      stones(det, w + .012, d + .012, .06, [-.06, 0, .02], 2, .05);
      const T = []; timber(T, w + .004, d + .004, h + .02, rise, [-.06, 0, .02]); det.push(...T);
      doorAt(det, -.06, .02, d / 2 + .026, .08, .14);
      for(const x of [-.18, .06]){ windowAt(det, x, .105, d / 2 + .024, .042, .05); windowAt(det, x, .205, d / 2 + .024, .042, .045); }
      windowAt(det, -w / 2 - .064, .16, .02, .05, .06, -Math.PI / 2);
      // 塔：積み石を1つずつ並べた円筒
      const tx = .17, tz = -.13, R = .098, H = .5, rows = lo ? 9 : 12, n = lo ? 10 : 13;
      W(new THREE.CylinderGeometry(R * .95, R, H, 14), [tx, H / 2, tz]);
      for(let r = 0; r < rows; r++) for(let i = 0; i < n; i++){
        const a = (i + (r % 2) * .5) / n * 6.283, hh = H / rows;
        det.push(part(box(6.283 * R / n * .93, hh * .9, .022), warm(STONE, rr(.68, 1.08)), [tx + Math.sin(a) * R, (r + .5) * hh, tz + Math.cos(a) * R], [0, a, 0]));
      }
      for(let i = 0; i < 10; i++){ const a = i / 10 * 6.283; det.push(part(box(.04, .05, .026), warm(STONE, rr(.8, 1.05)), [tx + Math.sin(a) * (R + .012), H + .01, tz + Math.cos(a) * (R + .012)], [0, a, 0])); }
      const cr = lo ? 6 : 9;
      for(let r = 0; r < cr; r++){                               // とんがり屋根
        const y0 = r / cr, rad = .132 * (1 - y0), m = Math.max(5, Math.round(13 * (1 - y0)));
        for(let i = 0; i < m; i++){
          const a = (i + (r % 2) * .5) / m * 6.283, q = part(box(6.283 * rad / m * 1.02, .01, .062), grey(rr(.62, 1)), null, [1.06, 0, 0], null, true);
          q.translate(0, H + .05 + y0 * .25, rad * .86); q.rotateY(a); q.translate(tx, 0, tz); roof.push(q);
        }
      }
      roof.push(part(new THREE.ConeGeometry(.118, .235, 14), grey(.6), [tx, H + .145, tz], null, null, true));
      windowAt(det, tx + .02, .36, tz + R + .008, .032, .06);
      // 別棟
      W(gableWall(.17, .12, .17, .09), [.2, .015, .1]);
      tiles(roof, {L: .2, half: .115, rise: .12, y: .118, x: .2, z: .1, rows: lo ? 4 : 6, cols: lo ? 4 : 6});
      stones(det, .18, .18, .035, [.2, 0, .1], 1, .05);
      windowAt(det, .2, .085, .191, .04, .045);
      stones(det, .05, .05, .2, [-.17, .3, -.05], 5, .03); det.push(part(box(.07, .014, .07), warm(STONE, .8), [-.17, .505, -.05]));
    }
    if(kind === 'h') [...wall, ...roof, ...det].forEach(g => g.scale(1.22, 1.22, 1.22));
    return (cache[kind] = {wall: mergeParts(wall, .72), roof: mergeParts(roof), det});
  }
  // 旗：1枚の布。ひだを付けて止めておく
  function pennant(c, x, y, z){
    const g = new THREE.PlaneGeometry(.23, .135, 9, 3), p = g.attributes.position;
    for(let i = 0; i < p.count; i++){ const u = (p.getX(i) + .115) / .23; p.setZ(i, Math.sin(u * 7) * .02 * u); p.setY(i, p.getY(i) * (1 - u * .28) - u * u * .02); p.setX(i, u * .23); }
    g.computeVertexNormals();
    return part(g, c, [x, y, z], [0, -.35, 0]);
  }
  function detail(kind, p){
    p._bld = p._bld || {};
    if(p._bld[kind]) return p._bld[kind];
    const h = kind === 's' ? .62 : kind === 'h' ? .9 : .98, at = kind === 'c' ? [.17, -.13] : [-.13, -.02];
    const list = shell(kind).det.map(g => g.clone());
    if(!p.folk) list.push(part(new THREE.CylinderGeometry(.007, .009, h, 6), 0x5b4128, [at[0], h / 2, at[1]]),
              part(new THREE.SphereGeometry(.013, 8, 6), 0xc9a24a, [at[0], h, at[1]]),
              pennant(new THREE.Color(p.color), at[0], h - .085, at[1]));
    return (p._bld[kind] = mergeParts(list));
  }

  // 道：持ち主の色で塗った板を1枚ずつ並べる。両わきに縁木
  function road(L){
    seed = 31;
    const parts = [], n = Math.round(L / .062);
    for(let i = 0; i < n; i++)
      parts.push(part(box(L / n * .9, .026, .15 + rr(-.012, .01)), grey(rr(.6, 1)), [(-.5 + (i + .5) / n) * L, .008 + rr(-.003, .004), rr(-.004, .004)], [rr(-.03, .03), rr(-.05, .05), rr(-.05, .05)], null, true));
    for(const s of [1, -1]){
      parts.push(part(box(L * .98, .03, .02), grey(.66), [0, .014, s * .066], null, null, true));
      for(const e of [-1, 0, 1]) parts.push(part(new THREE.CylinderGeometry(.013, .014, .05, 7), grey(.8), [e * L * .45, .02, s * .066], null, null, true));
    }
    return mergeParts(parts, .75);
  }

  // 桟橋：横板を1枚ずつ渡し、下に梁、両端に杭
  function pier(parts, x, y, z, L, W, ry){
    const g = [], n = Math.round(L / .06), add = (q, v, p, r) => g.push(part(q, warm(0x9c7a52, v), p, r, null, true));
    for(let i = 0; i < n; i++) add(box(L / n * .88, .022, W + rr(-.014, .014)), rr(.62, 1.05), [(-.5 + (i + .5) / n) * L, rr(-.003, .003), rr(-.005, .005)], [0, rr(-.04, .04), 0]);
    for(const s of [1, -1]){
      add(box(L, .035, .026), .5, [0, -.028, s * W * .34]);
      for(const e of [1, -1]) add(new THREE.CylinderGeometry(.02, .023, .62, 8), rr(.5, .7), [e * L * .46, -.24, s * (W / 2 + .004)], [rr(-.04, .04), 0, rr(-.04, .04)]);
    }
    g.forEach(q => { q.rotateY(ry); q.translate(x, y, z); parts.push(q); });
  }

  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
  // 板の木目
  const woodCanvas = () => canvas(128, 128, (x, w, h) => {
    x.fillStyle = '#e4e4e4'; x.fillRect(0, 0, w, h); seed = 41;
    for(let i = 0; i < 90; i++){ const v = rr(0, w), g = 150 + rr(0, 90) | 0; x.strokeStyle = `rgba(${g},${g},${g},.5)`; x.lineWidth = rr(.5, 2); x.beginPath(); x.moveTo(v, 0); x.bezierCurveTo(v + rr(-5, 5), h * .3, v + rr(-5, 5), h * .7, v, h); x.stroke(); }
  });
  /* 麦：茎・葉・穂を1枚に描き、板を交差させて畑に並べる */
  const wheatCanvas = () => canvas(512, 512, (x, w, h) => {
    seed = 53;
    for(let i = 0; i < 46; i++){
      const f = i / 46, x0 = rr(60, w - 60), top = rr(40, 170), bend = rr(-55, 55), x1 = x0 + bend, l = .55 + f * .5;
      const c = (r, g, b) => `rgb(${r * l | 0},${g * l | 0},${b * l | 0})`;
      x.strokeStyle = c(206, 172, 92); x.lineWidth = 3.4; x.beginPath(); x.moveTo(x0, h); x.quadraticCurveTo(x0 + bend * .15, h * .5, x1, top + 74); x.stroke();
      if(rnd() < .6){ const s = rnd() < .5 ? -1 : 1, y = rr(h * .5, h * .8); x.strokeStyle = c(184, 164, 88); x.lineWidth = 4; x.beginPath(); x.moveTo(x0 + bend * .1, y); x.quadraticCurveTo(x0 + s * 26, y - 62, x0 + s * 58, y - 26); x.stroke(); }
      x.save(); x.translate(x1, top + 78); x.rotate(bend * .006);
      for(let k = 0; k < 9; k++) for(const s of [-1, 1]){
        const y = -k * 9.5, ww = 6.4 - Math.abs(k - 3.5) * .5;
        x.strokeStyle = c(232, 204, 128); x.lineWidth = 1.5; x.beginPath(); x.moveTo(s * 4, y); x.lineTo(s * 17, y - 40); x.stroke();
        x.fillStyle = k % 2 ? c(226, 182, 88) : c(204, 156, 66); x.beginPath(); x.ellipse(s * 5, y, ww, 8.5, s * .5, 0, 7); x.fill();
      }
      x.restore();
    }
  });
  function wheat(){
    seed = 61;
    const parts = [];
    for(let i = 0; i < 4; i++){
      const g = new THREE.PlaneGeometry(.21, .2); g.translate(0, .098, 0);
      parts.push(part(g, 0xffffff, [rr(-.02, .02), 0, rr(-.02, .02)], [rr(-.1, .1), i * .785 + rr(-.15, .15), 0], null, true));
    }
    const g = mergeParts(parts, .5), n = g.attributes.normal;
    for(let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .25, .95, n.getZ(i) * .25);   // 畑の面としての向きで光を当てる
    return g;
  }
  // 数字札：雨ざらしの木の輪切り。年輪・乾いた割れ・樹皮の縁
  function tokenFace(x){
    const g = x.createRadialGradient(118, 120, 10, 128, 128, 128);
    g.addColorStop(0, '#d8bd8c'); g.addColorStop(.7, '#cdae78'); g.addColorStop(.9, '#b08c58'); g.addColorStop(1, '#6b4b2c');
    x.fillStyle = g; x.beginPath(); x.arc(128, 128, 127, 0, 7); x.fill(); seed = 71;
    for(let r = 6; r < 120; r += rr(3, 8)){
      const k = rr(0, 6); x.strokeStyle = `rgba(112,72,32,${rr(.12, .34)})`; x.lineWidth = rr(.8, 2.4); x.beginPath();
      for(let a = 0; a <= 6.3; a += .16) x.lineTo(118 + Math.cos(a) * (r + Math.sin(a * 3 + k * .2) * 2.4) + r * .06, 121 + Math.sin(a) * (r + Math.cos(a * 2) * 2.4) + r * .04);
      x.stroke();
    }
    for(let i = 0; i < 260; i++){ const a = rr(0, 6.283), r = Math.sqrt(rnd()) * 120; x.fillStyle = rnd() < .5 ? 'rgba(84,54,26,.16)' : 'rgba(255,236,196,.14)'; x.fillRect(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, rr(1, 4), rr(1, 3)); }
    for(let i = 0; i < 7; i++){ const a = rr(0, 6.283); x.strokeStyle = 'rgba(58,34,16,.5)'; x.lineWidth = rr(.8, 1.8); x.beginPath(); x.moveTo(128 + Math.cos(a) * 122, 128 + Math.sin(a) * 122); x.lineTo(128 + Math.cos(a + .04) * rr(92, 106), 128 + Math.sin(a + .04) * rr(92, 106)); x.stroke(); }
    x.strokeStyle = '#4a3220'; x.lineWidth = 8; x.beginPath(); for(let a = 0; a <= 6.3; a += .1) x.lineTo(128 + Math.cos(a) * rr(121, 125), 128 + Math.sin(a) * rr(121, 125)); x.stroke();
  }
  // 札の縁：土地ごとの色の小石を埋め、緑の土地は草をかぶせて、地面と札の境目をなじませる
  const RIM = {forest: 0x7d7768, hills: 0xb56a45, pasture: 0x9a948a, fields: 0xa88f66, mountains: 0x9d978e, desert: 0xc9b48a};
  function tokenRim(h, bins){
    seed = 101 + h.id * 37;
    const green = h.type === 'forest' || h.type === 'pasture', n = green ? 9 : 14, put = (k, o) => (bins[k] || (bins[k] = [])).push(o);
    for(let i = 0; i < n; i++){
      const a = (i + rr(-.35, .35)) / n * 6.283, r = rr(.322, .345), s = rr(.06, .105);
      put('scree', {x: h.x + Math.cos(a) * r, y: TOP_Y - s * .1, z: h.z + Math.sin(a) * r, sx: s * 1.3, sy: s * .8, sz: s, ry: rr(0, 6.283), c: warm(RIM[h.type] || 0x9a948a, rr(.75, 1.1))});
    }
    if(green) for(let i = 0; i < 8; i++){
      const a = (i + rr(-.4, .4)) / 8 * 6.283, r = rr(.335, .37), s = rr(.4, .62);
      put('tuft', {x: h.x + Math.cos(a) * r, y: TOP_Y, z: h.z + Math.sin(a) * r, sx: s, sy: s, sz: s, ry: rr(0, 6.283), c: grey(rr(.85, 1))});
    }
  }
  // 港の札：板を3枚はいだ看板に、焼き印の字
  function signCanvas(label, rate, font, any){
    return canvas(256, 256, (x, w, h) => {
      seed = 83;
      for(let p = 0; p < 4; p++){
        const y0 = p * h / 4, l = rr(.86, 1.05); x.fillStyle = `rgb(${196 * l | 0},${160 * l | 0},${108 * l | 0})`; x.fillRect(0, y0, w, h / 4);
        for(let i = 0; i < 26; i++){ const y = y0 + rr(2, h / 4 - 2); x.strokeStyle = `rgba(92,58,28,${rr(.08, .3)})`; x.lineWidth = rr(.6, 2); x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + rr(-4, 4), w * .7, y + rr(-4, 4), w, y); x.stroke(); }
        x.fillStyle = 'rgba(40,22,10,.75)'; x.fillRect(0, y0, w, 2.5);
        for(const nx of [14, w - 14]){ x.fillStyle = '#2b2520'; x.beginPath(); x.arc(nx, y0 + h / 8, 3.4, 0, 7); x.fill(); }
      }
      x.strokeStyle = '#5a3d22'; x.lineWidth = 12; x.strokeRect(5, 5, w - 10, h - 10);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      [[2, 2, 'rgba(255,236,200,.7)'], [0, 0, '#26150a']].forEach(([d, , c]) => { x.fillStyle = c; x.font = `bold ${label.length > 2 ? 68 : 84}px ${font}`; x.fillText(label, w / 2 + d, 88 + d); });
      [[2, 2, 'rgba(255,236,200,.7)'], [0, 0, any ? '#26401f' : '#7a2210']].forEach(([d, , c]) => { x.fillStyle = c; x.font = `bold 78px ${font}`; x.fillText(rate, w / 2 + d, 180 + d); });
    });
  }
  // 盗賊：頭巾つきの外套、杖、奪った袋、角灯
  function robber(G0){
    seed = 91;
    const g = new THREE.Group(), prof = [[.168, 0], [.16, .03], [.142, .09], [.126, .16], [.114, .22], [.108, .27], [.1, .3], [.076, .325], [.05, .335]].map(q => new THREE.Vector2(q[0], q[1]));
    const cloth = new THREE.LatheGeometry(prof, 72), p = cloth.attributes.position;
    for(let i = 0; i < p.count; i++){       // ひだ：裾ほど深い
      const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), k = Math.pow(1 - y / .34, .8), f = 1 + (Math.sin(a * 11 + Math.sin(a * 3) * 1.6) * .085 + Math.sin(a * 5 + 1) * .04) * k;
      p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); if(y < .01) p.setY(i, y + Math.sin(a * 7) * .006 + .006);
    }
    cloth.computeVertexNormals();
    // 頭巾：前を開けた球を、後ろへとがらせる
    const hood = new THREE.SphereGeometry(.094, 28, 20, Math.PI * .5 + .62, Math.PI * 2 - 1.24, 0, Math.PI * .8), q = hood.attributes.position;
    for(let i = 0; i < q.count; i++){ const z = q.getZ(i), y = q.getY(i), b = Math.max(0, -z / .094); q.setZ(i, z - b * b * .035); q.setY(i, y * 1.12 + b * b * .022 + (y > .05 ? (y - .05) * .35 : 0)); }
    hood.computeVertexNormals(); hood.translate(0, .395, 0);
    const cape = new THREE.ConeGeometry(.128, .1, 40, 3, true), cp = cape.attributes.position;
    for(let i = 0; i < cp.count; i++){ const a = Math.atan2(cp.getZ(i), cp.getX(i)), k = .5 - cp.getY(i) / .1, f = 1 + Math.sin(a * 9) * .05 * k; cp.setX(i, cp.getX(i) * f); cp.setZ(i, cp.getZ(i) * f); }
    cape.computeVertexNormals(); cape.translate(0, .302, 0);
    const mat = M.robCloak || (M.robCloak = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .95, side: THREE.DoubleSide}));
    const body = new THREE.Mesh(mergeParts([part(cloth, 0x3b3a44), part(cape, 0x45434f), part(hood, 0x403f4a)], .6), mat);
    const bits = [part(new THREE.SphereGeometry(.074, 16, 12), 0x0a090b, [0, .392, .006], null, [1, 1.05, .9]),
      part(new THREE.CylinderGeometry(.0075, .01, .56, 7), 0x7a5a38, [.165, .27, .07], [.05, 0, -.06]), part(new THREE.SphereGeometry(.017, 8, 6), 0x6a4c2e, [.182, .55, .084]),
      part(new THREE.SphereGeometry(.07, 14, 10), 0x9a7a4c, [-.125, .1, .075], null, [1, 1.1, .9]), part(new THREE.CylinderGeometry(.018, .026, .04, 9), 0x8a6a40, [-.125, .185, .075]), part(new THREE.TorusGeometry(.021, .005, 6, 12), 0x54402a, [-.125, .172, .075], [Math.PI / 2, 0, 0]),
      part(new THREE.CylinderGeometry(.113, .118, .014, 28), 0x5a3a22, [0, .205, 0]), part(new THREE.CylinderGeometry(.026, .026, .008, 8), 0x2a2622, [.2, .43, .1]), part(new THREE.CylinderGeometry(.026, .026, .008, 8), 0x2a2622, [.2, .375, .1])];
    const kit = new THREE.Mesh(mergeParts(bits), M.robKit || (M.robKit = new THREE.MeshStandardMaterial({vertexColors: true, roughness: .85})));
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.017, .017, .046, 8), M.robLamp || (M.robLamp = new THREE.MeshBasicMaterial({color: 0xffc860})));
    lamp.position.set(.2, .403, .1);
    // 足もとの赤い輪（どのタイルにいるかを遠くからでも読めるように）
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.195, .013, 8, 40).rotateX(Math.PI / 2), M.robberRim); ring.position.y = .012;
    g.add(body, kit, lamp, ring); g.children.forEach(o => { o.position.y += G0; o.castShadow = o !== lamp; o.receiveShadow = o !== lamp; });
    const w = new THREE.Group(); w.add(g); return w;
  }
  // レンガを焼く窯：丸屋根をレンガで1つずつ積む
  function kiln(){
    seed = 97;
    const parts = [], R = .15, rows = LITE ? 5 : 7;
    parts.push(part(new THREE.CylinderGeometry(.175, .185, .045, 20), 0x7c5a48, [0, .022, 0]), part(new THREE.SphereGeometry(R * .95, 16, 8, 0, 6.283, 0, Math.PI / 2), 0x4a2a20, [0, .045, 0], null, [1, .82, 1]));
    for(let r = 0; r < rows; r++){
      const e = (r + .5) / rows * 1.4, rad = Math.cos(e) * R, y = .045 + Math.sin(e) * R * .82, n = Math.max(5, Math.round(6.283 * rad / (LITE ? .06 : .045)));
      for(let i = 0; i < n; i++){
        const a = (i + (r % 2) * .5) / n * 6.283; if(r < 3 && Math.abs(a - Math.PI / 2) < .34) continue;     // 焚き口
        const b = part(box(6.283 * rad / n * .92, 1.4 / rows * R * .9, .022), warm([0xa8573a, 0x9a4a30, 0xb86646][Math.floor(rnd() * 3)], rr(.75, 1.1)), null, [-e, 0, 0]);
        b.translate(0, y, rad); b.rotateY(Math.PI / 2 - a); parts.push(b);
      }
    }
    parts.push(part(box(.1, .085, .03), 0x120a07, [0, .085, .132]), part(box(.13, .018, .04), 0x8d8478, [0, .135, .13]), part(box(.05, .012, .01), 0xff7a22, [0, .055, .149]),
      part(new THREE.CylinderGeometry(.026, .034, .17, 10), 0x8a4a34, [-.03, .235, -.03]), part(new THREE.CylinderGeometry(.033, .033, .018, 10), 0x6a3a2a, [-.03, .32, -.03]), part(new THREE.CylinderGeometry(.02, .02, .004, 10), 0x100a08, [-.03, .331, -.03]));
    return mergeParts(parts, .7);
  }
  function shoalCanvas(list, x0, z0, w, h){
    const S = 512 / Math.max(w, h);
    return canvas(Math.ceil(w * S), Math.ceil(h * S), x => {
      // 影だけを描いてぼかす（形そのものは画面の外に置く。filter:blur は iPhone で使えないため）
      const lay = (blur, grow, col, op) => {
        x.shadowColor = col; x.shadowBlur = blur * S; x.shadowOffsetX = 4000; x.globalAlpha = op; x.beginPath();
        list.forEach(q => { for(let i = 0; i < 6; i++){ const a = (i + .5) * Math.PI / 3, r = HEX_SIZE * grow; x[i ? 'lineTo' : 'moveTo']((q.x - x0 + Math.cos(a) * r) * S - 4000, (q.z - z0 + Math.sin(a) * r) * S); } x.closePath(); });
        x.fill('nonzero');
      };
      lay(1.5, 1.25, '#4fc4cc', .5); lay(.8, 1.18, '#8fdccb', .5); lay(.3, 1.08, '#d8d9ac', .55);
    });
  }
  // まだ見ぬ海：古い海図。羅針の線と、北は月・南は日の印（色の区別は前と同じ）
  function chartCanvas(area){
    return canvas(256, 256, x => {
      seed = 113; const g = x.createRadialGradient(128, 128, 20, 128, 128, 150); g.addColorStop(0, '#b79c6c'); g.addColorStop(.7, '#a08352'); g.addColorStop(1, '#5e4628'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      for(let i = 0; i < 70; i++){ const r = rr(4, 34), a = rr(0, 256), b = rr(0, 256), q = x.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, rnd() < .6 ? 'rgba(104,70,34,.13)' : 'rgba(255,240,205,.13)'); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(a - r, b - r, r * 2, r * 2); }
      x.strokeStyle = 'rgba(74,46,22,.3)'; x.lineWidth = 1.2; for(let i = 0; i < 16; i++){ const a = i / 16 * 6.283; x.beginPath(); x.moveTo(128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74); x.lineTo(128 + Math.cos(a) * 180, 128 + Math.sin(a) * 180); x.stroke(); }
      for(const r of [70, 74]){ x.beginPath(); x.arc(128, 128, r, 0, 7); x.stroke(); }
      for(let i = 0; i < 9; i++){ const a = i / 9 * 6.283 + .3, px = 128 + Math.cos(a) * 94, py = 128 + Math.sin(a) * 94; x.beginPath(); x.moveTo(px - 11, py); x.quadraticCurveTo(px - 5, py - 7, px, py); x.quadraticCurveTo(px + 5, py - 7, px + 11, py); x.stroke(); }
      const ink = (c, f) => { x.save(); x.translate(1.6, 1.6); x.fillStyle = x.strokeStyle = 'rgba(255,240,210,.5)'; f(); x.restore(); x.fillStyle = x.strokeStyle = c; f(); };
      if(area === 'fog') ink('#4a2f18', () => { x.font = 'bold 104px Georgia,serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('?', 128, 134); });
      else if(area === 'north') ink('#2f6b34', () => { x.beginPath(); x.arc(120, 128, 46, .55, 5.18); x.quadraticCurveTo(100, 104, 112, 140); x.quadraticCurveTo(128, 164, 120 + Math.cos(.55) * 46, 128 + Math.sin(.55) * 46); x.closePath(); x.fill(); });
      else ink('#b4481a', () => { x.beginPath(); x.arc(128, 128, 25, 0, 7); x.fill(); for(let i = 0; i < 16; i++){ const a = i * Math.PI / 8, l = i % 2 ? 46 : 60; x.beginPath(); x.moveTo(128 + Math.cos(a - .11) * 32, 128 + Math.sin(a - .11) * 32); x.lineTo(128 + Math.cos(a) * l, 128 + Math.sin(a) * l); x.lineTo(128 + Math.cos(a + .11) * 32, 128 + Math.sin(a + .11) * 32); x.fill(); } });
    });
  }
  // さいころ：骨の地に、すり鉢に彫った目
  function boneFace(x){
    seed = 127; x.fillStyle = '#e9dcc0'; x.fillRect(0, 0, 128, 128);
    for(let i = 0; i < 60; i++){ const y = rr(0, 128); x.strokeStyle = `rgba(150,116,70,${rr(.04, .16)})`; x.lineWidth = rr(.5, 1.6); x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(64, y + rr(-5, 5), 128, y); x.stroke(); }
    const g = x.createRadialGradient(64, 64, 40, 64, 64, 92); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(110,74,34,.42)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }
  function pip(x, a, b, red){
    x.fillStyle = 'rgba(255,250,235,.9)'; x.beginPath(); x.arc(a + 1.3, b + 1.3, 12, 0, 7); x.fill();
    const g = x.createRadialGradient(a + 3, b + 3, 1, a, b, 12); g.addColorStop(0, red ? '#c23a22' : '#4a3a2c'); g.addColorStop(1, red ? '#5e1208' : '#120c08'); x.fillStyle = g; x.beginPath(); x.arc(a, b, 11.5, 0, 7); x.fill();
  }
  // サボテン：縦のひだを付けた幹と腕
  function cactus(){
    const rib = (r, h) => { const g = new THREE.LatheGeometry([[0, 0], [.9, 0], [1, .12], [1, .8], [.86, .92], [.5, .985], [0, 1]].map(q => new THREE.Vector2(q[0] * r, q[1] * h)), 24), p = g.attributes.position;
      for(let i = 0; i < p.count; i++){ const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + Math.cos(a * 8) * .13; p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
    const c = 0x6b8a4c;
    return mergeParts([part(rib(.03, .27), c), part(rib(.02, .06), c, [.018, .1, 0], [0, 0, -1.45]), part(rib(.02, .11), 0x76965a, [.07, .1, 0]),
      part(rib(.017, .055), c, [-.018, .145, 0], [0, 0, 1.45]), part(rib(.017, .085), 0x76965a, [-.062, .145, 0]), part(new THREE.SphereGeometry(.011, 7, 5), 0xd8628a, [0, .272, 0])], .6);
  }
  return {shoalCanvas, chartCanvas, boneFace, pip, cactus, shell, detail, road, pier, wheat, wheatCanvas, woodCanvas, tokenFace, tokenRim, signCanvas, robber, kiln};
})();

/* 地面のなじみ：物の足元の影、タイルの境目の土、岩肌の崖。
   足元の影は、真上から見た1枚の絵に描きためて、地面の材質の中で掛ける（板は重ねない。後処理も使わない）。
   絵は白黒1色・1024・縮小版なしなので、画像のメモリは約1MB                                          */
const GND = (() => {
  const S = 1024, N = 256;
  let seed = 17;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const uni = {gShade: {value: null}, gNoise: {value: null}, gMap: {value: new THREE.Vector3(0, 0, 1)}};
  let cx = null, dot = null, items = [], done = new Map(), dirty = false, since = 0;
  // 物ごとの影の広がり（形の大きさに掛ける）と濃さ
  const FOOT = {broadleaf: [.5, .55], broadleaf2: [.45, .5], broadleaf3: [.55, .55], shrub: [1.05, .35], sheep2: [.21, .7], brickPile: [.24, .65], brickStack: [.15, .6],
    kiln: [.33, .7], boulder: [.85, .6], cragA: [.5, .55], cragB: [.5, .55], cragC: [.5, .55], outcropA: [.4, .55], outcropB: [.4, .55], outcropC: [.4, .55], cactus: [.14, .6],
    hay: [.13, .5], stump: [.08, .5], logs: [.2, .5], wheatClump: [.13, .16], wheatSheaf: [.12, .4], tuft: [.07, .3], fence: [.16, .3], mine: [.3, .5], rock: [.62, .5]};

  // 継ぎ目なしのむら。1マスの細かさの違う物を、赤・緑・青に分けて1枚に入れる
  function noiseTex(){
    const grid = n => { const g = Float32Array.from({length: n * n}, rnd); return (i, j) => {
      const a = i / N * n, b = j / N * n, p = Math.floor(a), q = Math.floor(b), s = t => t * t * (3 - 2 * t), u = s(a - p), v = s(b - q), at = (x, y) => g[(y % n) * n + x % n];
      return (at(p, q) * (1 - u) + at(p + 1, q) * u) * (1 - v) + (at(p, q + 1) * (1 - u) + at(p + 1, q + 1) * u) * v; }; };
    const a = grid(7), b = grid(17), c = grid(36), d = grid(100), e = grid(120), px = new Uint8Array(N * N * 4);
    for(let j = 0, o = 0; j < N; j++) for(let i = 0; i < N; i++){
      px[o++] = a(i, j) * (.6 + .8 * b(i, j)) / 1.4 * 255; px[o++] = (c(i, j) * .7 + d(i, j) * .3) * 255; px[o++] = e(i, j) * 255; px[o++] = 255;
    }
    const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  }
  function init(){
    const c = document.createElement('canvas'); c.width = c.height = S; cx = c.getContext('2d');
    dot = document.createElement('canvas'); dot.width = dot.height = 64;
    const x = dot.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#000'); g.addColorStop(.45, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.format = THREE.LuminanceFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    uni.gShade.value = t; uni.gNoise.value = noiseTex();
  }
  const blob = (x, z, r, a) => { const m = uni.gMap.value, k = m.z * S; cx.globalAlpha = a; cx.drawImage(dot, (x - r - m.x) * k, (z - r - m.y) * k, 2 * r * k, 2 * r * k); };
  const mark = () => { if(!dirty){ dirty = true; since = performance.now(); } };

  // 盤を作り直すとき：絵を白に戻し、陸（伏せたタイルを含む）が収まる範囲を決める
  function begin(hexes){
    if(!cx) init();
    const L = hexes.filter(h => h.land || h.hidden), xs = L.map(h => h.x), zs = L.map(h => h.z);
    const x0 = Math.min(...xs) - 1.2, z0 = Math.min(...zs) - 1.2;
    uni.gMap.value.set(x0, z0, 1 / Math.max(Math.max(...xs) + 1.2 - x0, Math.max(...zs) + 1.2 - z0));
    items = []; clear(); mark();
  }
  function clear(){ cx.globalAlpha = 1; cx.fillStyle = '#fff'; cx.fillRect(0, 0, S, S); done.clear(); }
  function drawItems(list){ list.forEach(q => blob(q[0], q[1], q[2], q[3])); }
  // 木・岩・羊など、まとめて描く物
  function add(name, list){
    const f = FOOT[name]; if(!f) return;
    const q = list.filter(o => o.y > .1).map(o => [o.x, o.z, f[0] * Math.max(o.sx, o.sz), f[1]]);
    // 太陽(-9,11,6)の反対側へ柔らかい陰を伸ばす。影設定に依存しない薄い接地陰。
    const height = {broadleaf:.31,broadleaf2:.26,broadleaf3:.35,cragA:.24,cragB:.24,cragC:.24,
      outcropA:.19,outcropB:.19,outcropC:.19,sheep2:.095,hay:.07,kiln:.15}[name];
    if(height) for(const o of list){
      if(o.y <= .1) continue;
      const d = o.sy*height, radius = f[0]*Math.max(o.sx,o.sz);
      q.push([o.x+d*9/11,o.z-d*6/11,radius*.82,.37]);
    }
    items.push(...q); drawItems(q); mark();
  }
  // 盤の今の姿から、影を付けるべき札・建物・街道を並べる
  function wanted(){
    const w = new Map();
    G.hexes.forEach(h => {
      if(h.hidden) return;
      if(h.token) w.set('t' + h.id, () => blob(h.x, h.z, .5, .72));
      if(h.type === 'spice' && h.featMesh) w.set('s' + h.id, () => { blob(h.x, h.z, .47, .62); [[-.5, -.26], [.5, -.28], [0, -.56]].forEach(p => blob(h.x + p[0], h.z + p[1], .32, .75)); });
    });
    G.vertices.forEach(v => { if(v.building && v.mesh) w.set('v' + v.id, () => { blob(v.x, v.z, .42, .85); blob(v.x, v.z, .3, .5); }); });
    G.edges.forEach(e => {
      if(e.road === null || e.road === undefined || !e.mesh) return;
      const a = G.vertices[e.v[0]], b = G.vertices[e.v[1]];
      w.set('e' + e.id, () => { for(let i = 1; i < 10; i++) blob(a.x + (b.x - a.x) * i / 10, a.z + (b.z - a.z) * i / 10, .17, .2); });
    });
    return w;
  }
  /* 描く直前に呼ぶ。増えた物だけ描き足し、無くなった物があるときだけ全部描き直す。
     落ちてくる演出の間は待つ（着地の前に影だけ出さない）。待つのは長くて0.9秒          */
  function flush(moving){
    if(!dirty || (moving && performance.now() - since < 900)) return;
    dirty = false;
    const w = wanted();
    if([...done.keys()].some(k => !w.has(k))){ clear(); drawItems(items); }
    w.forEach((f, k) => { if(!done.has(k)){ f(); done.set(k, 1); } });
    uni.gShade.value.needsUpdate = true;
  }

  // 地面の材質に、色むら・境目の土・足元の影を足す
  function ground(mat){
    mat.onBeforeCompile = patch;
    return mat;
  }
  function patch(sh){
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vGnd;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGnd = vec4(position.xz, (modelMatrix * vec4(position, 1.)).xz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vGnd; uniform sampler2D gShade, gNoise; uniform vec3 gMap;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 gn = texture2D(gNoise, vGnd.zw * .25).rgb;
        vec2 gp = abs(vGnd.xy);
        float gd = .866 - max(gp.x, gp.x * .5 + gp.y * .866) + (gn.g - .5) * .1;
        diffuseColor.rgb *= .82 + .5 * gn.r;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.47, .38, .27) * (.75 + .5 * gn.b), (1. - smoothstep(.015, .075, gd)) * .85);
        diffuseColor.rgb *= mix(.38, 1., texture2D(gShade, (vGnd.zw - gMap.xy) * gMap.z).r);`);
  }

  // 崖：六角の側面を地面のきわから細かく割り、凹凸のある岩肌にする。上の方は土の色で、岩との境は波打たせる
  function cliff(lite){
    const A = lite ? 36 : 60, B = lite ? 5 : 9, pos = [], uv = [], col = [], idx = [];
    const h1 = (a, b) => { const v = Math.sin(a * 12.9 + b * 78.2) * 43758.5; return v - Math.floor(v); };
    const sm = (a, b, n) => { const i = Math.floor(a), j = Math.floor(b), s = t => t * t * (3 - 2 * t), u = s(a - i), v = s(b - j), at = (p, q) => h1(p % n, q);
      return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
    for(let r = 0; r <= B; r++) for(let i = 0; i <= A; i++){
      const v = Math.pow(r / B, 1.4), t = (i % A) / A, k = Math.floor(t * 6 + 1e-6), f = t * 6 - k, a = Math.PI / 3 * k, b = a + Math.PI / 3;
      const R = 1 - .17 * v + (r ? (sm(t * 24, v * 5, 24) - .55) * .13 + (sm(t * 60, v * 9, 60) - .5) * .05 : 0);
      pos.push(R * (Math.sin(a) * (1 - f) + Math.sin(b) * f), -1.16 * v, R * (Math.cos(a) * (1 - f) + Math.cos(b) * f));
      uv.push(i / A, 1 - v);
      const g = (.62 + .5 * sm(t * 60, v * 9 + 3, 60)) * (1 - .55 * v), e = Math.min(1, Math.max(0, (.2 + (sm(t * 36, 7, 36) - .5) * .16 - v) / .08));
      col.push(g * (1 + e * .75), g * (.97 + e * .8), g * (.92 + e * .7));
    }
    for(let r = 0; r < B; r++) for(let i = 0; i < A; i++){ const a = r * (A + 1) + i, d = a + A + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal;               // 一周のつなぎ目は、両端の向きをそろえて線を消す
    for(let r = 0; r <= B; r++){ const p = r * (A + 1), q = p + A, v = new THREE.Vector3(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize(); n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z); }
    return g;
  }

  /* 影の計算範囲を、陸のある所に合わせて絞る（同じ重さで影が細かくなる）。日の向きは変えない */
  function fitSun(sun, hexes){
    const L = hexes.filter(h => h.land || h.hidden); if(!L.length) return;
    const mid = k => (Math.min(...L.map(h => h[k])) + Math.max(...L.map(h => h[k]))) / 2, x = mid('x'), z = mid('z');
    sun.target.position.set(x, 0, z); sun.position.set(x - 9, 11, z + 6);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
    const inv = new THREE.Matrix4().lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert(), v = new THREE.Vector3(), c = sun.shadow.camera;
    c.left = c.bottom = 1e9; c.right = c.top = -1e9;
    L.forEach(h => { for(const dx of [-1.7, 1.7]) for(const dz of [-1.7, 1.7]) for(const y of [-.4, 1]){ v.set(h.x + dx, y, h.z + dz).applyMatrix4(inv);
      c.left = Math.min(c.left, v.x); c.right = Math.max(c.right, v.x); c.bottom = Math.min(c.bottom, v.y); c.top = Math.max(c.top, v.y); } });
    c.updateProjectionMatrix();
  }
  return {begin, add, mark, flush, ground, cliff, fitSun};
})();

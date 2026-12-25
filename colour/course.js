// Colours, painted obstacles and the course generator. Reuses the prop shapes in ../world.js.
// Each stretch is: arch (its gate drops on the way back) -> jewels -> rows of painted obstacles.
const PAINT = [0xff3b55, 0x2f8dff, 0xffd028, 0x2ed67a], CSS = ['#ff3b55', '#2f8dff', '#ffd028', '#2ed67a'], NAMES = ['red', 'blue', 'yellow', 'green'];
const WORLDS = [
  { name: 'Hallway',  sky: 0xff9468, tone: [0xf0704e, 0xffb27a, 0xd9553f], props: ['boot', 'jar', 'spool'], low: 'cane' },
  { name: 'Kitchen',  sky: 0x4fd0c8, tone: [0x2fa8a6, 0x86e4d8, 0x23858c], props: ['mug', 'jar', 'mug'],    low: 'spoon' },
  { name: 'Library',  sky: 0xa98bff, tone: [0x7c5fe0, 0xcbb6ff, 0x6247bd], props: ['books', 'spool', 'books'], low: 'pencil' },
  { name: 'Bedroom',  sky: 0xff86b4, tone: [0xe05a90, 0xffb8d2, 0xb94079], props: ['spool', 'boot', 'jar'],  low: 'cane' },
  { name: 'Treasury', sky: 0xf6b63c, tone: [0xd98a1c, 0xffd98a, 0xb06a12], props: ['chest', 'mug', 'chest'], low: 'spoon' }
];
const STRETCH = 57;
const coloursIn = room => room < 1 ? 2 : room < 3 ? 3 : 4;

// Every colour also has its own shape, so colour is never the only clue.
function emblem(g, c, x, y, z, k = 1, m = mat(0xffffff)) {
  if (c === 0) return add(g, cyl(.42 * k, .42 * k, .14, 24), m, x, y, z, Math.PI / 2);
  if (c === 1) return add(g, box(.74 * k, .74 * k, .14), m, x, y, z);
  if (c === 2) return add(g, cyl(.52 * k, .52 * k, .14, 3), m, x, y - .06 * k, z, Math.PI / 2, Math.PI);
  add(g, box(.84 * k, .3 * k, .14), m, x, y, z); return add(g, box(.3 * k, .84 * k, .14), m, x, y, z);
}
function tint(g, hex, k) { // push baked colours toward one paint colour, keeping a little shading
  const t = new THREE.Color(hex), c = new THREE.Color();
  g.traverse(o => { const a = o.geometry?.attributes.color; if (!a) return; for (let i = 0; i < a.count; i++) { c.fromBufferAttribute(a, i); const l = (c.r + c.g + c.b) / 3; c.lerp(t, k); c.multiplyScalar(.82 + l * .35); a.setXYZ(i, c.r, c.g, c.b); } }); return g;
}
const JEWEL_H = { small: .46, big: .7 };
function jewel(c, big) {
  const g = new THREE.Group(), m = mat(PAINT[c], .32), h = big ? .5 : .4, r = big ? .62 : .46;
  if (c === 0) add(g, cyl(r, r, h, 24), m, 0, h / 2, 0);
  if (c === 1) add(g, box(r * 1.7, h, r * 1.7), m, 0, h / 2, 0);
  if (c === 2) add(g, cyl(r * 1.25, r * 1.25, h, 3), m, 0, h / 2, 0);
  if (c === 3) { add(g, box(r * 2, h, r * .75), m, 0, h / 2, 0); add(g, box(r * .75, h * .98, r * 2), m, 0, h / 2, 0); }
  if (big) { add(g, ring(r * 1.1, .07), goldMat, 0, h * .5, 0, Math.PI / 2); add(g, cyl(.2, .28, .16, 8), goldMat, 0, h + .06, 0); }
  return g;
}
const inkFloor = (() => { let m; return () => m ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#342a57'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#3e3367'; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64); x.fillStyle = '#51458233'; x.fillRect(0, 0, 128, 3); x.fillRect(0, 64, 128, 3);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshLambertMaterial({ map: t }); })(); })();
const railMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // the path's edges glow in your colour
const glass = PAINT.map(c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .45, transparent: true, opacity: .72, depthWrite: false }));

class Course {
  constructor(scene, seed, bag) {
    this.scene = scene; this.r = rng(seed); this.root = new THREE.Group(); scene.add(this.root); this.bag = bag;
    this.obstacles = []; this.coins = []; this.jewels = []; this.gates = []; this.decor = []; this.rooms = []; this.end = 8; this.lastC = -1; this.floor(-14, 8);
  }
  floor(a, b) { const len = b - a, g = new THREE.BoxGeometry(W * 2 + .5, 1, len), uv = g.attributes.uv; for (let i = 8; i < 12; i++) { uv.setX(i, uv.getX(i) * 2); uv.setY(i, uv.getY(i) * len / 4.4); }
    const f = new THREE.Mesh(g, inkFloor()); f.receiveShadow = true; f.userData.own = true; f.position.y = -.5; const G = new THREE.Group(); G.add(f);
    for (const x of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.28, .3, len), railMat); m.userData.own = true; m.position.set(x * (W + .38), .02, 0); G.add(m); } this.put(G, 0, (a + b) / 2); G.userData.len = len; this.decor.push(G); }
  put(g, x, s) { g.position.set(x, 0, -s); g.userData.s = s; this.root.add(g); return g; }
  solid(g, o) { this.put(g, o.x, o.s); o.g = g; this.obstacles.push(o); return o; }
  prop(s, x, c, w) { const g = new THREE.Group(), hw = PROPS[pick(this.r, w.props)](g, this.r); bake(g); tint(g, PAINT[c], .78); emblem(g, c, 0, 1.4, 1.35, 1.1); emblem(g, c, 0, 1.4, -1.6, 1.1); bake(g); this.solid(g, { s, x, c, hw, hd: 1, h: 3 }); }
  low(s, c, w) { const g = new THREE.Group(); LOWS[w.low](g, W * 2 + .6); bake(g); tint(g, PAINT[c], .85); for (const x of [-2.4, 0, 2.4]) { emblem(g, c, x, .75, .5, .7); emblem(g, c, x, .75, -.5, .7); } bake(g); this.solid(g, { s, x: 0, c, hw: W + .3, hd: .35, h: .75, low: true }); }
  wall(s, n) { const order = [...Array(n).keys()]; for (let i = n; i-- > 1;) { const j = Math.floor(this.r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const pw = (W * 2 + .4) / n; order.forEach((c, i) => { const g = new THREE.Group(), m = mat(PAINT[c]); add(g, box(pw - .12, 2.3, .5), m, 0, 1.15, 0); emblem(g, c, 0, 1.25, .3, 1.35); emblem(g, c, 0, 1.25, -.3, 1.35); bake(g); this.solid(g, { s, x: (i - (n - 1) / 2) * pw, c, hw: pw / 2, hd: .3, h: 3, wall: true }); }); return order.map((c, i) => [c, (i - (n - 1) / 2) * pw]); }
  coin(s, x, y = .5) { const g = treasure('coin'); g.rotation.x = Math.PI / 2; this.put(g, x, s); g.position.y = y; this.coins.push({ s, x, g }); }
  gem(s, x, c, big, mult) { const g = jewel(c, big); this.put(g, x, s); g.position.y = .55; g.scale.setScalar(1.55); g.rotation.x = .5; const j = { s, x, c, big, value: (big ? 15 : 5) * mult, g }; this.jewels.push(j); return j; }
  gate(s, c, w) { const G = new THREE.Group(), post = new THREE.Group(), m = mat(w.tone[2]); for (const x of [-1, 1]) { add(post, box(.8, 12, .9), m, x * (W + 1.1), 5.4, 0); add(post, ball(.75), mat(PAINT[c]), x * (W + 1.1), 11.6, 0); } bake(post); G.add(post);
    const p = new THREE.Group(), q = add(p, box(W * 2 + 1.2, 3, .3), glass[c], 0, 1.5, 0); q.castShadow = false; for (const x of [-2.7, 0, 2.7]) { emblem(p, c, x, 1.6, .2, 1.8); emblem(p, c, x, 1.6, -.2, 1.8); } p.children.forEach(o => o.castShadow = false); p.position.y = 8.2; G.add(p); this.put(G, 0, s);
    this.gates.push({ s, c, g: G, p, done: false, drop: 0 }); }
  extend() {
    const k = Math.round((this.end - 8) / STRETCH), i = k >> 1, w = WORLDS[i % 5], n = coloursIn(i), r = this.r, a = this.end, mult = i + 1; if (!(k & 1)) this.rooms.push({ a, i, ...w });
    this.floor(a, a + STRETCH);
    let c = Math.floor(r() * n); if (c === this.lastC) c = Math.floor(r() * n); this.lastC = c; this.gate(a, c, w);
    // the matching jewel and, beside it, a tempting one in the wrong colour
    const side = r() < .5 ? -1 : 1, decoy = (c + 1 + Math.floor(r() * (n - 1))) % n, greedy = r() < .65;
    if (k === 0) this.gem(a + 7, 0, c, false, 1);
    else { this.gem(a + 12, side * 2.2, c, !greedy, mult); this.gem(a + 12 + (r() < .4 && i ? 5 : 0), -side * 2.2, decoy, greedy, mult); }
    // two rows of painted obstacles, with coins showing a line through
    const rows = [a + (k ? 28 : 22), a + (k ? 43 : 38)];
    rows.forEach((s, q) => { const p = r(), first = k === 0;
      if (first ? q === 0 : p < .42) { const o = this.wall(s, first ? 2 : n); const t = o.find(z => z[0] === c) || o[0]; for (let j = 1; j < 5; j++) this.coin(s + j * 1.4 + .8, t[1]); }
      else if (p < .74 || first) { const gap = 1.7, mid = (r() - .5) * 2.4; this.prop(s, mid - gap - 1.3, Math.floor(r() * n), w); this.prop(s, mid + gap + 1.3, Math.floor(r() * n), w); for (let j = -2; j < 3; j++) this.coin(s + j * 1.4, mid); }
      else if (p < .9) { this.low(s, Math.floor(r() * n), w); for (let j = -2; j < 3; j++) this.coin(s + j * 1.4, 0, .6 + 1.3 * (1 - j * j / 5)); }
      else { const col = Math.floor(r() * n), g = new THREE.Group(), b = new THREE.Group(); add(b, ball(1.15, 22), mat(PAINT[col]), 0, 0, 0); for (const z of [1.1, -1.1]) emblem(b, col, 0, 0, z, 1.3); bake(b); b.position.y = 1.15; g.add(b); this.solid(g, { s, x: 0, c: col, hw: 1, hd: .9, h: 2.2, roll: 1.2 + Math.min(1, i / 4), ph: r() * 6, b }); } });
    for (let j = 0; j < 5; j++) for (const x of [-1, 1]) { // giant household things on both sides, in the room's own tones
      const g = new THREE.Group(); PROPS[pick(r, w.props)](g, r); const u = 3 + r() * 3.4; bake(g); tint(g, pick(r, w.tone), .86); g.scale.setScalar(u); this.put(g, x * (8 + u * 1.7 + r() * 5), a + (j + r()) * STRETCH / 5); g.position.y = -5 - r() * 5; g.rotation.y = r() * 6; g.traverse(o => o.castShadow = false); this.decor.push(g); }
    if (this.bag && !this.bag.used && this.bag.s < a + STRETCH) { const s = a + 20, g = treasure('bag'); this.put(g, 0, s); g.position.y = .4; g.scale.setScalar(2); this.coins.push({ s, x: 0, g, bag: this.bag.value }); this.bag.used = true; }
    this.end = a + STRETCH;
  }
  roomOf(s) { let q = this.rooms[0]; for (const o of this.rooms) if (o.a <= s) q = o; return q; }
  cull(s, dir) { const vis = (q, l = 0) => { const d = (q - s) * dir; return d > -20 - l && d < 125 + l; };
    for (const d of this.decor) d.visible = vis(d.userData.s, (d.userData.len || 0) / 2); for (const o of this.obstacles) o.g.visible = !o.gone && vis(o.s);
    for (const l of this.coins) l.g.visible = !l.taken && vis(l.s); for (const l of this.jewels) l.g.visible = !l.taken && vis(l.s); for (const q of this.gates) { q.g.visible = vis(q.s); q.p.visible = !q.done && (q.s - s) * dir > -.5; } }
  destroy() { this.scene.remove(this.root); this.root.traverse(o => o.userData.own && o.geometry.dispose()); }
}

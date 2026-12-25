// Colours, painted obstacles and the course generator. Models come from props.js.
// Each stretch is: arch (its gate drops on the way back) -> jewels -> rows of painted obstacles.
const WORLDS = [
  { name: 'Hallway',  props: ['boot', 'jar', 'spool'], low: 'cane' },
  { name: 'Kitchen',  props: ['mug', 'jar', 'mug'],    low: 'spoon' },
  { name: 'Library',  props: ['books', 'spool', 'books'], low: 'pencil' },
  { name: 'Bedroom',  props: ['spool', 'boot', 'jar'],  low: 'cane' },
  { name: 'Treasury', props: ['chest', 'mug', 'chest'], low: 'spoon' }
];
const STRETCH = 57;
const coloursIn = room => room < 1 ? 2 : room < 3 ? 3 : 4;

class Course {
  constructor(scene, seed, bag) {
    this.scene = scene; this.r = rng(seed); this.root = new THREE.Group(); scene.add(this.root); this.bag = bag;
    this.obstacles = []; this.coins = []; this.jewels = []; this.gates = []; this.decor = []; this.rooms = []; this.end = 8; this.lastC = -1; this.floor(-14, 8);
  }
  floor(a, b) { const len = b - a, G = new THREE.Group(), f = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + .5, len), floorMat), uv = f.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 1, (uv.getY(i) * len + a) / (W * 2 + .5)); f.userData.own = true; f.rotation.x = -Math.PI / 2; f.receiveShadow = true; G.add(f);
    const edge = (w, h, x, y, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), m); q.userData.own = true; q.position.set(x, y, 0); q.castShadow = q.receiveShadow = m !== railMat; G.add(q); }; const st = mat(...TILE); edge(W * 2 + .4, 1, 0, -.52, st); for (const x of [-1, 1]) { edge(.7, .34, x * (W + .56), -.02, st); edge(.1, .1, x * (W + .56), .2, railMat); edge(.95, .3, x * (W + .5), -.72, st); }
    const flip = new THREE.Group(); flip.scale.y = -1; flip.position.y = 2 * SEA; for (let z = 7; z < len; z += 14.25) { const p = pillars(); p.position.z = len / 2 - z; p.castShadow = false; G.add(p); const q = pillars(); q.position.z = p.position.z; flip.add(q); } { const u = new THREE.Mesh(new THREE.BoxGeometry(W * 2 + 1.8, 1, len), st); u.userData.own = true; u.position.y = -.5; flip.add(u); } G.add(flip); G.userData.flip = flip;
    this.put(G, 0, (a + b) / 2); G.userData.len = len; this.decor.push(G); }
  put(g, x, s) { g.position.set(x, 0, -s); g.userData.s = s; this.root.add(g); return g; }
  solid(g, o) { this.put(g, o.x, o.s); o.g = g; this.obstacles.push(o); return o; }
  prop(s, x, c, w) { this.solid(obstacle.prop(pick(this.r, w.props), c, this.r() < .5 ? 0 : 1), { s, x, c, hw: 1.25, hd: 1, h: 3 }); }
  low(s, c, w) { this.solid(obstacle.low(w.low, c), { s, x: 0, c, hw: W + .3, hd: .35, h: .75, low: true }); }
  wall(s, n) { const order = [...Array(n).keys()]; for (let i = n; i-- > 1;) { const j = Math.floor(this.r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } const pw = (W * 2 + .4) / n; order.forEach((c, i) => this.solid(obstacle.panel(c, pw), { s, x: (i - (n - 1) / 2) * pw, c, hw: pw / 2, hd: .3, h: 3, wall: true })); return order.map((c, i) => [c, (i - (n - 1) / 2) * pw]); }
  coin(s, x, y = .5) { const g = TREASURE.coin(); g.rotation.x = Math.PI / 2; this.put(g, x, s); g.position.y = y; this.coins.push({ s, x, g }); }
  gem(s, x, c, big, mult) { const g = jewel(c, big); this.put(g, x, s); g.position.y = .55; g.scale.setScalar(1.6); g.rotation.x = .75; const j = { s, x, c, big, value: (big ? 15 : 5) * mult, g }; this.jewels.push(j); return j; }
  gate(s, c) { const G = new THREE.Group(), p = gatePanel(c); G.add(gatePosts(c)); p.position.y = 8.2; G.add(p); this.put(G, 0, s);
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
      else { const col = Math.floor(r() * n), g = new THREE.Group(), b = obstacle.marble(col); b.position.y = 1.15; g.add(b); this.solid(g, { s, x: 0, c: col, hw: 1, hd: .9, h: 2.2, roll: 1.2 + Math.min(1, i / 4), ph: r() * 6, b }); } });
    for (let j = 0; j < 3; j++) for (const x of [-1, 1]) { // dream scenery standing in the sea, with its reflection
      const kind = pick(r, KINDS[i % 5]), v = kind === 'giantProp' ? Math.floor(r() * 6) : Math.floor(r() * 2), u = .8 + r() * .55, turn = kind === 'door' || kind === 'eye' || kind === 'tv' ? (S?.dir < 0 ? Math.PI : 0) - x * .55 : r() * 6.283, X = x * (19 + r() * 20 + (kind === 'arches' ? 7 : 0)), Z = (j + r() * .8) * STRETCH / 3, g = new THREE.Group();
      const m = scenery(kind, v); m.position.y = SEA; m.rotation.y = turn; m.scale.setScalar(u); g.add(m); const f = new THREE.Group(), q = scenery(kind, v); f.scale.y = -1; f.position.y = SEA; q.rotation.y = turn; q.scale.setScalar(u); f.add(q); g.add(f); g.userData.flip = f; if (kind === 'eye') g.userData.eyes = [m, q]; this.put(g, X, a + Z); this.decor.push(g); }
    if (this.bag && !this.bag.used && this.bag.s < a + STRETCH) { const s = a + 20, g = TREASURE.bag(); this.put(g, 0, s); g.position.y = .4; g.scale.setScalar(2); this.coins.push({ s, x: 0, g, bag: this.bag.value }); this.bag.used = true; }
    this.end = a + STRETCH;
  }
  roomOf(s) { let q = this.rooms[0]; for (const o of this.rooms) if (o.a <= s) q = o; return q; }
  cull(s, dir) { const vis = (q, l = 0) => { const d = (q - s) * dir; return d > -26 - l && d < 158 + l; };
    for (const d of this.decor) d.visible = vis(d.userData.s, (d.userData.len || 0) / 2); for (const o of this.obstacles) o.g.visible = !o.gone && vis(o.s);
    for (const l of this.coins) l.g.visible = !l.taken && vis(l.s); for (const l of this.jewels) l.g.visible = !l.taken && vis(l.s); for (const q of this.gates) { q.g.visible = vis(q.s); q.p.visible = !q.done && (q.s - s) * dir > -.5; } }
  destroy() { this.scene.remove(this.root); this.root.traverse(o => o.userData.own && o.geometry.dispose()); }
}

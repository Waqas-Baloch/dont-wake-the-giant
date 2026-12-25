// World: rooms, props, treasure and the level generator.
// Distance into the house is `s` (metres). In 3D, z = -s. The path is 2*W wide.
const W = 4.2;
const SLOT = 13;        // metres between obstacle rows
const TRAP_SLOT = 24;   // a big treasure gets a longer slot, so its trap can be read on the way back
const ROOM_LEN = 105;

const ROOMS = [
  { name: 'Hallway',  fog: 0x14474a, side: 0x1d5a59, floor: 'rug',    tall: ['boot', 'jar', 'spool'],    low: 'cane' },
  { name: 'Kitchen',  fog: 0x1b5058, side: 0x2a6b6d, floor: 'tile',   tall: ['mug', 'jar', 'mug'],        low: 'spoon' },
  { name: 'Library',  fog: 0x274a3a, side: 0x35614a, floor: 'plank',  tall: ['books', 'candle', 'books'], low: 'pencil' },
  { name: 'Bedroom',  fog: 0x4a2b44, side: 0x68405c, floor: 'quilt',  tall: ['spool', 'candle', 'boot'],  low: 'cane' },
  { name: 'Treasury', fog: 0x4a3517, side: 0x6b4e22, floor: 'marble', tall: ['chest', 'candle', 'chest'], low: 'spoon' }
];
const roomAt = i => ROOMS[i % ROOMS.length];

const LOOT = {
  coin:  { value: 1,  weight: .25, wake: .12, h: .1 },
  gem:   { value: 5,  weight: .8,  wake: .5,  h: .3 },
  cup:   { value: 10, weight: 2.5, wake: 4,   h: .62, name: 'golden cup' },
  crown: { value: 25, weight: 4,   wake: 6,   h: .42, name: 'crown' },
  bag:   { value: 0,  weight: 3,   wake: 2,   h: .6 }
};

const mats = {};
const mat = (c, glow = 0) => mats[c + '|' + glow] ||= new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: glow, flatShading: false });
const geos = {};
const geo = (k, f) => geos[k] ||= f();
const box = (w, h, d) => geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const cyl = (a, b, h, n = 20) => geo(`c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const ball = (r, n = 18) => geo(`s${r},${n}`, () => new THREE.SphereGeometry(r, n, Math.ceil(n * .7)));
const ring = (r, t, arc = Math.PI * 2) => geo(`t${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 10, 22, arc));

function add(g, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  m.castShadow = m.receiveShadow = true;
  g.add(m); return m;
}
// Bake a prop's parts into one mesh with vertex colours, so it costs one draw call instead of many.
const baked = new THREE.MeshLambertMaterial({ vertexColors: true });
function bake(g) {
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), parts = [];
  g.traverse(o => { if (o.isMesh && !o.material.emissiveIntensity && !o.material.transparent) parts.push(o); });
  if (parts.length < 2) return g;
  const P = [], N = [], C = [], I = [], v = new THREE.Vector3(), m = new THREE.Matrix4(), nm = new THREE.Matrix3(); let shadow = false;
  for (const o of parts) { const a = o.geometry.attributes, base = P.length / 3, c = o.material.color; m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m); shadow ||= o.castShadow;
    for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); C.push(c.r, c.g, c.b); }
    const x = o.geometry.index; for (let i = 0; i < x.count; i++) I.push(base + x.getX(i)); }
  parts.forEach(o => o.removeFromParent());
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I);
  const mesh = new THREE.Mesh(G, baked); mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.userData.own = true; g.add(mesh); return g;
}
const pick = (r, a) => a[Math.floor(r() * a.length)];
const COVERS = [0xc8323a, 0xe8d9b5, 0x2f8f83, 0xe07a2f, 0x3d6fa8, 0x7d3558];

const PROPS = {
  boot(g, r) { const m = mat(pick(r, [0x8a4a2a, 0x5b3424, 0xa8622f]));
    add(g, cyl(.85, .95, 2.8), m, 0, 1.7, .25); add(g, box(1.7, .9, 2.3), m, 0, .65, -.25); add(g, ball(.86), m, 0, .6, -1.1);
    add(g, box(1.9, .25, 3), mat(0x2b1a14), 0, .13, -.3); add(g, ring(.86, .14), mat(0xe8d9b5), 0, 3.05, .25, Math.PI / 2); return 1.15; },
  jar(g, r) { const c = pick(r, [0xd8323c, 0xe8a02f, 0x5e9e4a]);
    add(g, cyl(1.1, 1.1, 2.4), mat(c), 0, 1.2, 0); add(g, cyl(.8, 1.1, .4), mat(0xbfe0d8), 0, 2.6, 0);
    add(g, cyl(.92, .92, .5), mat(0xe8d9b5), 0, 3, 0); add(g, cyl(1.13, 1.13, .9), mat(0xfff0d0), 0, 1.2, 0); return 1.2; },
  mug(g, r) { const m = mat(pick(r, [0xe8e0cc, 0x3d8f98, 0xd8583c]));
    add(g, cyl(1.25, 1.1, 2.5, 24), m, 0, 1.25, 0); add(g, cyl(1.1, 1.1, .06), mat(0x3a2014), 0, 2.5, 0);
    const s = r() < .5 ? 1 : -1; add(g, ring(.65, .17), m, s * 1.35, 1.3, 0); return 1.35; },
  spool(g, r) { const c = pick(r, [0xd8323c, 0x2f8f83, 0xe8a02f, 0xb8558a]);
    add(g, cyl(1.25, 1.25, .35), mat(0xd8a868), 0, .18, 0); add(g, cyl(1.25, 1.25, .35), mat(0xd8a868), 0, 2.5, 0);
    for (let i = 0; i < 6; i++) add(g, ring(.85, .2), mat(c), 0, .5 + i * .34, 0, Math.PI / 2); add(g, cyl(.85, .85, 2), mat(c), 0, 1.3, 0); return 1.25; },
  books(g, r) { let y = 0; for (let i = 0; i < 5; i++) { const h = .5 + r() * .2, a = (r() - .5) * .35;
    const b = add(g, box(2.4, h, 1.8), mat(COVERS[Math.floor(r() * 6)]), 0, y + h / 2, 0, 0, a); add(b, box(2.42, h * .66, 1.64), mat(0xf3e8cd), .04, 0, .1); y += h; } return 1.3; },
  candle(g) { add(g, cyl(1.2, 1.35, .35), mat(0xb8862f), 0, .18, 0); add(g, cyl(.72, .78, 2.5), mat(0xf5e6c4), 0, 1.5, 0);
    add(g, ball(.24), mat(0xf5e6c4), .66, 2.2, .2); add(g, cyl(.04, .04, .3, 6), mat(0x222222), 0, 2.9, 0);
    const f = add(g, geo('flame', () => new THREE.ConeGeometry(.26, .85, 10)), mat(0xffb43a, 1), 0, 3.4, 0); f.castShadow = false; g.userData.flame = f; return 1.25; },
  chest(g) { add(g, box(2.6, 1.5, 1.9), mat(0x7a4524), 0, .75, 0); add(g, cyl(.95, .95, 2.6), mat(0x8d532c), 0, 1.5, 0, 0, 0, Math.PI / 2);
    for (const x of [-1, 1]) { add(g, box(.24, 1.54, 1.96), mat(0xd9a02f), x, .75, 0); add(g, cyl(.99, .99, .24), mat(0xd9a02f), x, 1.5, 0, 0, 0, Math.PI / 2); }
    add(g, box(.5, .6, .16), mat(0xffc53d, .2), 0, 1.35, .98); return 1.4; }
};
// Low things that lie right across the path. L is the length to cover.
const LOWS = {
  cane(g, L) { add(g, cyl(.34, .34, L), mat(0xf0e4cc), 0, .36, 0, 0, 0, Math.PI / 2); for (let x = -L / 2 + .5; x < L / 2; x += 1.1) add(g, cyl(.36, .36, .45), mat(0xd8323c), x, .36, 0, 0, 0, Math.PI / 2); },
  spoon(g, L) { add(g, cyl(.24, .24, L), mat(0xd49a55), 0, .5, 0, 0, 0, Math.PI / 2); const b = add(g, ball(.9), mat(0xd49a55), L / 2 - .5, .5, 0); b.scale.y = .5; add(g, box(.3, .5, .7), mat(0xa06b32), -L / 4, .25, 0); add(g, box(.3, .5, .7), mat(0xa06b32), L / 4, .25, 0); },
  pencil(g, L) { add(g, cyl(.4, .4, L - 1, 6), mat(0xf0b32c), -.5, .38, 0, 0, 0, Math.PI / 2); add(g, cyl(0, .4, 1, 6), mat(0xf3dcae), L / 2 - .5, .38, 0, 0, 0, -Math.PI / 2); add(g, cyl(.41, .41, .5), mat(0xd86a78), -L / 2 + .1, .38, 0, 0, 0, Math.PI / 2); }
};
const goldMat = new THREE.MeshLambertMaterial({ color: 0xffc02e, emissive: 0xc06a00, emissiveIntensity: .45 });
const TREASURE = {
  coin(g) { add(g, cyl(.36, .36, .1, 16), goldMat, 0, .05, 0); },
  gem(g, c = 0x35d6a5) { const m = add(g, geo('gem', () => new THREE.OctahedronGeometry(.34)), mat(c, .4), 0, .2, 0); m.scale.y = .8; },
  cup(g) { add(g, cyl(.34, .3, .08), goldMat, 0, .04, 0); add(g, cyl(.07, .1, .24), goldMat, 0, .18, 0); add(g, cyl(.42, .2, .4), goldMat, 0, .48, 0); for (const s of [-1, 1]) add(g, ring(.15, .04), goldMat, s * .42, .5, 0); add(g, ball(.08), mat(0xe0364a, .5), 0, .5, .34); },
  crown(g) { add(g, cyl(.46, .42, .28, 24), goldMat, 0, .14, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; add(g, cyl(0, .13, .32, 6), goldMat, Math.cos(a) * .4, .42, Math.sin(a) * .4); add(g, ball(.07, 8), mat(i % 2 ? 0xe0364a : 0x35d6a5, .5), Math.cos(a) * .46, .15, Math.sin(a) * .46); } },
  bag(g) { const b = add(g, ball(.42), mat(0xe8d9b5, .15), 0, .32, 0); b.scale.y = .8; add(g, cyl(.22, .1, .24), mat(0xe8d9b5, .15), 0, .7, 0); add(g, ring(.13, .04), mat(0xd8323c), 0, .6, 0, Math.PI / 2); }
};
function treasure(kind) { const g = new THREE.Group(); TREASURE[kind](g); return g; }

function floorTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const R = (col, a, b, w, h) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
  const D = (col, cx, cy, r) => { x.fillStyle = col; x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.fill(); };
  if (kind === 'rug') { R('#a8242f', 0, 0, 256, 256); R('#e8b04a', 12, 0, 6, 256); R('#e8b04a', 238, 0, 6, 256); R('#6f1420', 22, 0, 8, 256); R('#6f1420', 226, 0, 8, 256);
    D('#8a1a26', 128, 128, 84); D('#e8b04a', 128, 128, 44); D('#a8242f', 128, 128, 34); D('#c9404a', 128, 0, 30); D('#c9404a', 128, 256, 30); }
  if (kind === 'tile') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { R((i + j) % 2 ? '#e9dfc6' : '#4f9a9c', i * 64, j * 64, 64, 64); R('#0003', i * 64, j * 64, 64, 2); R('#0003', i * 64, j * 64, 2, 64); }
  if (kind === 'plank') for (let i = 0; i < 4; i++) { R(['#a86a3a', '#96592e', '#b47643', '#9c6033'][i], i * 64, 0, 64, 256); R('#4a2814', i * 64, 0, 3, 256); R('#4a2814', i * 64, (i * 90) % 256, 64, 3); for (let k = 0; k < 3; k++) R('#7a451f66', i * 64 + 14 + k * 16, 0, 2, 256); }
  if (kind === 'quilt') { const q = ['#a34a72', '#e9c7a0', '#c9566a', '#6d3c68']; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { R(q[(i + j * 3) % 4], i * 64, j * 64, 64, 64); D(q[(i + j * 3 + 1) % 4], i * 64 + 32, j * 64 + 32, 20); } }
  if (kind === 'marble') { R('#33474a', 0, 0, 256, 256); R('#ddb04e', 10, 0, 8, 256); R('#ddb04e', 238, 0, 8, 256); D('#ddb04e', 128, 128, 70); D('#28393c', 128, 128, 58); D('#ddb04e', 128, 128, 18); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const floorMats = {};
const floorMat = k => floorMats[k] ||= new THREE.MeshLambertMaterial({ map: floorTexture(k) });

function rng(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

class Level {
  constructor(scene, seed, bag) {
    this.scene = scene; this.r = rng(seed); this.root = new THREE.Group(); scene.add(this.root);
    this.obstacles = []; this.loot = []; this.traps = []; this.rooms = []; this.decor = [];
    this.end = 0; this.bag = bag; this.lastLow = false; this.trapCount = 0;
    this.slab(-14, 0, 'rug');
  }
  slab(a, b, kind) {
    const len = b - a; if (len <= 0) return;
    const g = new THREE.BoxGeometry(W * 2 + .7, 1.1, len), uv = g.attributes.uv;
    for (let i = 8; i < 12; i++) uv.setY(i, uv.getY(i) * len / 9.1);
    const m = new THREE.Mesh(g, floorMat(kind)); m.position.set(0, -.55, -(a + b) / 2); m.receiveShadow = true; m.userData.s = (a + b) / 2; m.userData.len = len;
    this.root.add(m); this.decor.push(m); return m;
  }
  put(g, x, s) { g.position.set(x, 0, -s); g.userData.s = s; this.root.add(g); return g; }
  tall(s, x, room) {
    const g = new THREE.Group(), hw = PROPS[pick(this.r, room.tall)](g, this.r); bake(g); this.put(g, x, s);
    this.obstacles.push({ s, x, hw, hd: 1, h: 3, g });
  }
  low(s, room, x = 0, len = W * 2 + .6) {
    const g = new THREE.Group(); LOWS[room.low](g, len); bake(g); this.put(g, x, s);
    this.obstacles.push({ s, x, hw: len / 2, hd: .35, h: .75, g, low: true });
  }
  addLoot(kind, s, x, mult, y = .5) {
    const g = treasure(kind); this.put(g, x, s); g.position.y = y; g.scale.setScalar(kind === 'coin' ? 1.15 : 1.9);
    if (kind === 'coin') g.rotation.x = Math.PI / 2;
    const l = { kind, s, x, value: LOOT[kind].value * mult, g }; this.loot.push(l); return l;
  }
  extend() {
    const i = this.rooms.length, room = roomAt(i), r = this.r, a = this.end, mult = i + 1;
    let s = a + (i ? 9 : 22), n = 0; const gaps = [];
    if (!i) for (let k = 0; k < 5; k++) this.addLoot('coin', 9 + k * 1.8, 0, 1);
    let safe = 0;
    while (s < a + ROOM_LEN) {
      if (n % 3 === (i ? 1 : 2)) {                                  // big treasure with a trap wired to it
        const side = r() < .5 ? -1 : 1, x = side * (1.2 + r() * 1.6);
        const kind = i > 0 && r() < .25 + i * .08 ? 'crown' : 'cup', l = this.addLoot(kind, s + 1, x, mult, .75);
        const ped = new THREE.Group(); add(ped, cyl(.75, .9, .6), mat(0xe8d9b5), 0, .3, 0); add(ped, cyl(.95, 1.05, .14), mat(0xd9a02f), 0, .07, 0); bake(ped); this.put(ped, x, s + 1); this.decor.push(ped);
        const t = { s: s + 7, sprung: false, t: 0 };
        if (this.trapCount++ % 2 === 0) {                           // a tower that topples across the path
          t.kind = 'tower'; t.side = -side; const g = new THREE.Group();
          for (let y = 0, k = 0; y < 6.2; k++) { const h = .62; const b = add(g, box(2.1, h, 1.9), mat(COVERS[(k + i) % 6]), -t.side * .0 + t.side * 1.05, y + h / 2, 0, 0, (r() - .5) * .16); add(b, box(2.12, h * .64, 1.7), mat(0xf3e8cd), 0, 0, .12); y += h; }
          bake(g); this.put(g, t.side * (W + .5), t.s); t.g = g;
          const shelf = new THREE.Group(); add(shelf, box(2.8, 1.1, 2.8), mat(room.side), t.side * 1.3, -.56, 0); this.put(shelf, t.side * (W + .4), t.s); this.decor.push(shelf);
        } else { t.kind = 'gap'; t.hd = 2.1; gaps.push(t); }
        this.traps.push(t); l.trap = t;
        for (let k = 0; k < 4; k++) this.addLoot('coin', s - 6 + k * 1.5, safe + (x - safe) * (k + 1) / 5, mult);
        safe = x; s += TRAP_SLOT; n++; continue;
      }
      const p = r(), hard = Math.min(1, i / 4);
      if (p < .3 && !this.lastLow) { this.low(s, room); this.lastLow = true; const x = (r() - .5) * 5; for (let k = -2; k <= 2; k++) this.addLoot('coin', s + k * 1.4, x, mult, .6 + 1.3 * (1 - k * k / 5)); safe = x; }
      else {
        this.lastLow = false;
        if (p < .52 - hard * .15) { const x = (r() - .5) * 4; this.tall(s, x, room); safe = x > 0 ? x - 2.7 : x + 2.7; }
        else if (p < .86) { const c = (r() - .5) * 4.4, half = 1.75 - hard * .3; if (c - half - 1.35 > -W - .4) this.tall(s, c - half - 1.35, room); if (c + half + 1.35 < W + .4) this.tall(s, c + half + 1.35, room); safe = c; }
        else { const g = new THREE.Group(); const b = add(g, ball(1.05, 22), mat(0x3d8f98), 0, 1.05, 0); add(b, ring(.98, .13), mat(0xffe3a3), 0, 0, 0); this.put(g, 0, s); this.obstacles.push({ s, x: 0, hw: .95, hd: .85, h: 2, g, roll: 1.3 + hard, ph: r() * 6, b }); safe = 0; }
        const gem = r() < .3; safe = Math.max(-3.4, Math.min(3.4, safe));
        if (gem) this.addLoot('gem', s, safe, mult, .5); for (let k = -2; k <= 2; k++) if (k || !gem) this.addLoot('coin', s + k * 1.4, safe, mult);
      }
      s += SLOT - hard * 1; n++;
    }
    const b = s + 1; let from = a;
    for (const g of gaps) { this.slab(from, g.s - g.hd, room.floor); g.g = new THREE.Group(); this.put(g.g, 0, g.s);
      for (let k = 0; k < 5; k++) { const p = add(g.g, box((W * 2 + .4) / 5 - .1, .3, g.hd * 2 + .5), mat(k % 2 ? 0xb47643 : 0x96592e), (k - 2) * (W * 2 + .4) / 5, -.12, 0, 0, (r() - .5) * .04); p.userData.v = r(); }
      from = g.s + g.hd; }
    this.slab(from, b, room.floor);
    const arch = new THREE.Group(), am = mat(room.side); for (const x of [-1, 1]) add(arch, box(1.4, 16, 1.6), am, x * (W + 3.6), 4, 0); add(arch, box(W * 2 + 8.6, 2, 1.6), am, 0, 12.6, 0); bake(arch); if (i) { this.put(arch, 0, a); this.decor.push(arch); }
    for (let k = 0; k < 7; k++) for (const x of [-1, 1]) { // giant furniture rising from the dark on both sides
      const g = new THREE.Group(), h = 14 + r() * 22, m = mat(room.side), w = 1.6 + r() * 1.6;
      if (r() < .5) { add(g, cyl(w * .7, w, h), m, 0, 0, 0); add(g, ball(w * .95), m, 0, h / 2, 0); add(g, ring(w * .8, .3), m, 0, h / 4, 0, Math.PI / 2); }
      else { add(g, box(w * 2, h, w * 2), m, 0, 0, 0); add(g, box(w * 2.4, .6, w * 2.4), m, 0, h / 2, 0); add(g, box(w * 2.2, .5, w * 2.2), m, 0, h / 4, 0); }
      g.children.forEach(c => c.castShadow = false); bake(g); this.put(g, x * (11 + r() * 9), a + (k + r()) * (b - a) / 7); g.position.y = -4; this.decor.push(g);
    }
    if (this.bag && this.bag.s >= a && this.bag.s < b && !this.bag.used) {
      let bs = this.bag.s, tries = 0; while (tries++ < 20 && (this.obstacles.some(o => Math.abs(o.s - bs) < 3) || this.traps.some(t => Math.abs(t.s - bs) < 4))) bs += 1.5;
      if (bs < b) { const l = this.addLoot('bag', bs, 0, 1, .4); l.value = this.bag.value; const beam = add(l.g, cyl(.25, .25, 14, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: .35, depthWrite: false }), 0, 7, 0); beam.castShadow = false; this.bag.used = true; }
      else this.bag.s = b + 4;
    }
    this.rooms.push({ a, b, i, ...room }); this.end = b;
  }
  roomOf(s) { return this.rooms.find(q => s < q.b) || this.rooms[this.rooms.length - 1]; }
  cull(s, dir) {
    const vis = (q, len = 0) => { const d = (q - s) * dir; return d > -22 - len && d < 125 + len; };
    for (const d of this.decor) d.visible = vis(d.userData.s, (d.userData.len || 0) / 2);
    for (const o of this.obstacles) o.g.visible = vis(o.s);
    for (const l of this.loot) l.g.visible = !l.taken && vis(l.s);
    for (const t of this.traps) t.g.visible = vis(t.s) && !(t.kind === 'gap' && t.t > 1.5);
  }
  destroy() { this.scene.remove(this.root); this.root.traverse(o => o.userData.own && o.geometry.dispose()); this.decor.forEach(d => d.userData.len && d.geometry.dispose()); }
}

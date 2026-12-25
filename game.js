// Don't wake the giant: rules, controls and camera.
const buzz = ms => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// Tuning. Change these first when play-testing.
const T = {
  speedIn: 11, speedInMax: 14.5, speedOut: 18, weightDrag: .045, maxDrag: 3,
  handSpeed: 15.2, handWake: 2, handStart: 19, handMaxGap: 15,
  gravity: 32, jump: 10, dropShare: .35, bumpWake: 8, slamTell: 1
};

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(66, 1, .1, 400);
scene.background = new THREE.Color(0x14474a); scene.fog = new THREE.Fog(0x14474a, 35, 118);
scene.add(new THREE.HemisphereLight(0xd8fff0, 0x3a2430, 1.7));
const moon = new THREE.DirectionalLight(0xfff0cf, 2.3); moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 26, bottom: -26, near: 1, far: 70 }); moon.shadow.bias = -.002; scene.add(moon, moon.target);

// ---- the thief ----
const thief = new THREE.Group(), body = new THREE.Group(); thief.add(body); scene.add(thief);
const legs = [-1, 1].map(x => { const l = new THREE.Group(); l.position.set(x * .19, .5, 0); add(l, cyl(.11, .1, .5, 10), mat(0x24343a), 0, -.22, 0); add(l, box(.2, .14, .36), mat(0x5b3424), 0, -.44, -.07); body.add(l); return l; });
add(body, cyl(.24, .42, .8, 16), mat(0x2f8f83), 0, .86, 0);
add(body, cyl(.1, .5, .75, 16), mat(0xd8323c), 0, .98, .09, .16);
add(body, ball(.36), mat(0xd8323c), 0, 1.45, .03); add(body, ball(.29), mat(0xf0c19a), 0, 1.43, -.13);
const tip = add(body, geo('hood', () => new THREE.ConeGeometry(.24, .6, 12)), mat(0xd8323c), 0, 1.56, .36, 1.9);
for (const x of [-1, 1]) { add(body, ball(.05, 8), mat(0x1a1a1a), x * .11, 1.47, -.4); }
const arms = [-1, 1].map(x => { const a = new THREE.Group(); a.position.set(x * .34, 1.12, 0); add(a, cyl(.08, .08, .72, 8), mat(0x2f8f83), x * .06, .34, 0, 0, 0, -x * .12); add(a, ball(.1, 10), mat(0xf0c19a), x * .1, .72, 0); body.add(a); return a; });
const tray = add(body, cyl(.52, .46, .09, 20), mat(0xa06b32), 0, 1.88, 0);
const tower = new THREE.Group(); tower.position.y = 1.94; body.add(tower);

// ---- the giant, asleep at the end of the house ----
const giant = new THREE.Group(); scene.add(giant);
const gm = c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .25, fog: false });
const G = { skin: gm(0xd99a78), cap: gm(0x7a4a86), wool: gm(0xe8b04a), beard: gm(0xd7692f), sheet: gm(0x2a7a76) };
const chest = add(giant, ball(30, 32), G.sheet, 0, -34, 6); chest.scale.set(1.9, 1, 1);
const head = new THREE.Group(); head.position.y = 6; giant.add(head);
add(head, ball(18, 32), G.skin); add(head, ball(5), G.skin, 0, -1, 18); for (const x of [-1, 1]) { add(head, ball(5), G.skin, x * 18, -1, 0); add(head, ball(4), G.skin, x * 4, -3, 16.5); }
const beard = add(head, ball(15, 24), G.beard, 0, -13, 6); beard.scale.set(1.15, .95, .85); for (const x of [-1, 1]) add(head, ball(4.6), G.beard, x * 5, -7, 17).scale.set(1.5, .7, .7);
add(head, ring(16.4, 2.4), G.cap, 0, 9, 0, Math.PI / 2 - .15); { // a floppy striped nightcap: rings that shrink and bend over to one side
  let x = 0, y = 11, a = 0; for (let i = 0; i < 9; i++) { const w = 16 - i * 1.55; const c = add(head, cyl(w - 1.5, w, 4.4, 28), i % 2 ? G.cap : G.wool, x, y, 0, 0, 0, a); a -= .2; x += Math.sin(-a) * 3.6; y += Math.cos(a) * 3.6; } add(head, ball(3.6), G.wool, x + 1, y - 1, 0); }
const lids = [-1, 1].map(x => { add(head, ball(3.7), gm(0xfff7e0), x * 7, 3.4, 15); add(head, ball(1.7), gm(0x1b2a2a), x * 6.8, 3, 17); add(head, box(7.5, 1.6, 2), G.beard, x * 7, 8, 16.4, 0, 0, x * .14); const l = add(head, ball(4.3), G.skin, x * 7, 3.4, 15.2); add(l, ring(3.6, .35, Math.PI), gm(0x5b2f22), 0, -.4, 2.6, 0, 0, Math.PI); return l; });
giant.traverse(o => { o.castShadow = o.receiveShadow = false; });

// ---- the front door ----
const door = new THREE.Group(); scene.add(door); door.position.z = 3;
const glow = new THREE.MeshBasicMaterial({ color: 0xffe2a0, fog: false });
add(door, box(3.4, 5, .1), glow, 0, 2.5, .3).castShadow = false; add(door, cyl(1.7, 1.7, .1, 28), glow, 0, 5, .3, Math.PI / 2).castShadow = false;
for (const x of [-1, 1]) add(door, box(.7, 5.2, .9), mat(0x7a4524), x * 2, 2.6, 0); add(door, ring(2, .42, Math.PI), mat(0x7a4524), 0, 5, 0);
const wall = add(door, box(70, 60, 1), mat(0x1d5a59), 0, 10, 1.4); wall.castShadow = false;
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, '#ffe9b0'); g.addColorStop(.3, '#ffcf7088'); g.addColorStop(1, '#ffcf7000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), fog: false, transparent: true, depthWrite: false, depthTest: false, opacity: .6 })); scene.add(halo);

// ---- the giant's hands ----
function makeHand() { const g = new THREE.Group(), m = mat(0xd99a78); const p = add(g, ball(1.5, 22), m, 0, 1.1, .3); p.scale.set(1.15, .6, 1);
  g.userData.f = [-1.35, -.45, .45, 1.35].map((x, i) => { const f = new THREE.Group(); f.position.set(x, 1.15, -.9); const L = [1.5, 1.9, 1.85, 1.4][i]; add(f, geo('fg' + L, () => new THREE.CapsuleGeometry(.4, L, 6, 12)), m, 0, -.25, -L / 2, Math.PI / 2 - .28); add(f, ball(.24, 10), mat(0xf6cfae), 0, -.42, -L - .12); g.add(f); return f; });
  add(g, geo('th', () => new THREE.CapsuleGeometry(.42, 1.1, 6, 12)), m, 1.75, .8, .2, Math.PI / 2, 0, -.7); add(g, cyl(1.1, 1.5, 6), m, 0, 3.2, 2.6, .9); add(g, cyl(1.7, 1.9, 4), mat(0x2a7a76), 0, 5.4, 5.4, .9); return g; }
const chaser = makeHand(); chaser.children.slice(-2).forEach(c => chaser.remove(c)); // no arm: it would block the camera
 chaser.scale.setScalar(1.25); scene.add(chaser);
const slams = Array.from({ length: 3 }, () => { const g = makeHand(); const sh = new THREE.Mesh(new THREE.CircleGeometry(2.1, 30), new THREE.MeshBasicMaterial({ color: 0x2a0508, transparent: true, opacity: 0, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .04; scene.add(g, sh); g.visible = sh.visible = false; return { g, sh, on: false }; });

// ---- loose treasure that has been knocked off ----
const loose = [];
function scatter(kind, x, y, z) { const g = treasure(kind); g.position.set(x, y, z); scene.add(g); loose.push({ g, t: 0, v: new THREE.Vector3((Math.random() - .5) * 12, 5 + Math.random() * 6, (Math.random() - .5) * 8 - S.dir * 6), w: Math.random() * 10 }); }

const db = { get(k, d) { try { return JSON.parse(localStorage.getItem('giant.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('giant.' + k, JSON.stringify(v)); } catch {} } };
const save = db.get('save', { vault: 0, best: 0, runs: 0, bag: null });

let level, S, hintT = 0;
function reset(playing) {
  if (level) level.destroy();
  loose.splice(0).forEach(l => scene.remove(l.g)); tower.clear();
  level = new Level(scene, S?.nextSeed ?? (Math.random() * 1e9 | 0), save.bag ? { ...save.bag } : null); level.extend(); level.extend();
  S = { mode: playing ? 'in' : 'title', dir: 1, s: 2, x: 0, tx: 0, y: 0, vy: 0, speed: 0, slow: 1, depth: 0, stack: [], carry: 0, weight: 0, wake: 0, hand: 0, safeT: 0, slamT: 2, ang: 0, turnT: 9, t: 0, coins: 0, room: -1, shake: 0, lean: 0, buffer: 0, air: 0, said: {}, stepT: 0, bumped: 0 };
  slams.forEach(q => { q.on = q.g.visible = q.sh.visible = false; }); chaser.visible = false;
  $('danger').style.opacity = 0; hud(true);
}

const touch = matchMedia('(pointer:coarse)').matches;
$('keys').textContent = touch ? 'Drag to steer. Lift your thumb to jump. Swipe down to turn back.' : 'Arrow keys or drag to steer. Space to jump. Down arrow to turn back.';
function hint(text, t = 2.2) { $('hint').textContent = text; $('hint').classList.add('on'); hintT = t; }
function once(k, text, t) { if (S.said[k]) return; S.said[k] = 1; if (save.runs < 3 || k[0] === '!') hint(text, t); }

let shown = {};
function put(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }
function hud() {
  const m = Math.max(0, Math.round(S.s)); put('carry', S.carry); put('dist', S.dir > 0 ? m + ' m in' : m + ' m to the door');
  put('where', level.roomOf(S.s).name); put('mood', S.dir < 0 || S.wake >= 100 ? 'Awake!' : S.wake > 55 ? 'Stirring' : 'Asleep');
  $('wake').style.transform = `scaleX(${clamp(S.wake / 100, 0, 1)})`;
}

// ---- tower of treasure ----
function layout() {
  let h = 0; for (const i of S.stack) h += LOOT[i.kind].h; const k = Math.min(1, 3.3 / h || 1); let y = 0;
  S.stack.forEach((i, n) => { i.y = y; y += LOOT[i.kind].h * k; i.g.scale.setScalar(Math.max(.62, Math.min(1, k * 1.5))); i.j = Math.sin(n * 7.3) * .05; }); S.towerH = y;
}
function take(l) {
  l.taken = true; l.g.visible = false; const L = LOOT[l.kind], g = treasure(l.kind); tower.add(g);
  S.stack.push({ kind: l.kind, value: l.value, g }); S.carry += l.value; S.weight += L.weight; S.wake = Math.min(100, S.wake + L.wake); layout();
  if (l.kind === 'coin') Sound.coin(S.coins++); else Sound.big();
  if (l.kind === 'bag') hint(`You found your lost ${l.value}`, 1.8);
  if (l.trap && S.dir > 0 && !l.trap.sprung) { l.trap.sprung = true; setTimeout(() => Sound.topple(), 250); S.shake = .5; hint(S.said.trap ? (l.trap.kind === 'gap' ? 'The bridge is breaking' : 'There it goes…') : 'That will be in your way back', 1.7); S.said.trap = 1; }
}
function bump(gap) {
  if (S.safeT > 0) return; Sound.hit(); S.shake = .7; S.safeT = 1.2; S.speed *= .4; S.wake = Math.min(100, S.wake + T.bumpWake); S.bumped++; buzz(60);
  if (gap) { S.y = 0; S.vy = 12; }
  if (!S.stack.length) { if (S.dir < 0 || S.s > 45) finish(false, gap ? 'You fell, with nothing left to soften it.' : 'You hit something with no treasure left to take the blow.'); return; }
  const n = Math.max(2, Math.ceil(S.stack.length * T.dropShare)); let lost = 0;
  for (const i of S.stack.splice(-n)) { lost += i.value; S.weight -= LOOT[i.kind].weight; tower.remove(i.g); if (loose.length < 40) scatter(i.kind, S.x, 2 + (i.y || 0), -S.s); }
  S.carry -= lost; layout(); hint('Dropped ' + lost, 1.1);
}
function jump() { S.buffer = .14; }
function turn() {
  if (S.mode !== 'in' || S.s < 12) return;
  S.mode = 'out'; S.dir = -1; S.turnT = 0; S.speed = 2; S.hand = S.s + T.handStart; S.wake = Math.max(45, S.wake); S.tx = S.x; S.slamT = 2.6; S.safeT = 1; S.turnS = S.s;
  chaser.visible = true; $('turn').hidden = true; Sound.turn(); hint("He's awake. Run!", 1.6); buzz(40);
}
let endTimer = 0;
function finish(home, why) {
  if (S.mode === 'end') return; S.mode = 'end'; save.runs++; const c = S.carry; $('turn').hidden = true; $('hud').hidden = true; $('danger').style.opacity = 0; $('hint').classList.remove('on'); hintT = 0;
  $('end').classList.toggle('lost', !home); $('endSum').textContent = c;
  if (home) { const best = c > save.best; save.vault += c; save.best = Math.max(save.best, c); $('endTitle').textContent = best ? 'Your best haul yet' : c ? 'Home safe' : 'Home, but empty-handed';
    const next = level.loot.filter(l => !l.taken && l.s > S.depth && (l.kind === 'cup' || l.kind === 'crown')).sort((a, b) => a.s - b.s)[0];
    $('endWhy').textContent = next ? `You turned back ${Math.max(1, Math.round(next.s - S.depth))} m before a ${LOOT[next.kind].name} worth ${next.value}.` : ''; Sound.bank(); }
  else { save.bag = c ? { s: Math.max(24, S.s), value: c } : null; $('endTitle').textContent = 'Caught';
    $('endWhy').textContent = `${why} ${S.dir < 0 ? `The door was ${Math.round(S.s)} m away.` : ''} ${c ? `Your ${c} is still lying in there. Get it on your next run.` : ''}`; Sound.lost(); }
  if (home && level.bag) save.bag = null;
  if (home) save.bag = null;
  $('endStats').textContent = `In your vault: ${save.vault}. Best haul: ${save.best}. Runs: ${save.runs}.`; db.set('save', save);
  clearTimeout(endTimer); endTimer = setTimeout(() => { $('end').hidden = false; $('again').focus({ preventScroll: true }); }, home ? 500 : 800);
}
function play() { clearTimeout(endTimer); Sound.start(); reset(true); $('title').hidden = $('end').hidden = true; $('hud').hidden = false; $('turn').hidden = false; document.activeElement?.blur(); }

// ---- controls ----
const keys = {}; let ptr = null;
$('view').addEventListener('pointerdown', e => { if (ptr) return; ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), used: false, hist: [] }; try { $('view').setPointerCapture(e.pointerId); } catch {} });
$('view').addEventListener('pointermove', e => { if (!ptr || e.pointerId !== ptr.id) return;
  const now = performance.now(); ptr.hist.push([now, e.clientX, e.clientY]); while (ptr.hist.length > 1 && now - ptr.hist[0][0] > 180) ptr.hist.shift();
  const [, hx, hy] = ptr.hist[0], dy = e.clientY - hy, dx = Math.abs(e.clientX - hx);
  if (!ptr.used && Math.abs(dy) > 55 && Math.abs(dy) > dx * 1.4) { ptr.used = true; dy > 0 ? turn() : jump(); }
  S.tx = clamp(S.tx + (e.clientX - ptr.x) * S.dir * 13 / Math.min(innerWidth, 520), -W + .4, W - .4); ptr.x = e.clientX; });
const up = e => { if (!ptr || e.pointerId !== ptr.id) return; if (!ptr.used && e.type === 'pointerup') jump(); ptr = null; };
$('view').addEventListener('pointerup', up); $('view').addEventListener('pointercancel', up);
addEventListener('keydown', e => { const k = e.code; if (e.target.tagName === 'BUTTON' && (k === 'Space' || k === 'Enter')) return; if (/^(Arrow|Space)/.test(k)) e.preventDefault(); if (e.repeat) return; keys[k] = true;
  if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW') jump(); if (k === 'ArrowDown' || k === 'KeyS') turn(); });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
$('play').onclick = play; $('again').onclick = () => { if (performance.now() - S.endAt > 1200) play(); }; // ignores keys still being mashed $('turn').onclick = turn;
const muteLabel = m => { $('mute').textContent = m ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', m); }; muteLabel(Sound.muted);
$('mute').onclick = () => { muteLabel(Sound.toggle()); $('mute').blur(); };
document.addEventListener('visibilitychange', () => document.hidden ? Sound.suspend() : Sound.resume());

// ---- one step of the rules ----
function step(dt) {
  S.t += dt; S.safeT -= dt; S.buffer -= dt; S.turnT += dt; if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on');
  const run = S.mode === 'in' || S.mode === 'out';
  if (run) {
    const drag = Math.min(T.maxDrag, S.weight * T.weightDrag);
    const want = S.dir > 0 ? Math.min(T.speedInMax, T.speedIn + S.s / 110) : T.speedOut - drag; S.speed += (want - S.speed) * Math.min(1, dt * 3.2);
    S.s += S.speed * S.dir * dt; S.depth = Math.max(S.depth, S.s);
    const k = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); if (k) S.tx = clamp(S.tx + k * S.dir * 15 * dt, -W + .4, W - .4);
    const heavy = clamp(S.weight / 55, 0, 1), v = clamp((S.tx - S.x) * lerp(16, 7, heavy), -lerp(18, 10, heavy), lerp(18, 10, heavy)); S.x += v * dt; S.lean += (v - S.lean) * Math.min(1, dt * 7);
    S.air = S.y > 0 ? S.air + dt : 0; if (S.buffer > 0 && S.y <= 0) { S.vy = T.jump; S.y = .01; S.buffer = 0; Sound.jump(); }
    if (S.y > 0 || S.vy > 0) { S.vy -= T.gravity * dt; S.y += S.vy * dt; if (S.y <= 0) { S.y = 0; S.vy = 0; Sound.step(.3); } }
    if (S.y <= 0 && (S.stepT -= dt) < 0) { S.stepT = .17; Sound.step(.1 + heavy * .25); }
    while (level.end < S.s + 130) level.extend();
    const room = level.roomOf(S.s); if (S.dir > 0 && room.i !== S.room) { S.room = room.i; if (room.i) hint(`${room.name}. Treasure is worth ×${room.i + 1}`, 2.2); }
    if (S.dir > 0) { S.wake = Math.min(100, S.wake + dt * (.25 + room.i * .2));
      if (S.s > 5) once('steer', touch ? 'Drag to steer' : 'Arrow keys or drag to steer', 1.8);
      if (S.s > 26) once('jump', touch ? 'Lift your thumb to jump' : 'Space to jump', 1.8);
      if (S.s > 78) once('turn', touch ? 'Swipe down any time to run home' : 'Down arrow any time to run home', 2.6);
      if (S.wake >= 100) once('!awake', "He's awake. Get out!", 2.2); }
    for (const o of level.obstacles) { if (o.roll) { const nx = Math.sin(S.t * o.roll + o.ph) * (W - 1); o.b.rotation.z -= (nx - o.x) / 1.05; o.x = nx; o.g.position.x = nx; }
      if (Math.abs(o.s - S.s) < o.hd + .3 && Math.abs(o.x - S.x) < o.hw + .28 && S.y < o.h - .1) bump(); }
    for (const l of level.loot) if (!l.taken && Math.abs(l.s - S.s) < .9 && Math.abs(l.x - S.x) < (l.kind === 'coin' ? 1 : 1.3) && Math.abs(l.g.position.y - .5 - S.y) < 1.4) take(l);
    if (S.dir < 0) for (const t of level.traps) if (t.sprung) {
      if (t.kind === 'gap') { if (Math.abs(t.s - S.s) < t.hd - .25 && S.y <= 0) bump(true); }
      else if (Math.abs(t.s - S.s) < 1.2 && Math.abs(t.side * 1.65 - S.x) < 2.95) bump(); }
    if (S.dir < 0 && S.mode === 'out') { S.hand -= (T.handSpeed + T.handWake * S.wake / 100) * dt; S.hand = Math.min(S.hand, S.s + T.handMaxGap); const gap = S.hand - S.s;
      $('danger').style.opacity = clamp(1 - (gap - 2) / 12, 0, 1); if (gap < 1.5) finish(false, 'The giant grabbed you.'); else if (S.s <= 0) finish(true); }
    if ((S.mode === 'out' || S.mode === 'in' && S.wake >= 100) && (S.slamT -= dt) < 0) { S.slamT = lerp(3.8, 1.7, S.wake / 100); const q = slams.find(q => !q.on), at = S.s + S.dir * (S.speed * T.slamTell + 3);
      if (q && at > 14 && !level.obstacles.some(o => Math.abs(o.s - at) < 4.5) && !level.traps.some(t => t.sprung && Math.abs(t.s - at) < 6)) Object.assign(q, { on: true, t: 0, s: at, x: clamp(S.x + (Math.random() - .5) * 2, -2.7, 2.7), hit: false }); else S.slamT = .25; }
  }
  for (const q of slams) if (q.on) { q.t += dt; const a = q.t / T.slamTell, y = a < .82 ? 26 : a < 1 ? 26 * (1 - (a - .82) / .18) : q.t < T.slamTell + .7 ? 0 : (q.t - T.slamTell - .7) * 40;
    q.g.visible = a > .8; q.sh.visible = true; q.g.position.set(q.x, y, -q.s); q.g.rotation.y = S.dir > 0 ? 0 : Math.PI; q.sh.position.x = q.x; q.sh.position.z = -q.s; q.sh.scale.setScalar(clamp(a, .3, 1)); q.sh.material.opacity = clamp(a, 0, .8) * (y > 0 && a > 1 ? .3 : 1);
    if (a >= 1 && !q.hit) { q.hit = true; Sound.slam(); S.shake = .8; }
    if (run && a > .95 && y < 1.5 && Math.abs(q.s - S.s) < 1.7 && Math.abs(q.x - S.x) < 2.1 && S.y < 2) bump(); if (y > 30) q.on = q.g.visible = q.sh.visible = false; }
  for (const t of level.traps) if (t.sprung && t.t < 3) { t.t += dt; if (t.kind === 'tower') { const a = clamp((t.t - .15) / .75, 0, 1); t.g.rotation.z = t.side * Math.PI / 2 * (a < 1 ? a * a * a : 1); if (a === 1) t.g.position.y = 0; }
    else t.g.children.forEach(p => { const a = Math.max(0, t.t - .55 - p.userData.v * .3); p.position.y = -.12 - a * a * 22; p.rotation.z = a * (p.userData.v - .5) * 5; }); }
  for (let i = loose.length; i--;) { const l = loose[i]; l.t += dt; l.v.y -= 24 * dt; l.g.position.addScaledVector(l.v, dt); if (l.g.position.y < 0 && Math.abs(l.g.position.x) < W) { l.g.position.y = 0; l.v.y *= -.45; l.v.x *= .7; } l.g.rotation.x += l.w * dt; if (l.t > 1.8) { scene.remove(l.g); loose.splice(i, 1); } }
}

// ---- drawing ----
const fogC = new THREE.Color(), look = new THREE.Vector3(); let cx = 0, th = 0;
function draw(dt, t) {
  const run = S.mode === 'in' || S.mode === 'out', portrait = camera.aspect < .8;
  S.ang += ((S.dir > 0 ? 0 : Math.PI) - S.ang) * (1 - Math.exp(-dt * 7)); cx += (S.x * .72 - cx) * Math.min(1, dt * 9); th += ((S.towerH || 0) - th) * Math.min(1, dt * 3);
  const ph = t * 17, hop = run && S.y <= 0 ? Math.abs(Math.sin(ph)) * .09 : 0; thief.position.set(S.x, S.y + hop, -S.s); thief.rotation.y = S.ang; thief.visible = !(S.safeT > 0 && run && S.turnT > 1.1 && Math.sin(t * 40) > .3);
  body.rotation.z = -S.lean * S.dir * .022; body.rotation.x = run ? -.1 : 0; legs.forEach((l, i) => l.rotation.x = run ? Math.sin(ph + i * Math.PI) * (S.y > 0 ? .3 : 1) : 0); tip.rotation.z = Math.sin(t * 9) * .15;
  S.stack.forEach((i, n) => { const q = (i.y || 0) / 3.3; i.g.position.set(i.j + S.lean * S.dir * -.075 * q * q - Math.sin(t * 5 + n * .15) * .1 * q, i.y, Math.sin(t * 6.3 - n * .1) * .07 * q); i.g.rotation.y = n * 1.7; });
  const D = (portrait ? 11.5 : 9.5) + th * .9, H = (portrait ? 7.4 : 5.8) + th * .75, sn = Math.sin(S.ang), cs = Math.cos(S.ang), z = -S.s;
  if (S.mode === 'title') { camera.position.set(Math.sin(t * .2) * .5, 2.6, z + 6.5); look.set(0, portrait ? 2.2 : 1.2, z - 8); }
  else { camera.position.set(cx + sn * D, H, z + cs * D); look.set(cx * .8 - sn * 9, 1.1 + th * .3, z - cs * 9); }
  S.shake = Math.max(0, S.shake - dt * 1.8); const sh = S.shake * S.shake * .8; camera.position.x += Math.sin(t * 71) * sh; camera.position.y += Math.sin(t * 93) * sh; camera.lookAt(look);
  moon.position.set(S.x + 9, 24, z + 10 - S.dir * 8); moon.target.position.set(S.x, 0, z - S.dir * 10);
  const br = Math.sin(t * 1.5); giant.position.set(0, S.mode === 'title' ? 6 : 13, z - (S.mode === 'title' ? 92 : 165)); giant.scale.setScalar(S.mode === 'title' ? .82 : 1); giant.visible = S.ang < 2; chest.scale.y = 1 + br * .05; head.position.y = 6 + br * .9; const open = S.wake >= 100 || S.dir < 0 ? 1 : S.wake > 55 ? .25 : 0; lids.forEach(l => { l.position.y += (3.4 + open * 5 - l.position.y) * Math.min(1, dt * 5); });
  Sound.snore(S.mode === 'end' || open === 1 ? 0 : Math.max(0, br) * .5 * (1 - S.wake / 160));
  halo.visible = S.dir < 0; halo.position.set(0, 4, 3.4 - .8); halo.scale.setScalar(12 + S.s * .22); wall.visible = S.s < 100; door.visible = S.dir < 0;
  if (chaser.visible) { chaser.position.set(lerp(chaser.position.x, S.x, Math.min(1, dt * 3)), 0, -S.hand - 0); chaser.rotation.y = Math.PI; chaser.userData.f.forEach((f, i) => f.rotation.x = Math.max(0, Math.sin(t * 15 + i * 1.6)) * .55); if (S.mode === 'end' && S.dir < 0 && S.s > 0) chaser.position.z = z - 1; }
  fogC.set(level.roomOf(S.s).fog); if (S.dir < 0) fogC.lerp(new THREE.Color(0x5a1620), .35); scene.fog.color.lerp(fogC, Math.min(1, dt * 2)); scene.background.copy(scene.fog.color);
  for (const l of level.loot) if (l.g.visible) l.kind === 'coin' ? l.g.rotation.z = t * 3 + l.s : l.g.rotation.y = t * 1.6; for (const o of level.obstacles) if (o.g.visible && o.g.userData.flame) o.g.userData.flame.scale.y = 1 + Math.sin(t * 13 + o.s) * .15;
  level.cull(S.s, Math.abs(S.ang - (S.dir > 0 ? 0 : Math.PI)) < .5 ? S.dir : S.dir); hud(); renderer.render(scene, camera);
}

let ratio = Math.min(devicePixelRatio || 1, 2);
function size() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < .8 ? 70 : 62; camera.updateProjectionMatrix(); }
addEventListener('resize', size); size();
let last = 0, slowFrames = 0, frames = 0;
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - last) / 1000 || 0; last = ms; const dt = Math.min(raw, .05);
  if (++frames > 60 && raw < .3) { slowFrames = raw > .024 ? slowFrames + 1 : Math.max(0, slowFrames - .5); if (slowFrames > 45 && ratio > .8) { ratio *= .75; if (ratio < 1.1) moon.castShadow = false; slowFrames = 0; size(); } }
  const slow = S.mode === 'out' && S.turnT < .28 ? .45 : 1; if (!window.__manual) for (let left = dt * slow; left > 1e-6; left -= 1 / 90) step(Math.min(left, 1 / 90)); draw(dt, ms / 1000);
}
reset(false); requestAnimationFrame(frame);

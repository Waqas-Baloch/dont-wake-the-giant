// Don't wake the giant: colour run. You are the colour of the top piece of your tower.
const buzz = ms => { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(ms); };
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// Tuning. Change these first when play-testing.
const T = { speedIn: 13, speedInMax: 17.5, speedOut: 18, handSpeed: 16.1, handWake: 2.5, handStart: 19, handMaxGap: 15, gravity: 32, jump: 10, gatePays: 3, coinLoss: .25, bumpWake: 8, slamTell: 1, slamFrom: 60 };

// ---- paint: bursts, splats, and the pool of light under your feet ----
const BITS = 260, bits = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 10, 7), std({ roughness: .12, envMapIntensity: 1.6 }, { detail: 0 }), BITS), bit = Array.from({ length: BITS }, () => ({ t: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, k: 1 })); let bitN = 0;
bits.frustumCulled = false; bits.castShadow = true; scene.add(bits); const M4 = new THREE.Matrix4(), COL = PAINT.map(c => new THREE.Color(c)), GOLD = new THREE.Color(0xffc02e), WHITE = new THREE.Color(0xffffff);
for (let i = 0; i < BITS; i++) { bits.setMatrixAt(i, M4.makeScale(0, 0, 0)); bits.setColorAt(i, WHITE); }
function burst(x, y, s, col, n, power = 1, width = 1) { for (let i = 0; i < n; i++) { const j = bitN++ % BITS, b = bit[j]; Object.assign(b, { t: 0, x: x + (Math.random() - .5) * 2 * width, y: y + Math.random() * 1.6, z: -s, vx: (Math.random() - .5) * 13 * power, vy: (2 + Math.random() * 8) * power, vz: -S.dir * (S.speed * .75 + Math.random() * 12 * power), k: .5 + Math.random() * 1.5 }); bits.setColorAt(j, col); } bits.instanceColor.needsUpdate = true; }
const splats = Array.from({ length: 26 }, (_, i) => { const sh = new THREE.Shape(), n = 90; for (let a = 0; a <= n; a++) { const q = a / n * 6.2832, r = .92 + Math.sin(q * 5 + i) * .17 + Math.sin(q * 3 + i * 2) * .15 + Math.max(0, Math.sin(q * 11 + i * 3)) ** 3 * .28; a ? sh.lineTo(Math.cos(q) * r, Math.sin(q) * r) : sh.moveTo(Math.cos(q) * r, Math.sin(q) * r); } const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), std({ transparent: true, opacity: .92, roughness: .1, envMapIntensity: 1.5, polygonOffset: true, polygonOffsetFactor: -2 - i % 5 }, { detail: .3 })); m.rotation.x = -Math.PI / 2; m.visible = false; m.receiveShadow = true; scene.add(m); return m; }); let splatN = 0;
function splat(x, s, c, k) { const m = splats[splatN++ % splats.length]; m.visible = true; m.material.color.set(PAINT[c]); m.position.set(clamp(x, -W + 1, W - 1), .012 + (splatN % 9) * .003, -s); m.scale.setScalar(k); m.rotation.z = Math.random() * 6; }
const pool = new THREE.Mesh(new THREE.RingGeometry(.62, .95, 36), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, depthWrite: false })); pool.rotation.x = -Math.PI / 2; scene.add(pool);

const db = { get(k, d) { try { return JSON.parse(localStorage.getItem('giantc.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('giantc.' + k, JSON.stringify(v)); } catch {} } };
const save = db.get('save', { vault: 0, best: 0, runs: 0, bag: null });

let level, S, hintT = 0, endTimer = 0;
function reset(playing) {
  if (level) level.destroy(); tower.clear(); splats.forEach(m => m.visible = false); bit.forEach(b => b.t = 9);
  level = new Course(scene, Math.random() * 1e9 | 0, save.bag ? { ...save.bag } : null); for (let i = 0; i < 4; i++) level.extend();
  S = { mode: playing ? 'in' : 'title', dir: 1, s: 1, x: 0, tx: 0, y: 0, vy: 0, speed: playing ? 9 : 0, depth: 0, stack: [], coins: 0, c: -1, chain: 0, bestChain: 0, matched: 0, met: 0, wake: 0, hand: 0, safeT: 0, slamT: 2, ang: 0, turnT: 9, t: 0, coinN: 0, room: 0, shake: 0, lean: 0, buffer: 0, said: {}, stop: 0, kick: 0, pass: null, towerH: 0, trail: 0 };
  slams.forEach(q => { q.on = q.g.visible = q.sh.visible = false; }); chaser.visible = false; $('danger').style.opacity = 0; paint(); planKey = '';
}
const touch = matchMedia('(pointer:coarse)').matches;
$('keys').textContent = touch ? 'Drag to steer. Lift your thumb to jump. Swipe down to turn back.' : 'Arrow keys or drag to steer. Space to jump. Down arrow to turn back.';
function hint(text, t = 2) { $('hint').textContent = text; $('hint').classList.add('on'); hintT = t; }
function teach(k, text, t = 2.2) { if (S.said[k]) return; S.said[k] = 1; if (save.runs < 3) hint(text, t); }
const total = () => S.coins + S.stack.reduce((a, p) => a + p.value, 0);

// ---- heads-up display ----
let shown = {}, planKey = '', popT = 0;
function put(id, v) { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; return true; } }
const active = () => level.gates.filter(g => !g.done && g.s < S.s + (S.dir > 0 ? 16 : 0)).reverse(); // gates between you and the door, nearest first
function hud() {
  const m = Math.max(0, Math.round(S.s)); put('carry', total()); put('dist', S.dir > 0 ? m + ' m in' : m + ' m to the door'); put('where', level.roomOf(S.s).name); put('chain', S.chain > 1 ? 'Chain ' + S.chain : '');
  put('mood', S.dir < 0 || S.wake >= 100 ? 'Awake!' : S.wake > 55 ? 'Stirring' : 'Asleep'); $('wake').style.transform = `scaleX(${clamp(S.wake / 100, 0, 1)})`;
  const g = active().slice(0, innerWidth < 420 ? 5 : 7), top = S.stack.slice().reverse(); if (S.dir > 0 && g[0] && S.s < g[0].s + 18 && !level.jewels.some(j => j.taken && j.s > g[0].s)) top.unshift(null); const key = g.map((q, i) => q.c + '' + (top[i] === null ? 'n' : top[i]?.c ?? 'x')).join();
  if (key !== planKey) { planKey = key; $('plan').hidden = !g.length || S.mode === 'title' || S.mode === 'end'; $('pairs').replaceChildren(...g.map((q, i) => { const d = document.createElement('div'), p = top[i]; d.className = p === null ? 'next' : p && p.c === q.c ? 'ok' : 'no'; for (const c of [q.c, p?.c]) { const e = document.createElement('i'); e.className = 'ic ' + (c === undefined ? 'none' : 'c' + c); d.append(e); } return d; })); }
}
function flash(c, o = .5) { $('flash').style.setProperty('--f', c < 0 ? '#fff' : CSS[c]); S.flash = o; }
function pop() { $('carry').classList.add('pop'); clearTimeout(popT); popT = setTimeout(() => $('carry').classList.remove('pop'), 110); }

// ---- your tower decides your colour ----
function paint() { S.c = S.stack.length ? S.stack[S.stack.length - 1].c : -1; const c = S.c < 0 ? 0xf4ecff : PAINT[S.c]; cloak.color.set(c); cloak.emissive.set(c); railMat.color.set(c).multiplyScalar(2.3); pool.material.color.set(c).multiplyScalar(1.5); flameMat.color.set(c).multiplyScalar(5); lamp.color.set(c).lerp(WHITE, .25); }
function layout() { let h = 0; for (const p of S.stack) h += p.big ? .7 : .46; const k = Math.min(1, 3.6 / h || 1); let y = 0; S.stack.forEach((p, n) => { p.y = y; y += (p.big ? .7 : .46) * k; p.g.scale.setScalar(Math.max(.7, k)); p.j = Math.sin(n * 7.3) * .05; }); S.towerH = y; }
function take(j) { j.taken = true; const g = jewel(j.c, j.big); tower.add(g); S.stack.push({ c: j.c, big: j.big, value: j.value, g }); S.wake = Math.min(100, S.wake + (j.big ? 4 : 1.5)); layout(); paint(); Sound.jewel(j.c); burst(j.x, .6, j.s, COL[j.c], 14, .6); flash(j.c, .35); pop();
  if (S.stack.length === 1 && S.dir > 0) teach('smash', `You're ${NAMES[j.c]}. Smash through ${NAMES[j.c]}!`, 2.4); }
function reward(points, c, x, s, big) { S.chain++; S.bestChain = Math.max(S.bestChain, S.chain); S.coins += points; S.kick = big ? 1 : .6; S.stop = big ? .07 : .045; S.shake = Math.max(S.shake, big ? .55 : .35); burst(x, .5, s, COL[c], big ? 70 : 38, big ? 1.25 : 1, big ? 4 : 1); splat(x, s + S.dir * 2.5, c, big ? 2.6 : 1.7); flash(c, big ? .8 : .5); pop(); buzz(18); }
function smash(o) { o.gone = true; const m = level.roomOf(S.s).i + 1; reward(m * Math.min(10, S.chain + 1), o.c, clamp(o.x, S.x - 1, S.x + 1), o.s, false); Sound.smash(S.chain); }
function bump(msg) { if (S.safeT > 0) return; Sound.hit(); S.shake = .8; S.safeT = 1.1; S.speed *= .4; S.wake = Math.min(100, S.wake + T.bumpWake); S.chain = 0; S.hits = (S.hits || 0) + 1; buzz(60); const n = Math.ceil(S.coins * T.coinLoss); S.coins -= n; if (n) burst(S.x, 1.5, S.s, GOLD, Math.min(30, 6 + n), .9); if (msg || n) hint(msg || 'Dropped ' + n, 1); }
function gate(g) { // on the way out a gate takes the top piece, whatever it is
  g.done = true; S.met++; const p = S.stack.pop(); if (p) tower.remove(p.g); layout();
  if (p && p.c === g.c) { S.matched++; reward(p.value * T.gatePays, g.c, S.x, g.s, true); Sound.gate(S.chain); hint('+' + p.value * T.gatePays, .7); } else { burst(S.x, .5, g.s, p ? COL[p.c] : WHITE, 24); S.safeT = 0; bump(p ? `Wrong colour. Lost ${p.value}` : 'No key left'); }
  paint();
}
function jump() { S.buffer = .14; }
function turn() {
  if (S.mode !== 'in' || S.s < 18) return; for (const g of level.gates) if (g.s > S.s - 14) g.done = true; for (const o of level.obstacles) if (o.wall) o.gone = false; // walls stand again. An arch whose jewels you never reached stays open
  S.mode = 'out'; S.dir = -1; S.turnT = 0; S.speed = 2; S.hand = S.s + T.handStart; S.wake = Math.max(45, S.wake); S.tx = S.x; S.slamT = 3; S.safeT = 1; chaser.visible = true; $('turn').hidden = true; Sound.turn(); hint("He's awake. Run!", 1.5); buzz(40);
}
function finish(home) {
  if (S.mode === 'end') return; S.mode = 'end'; save.runs++; const c = total(); for (const id of ['turn', 'hud', 'plan']) $(id).hidden = true; $('danger').style.opacity = 0; $('hint').classList.remove('on'); hintT = 0; $('end').classList.toggle('lost', !home); $('endSum').textContent = c;
  const g = S.met ? `You matched ${S.matched} of ${S.met} gates.` : '';
  if (home) { $('endTitle').textContent = c > save.best ? 'Your best haul yet' : 'Home safe'; save.vault += c; save.best = Math.max(save.best, c); save.bag = null; const n = level.jewels.filter(j => !j.taken && j.big && j.s > S.depth).sort((a, b) => a.s - b.s)[0]; $('endWhy').textContent = `${g} ${n ? `A big ${NAMES[n.c]} jewel, worth up to ${n.value * T.gatePays}, was ${Math.max(1, Math.round(n.s - S.depth))} m further in.` : ''}`; Sound.bank(); }
  else { save.bag = c ? { s: Math.max(24, S.s), value: c } : null; $('endTitle').textContent = 'Caught'; $('endWhy').textContent = `${g} The door was ${Math.round(S.s)} m away. ${c ? `Your ${c} is still in there. Get it on your next run.` : ''}`; Sound.lost(); }
  $('endStats').textContent = `Longest chain: ${S.bestChain}. Best haul: ${save.best}. Vault: ${save.vault}.`; db.set('save', save); S.endAt = performance.now(); clearTimeout(endTimer); endTimer = setTimeout(() => { $('end').hidden = false; $('again').focus({ preventScroll: true }); }, home ? 350 : 700);
}
function play() { clearTimeout(endTimer); Sound.start(); reset(true); $('title').hidden = $('end').hidden = true; $('hud').hidden = $('turn').hidden = false; document.activeElement?.blur(); }

// ---- controls ----
const keys = {}; let ptr = null;
$('view').addEventListener('pointerdown', e => { if (ptr) return; ptr = { id: e.pointerId, x: e.clientX, used: false, hist: [[performance.now(), e.clientX, e.clientY]] }; try { $('view').setPointerCapture(e.pointerId); } catch {} });
$('view').addEventListener('pointermove', e => { if (!ptr || e.pointerId !== ptr.id) return; const now = performance.now(); ptr.hist.push([now, e.clientX, e.clientY]); while (ptr.hist.length > 1 && now - ptr.hist[0][0] > 180) ptr.hist.shift(); const [, hx, hy] = ptr.hist[0], dy = e.clientY - hy;
  if (!ptr.used && Math.abs(dy) > 55 && Math.abs(dy) > Math.abs(e.clientX - hx) * 1.4) { ptr.used = true; dy > 0 ? turn() : jump(); } S.tx = clamp(S.tx + (e.clientX - ptr.x) * S.dir * 14 / Math.min(innerWidth, 520), -W + .4, W - .4); ptr.x = e.clientX; });
const up = e => { if (!ptr || e.pointerId !== ptr.id) return; if (!ptr.used && e.type === 'pointerup') jump(); ptr = null; }; $('view').addEventListener('pointerup', up); $('view').addEventListener('pointercancel', up);
addEventListener('keydown', e => { const k = e.code; if (e.target.tagName === 'BUTTON' && (k === 'Space' || k === 'Enter')) return; if (/^(Arrow|Space)/.test(k)) e.preventDefault(); if (e.repeat) return; keys[k] = true; if (k === 'Space' || k === 'ArrowUp' || k === 'KeyW') jump(); if (k === 'ArrowDown' || k === 'KeyS') turn(); });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
$('play').onclick = play; $('again').onclick = () => { if (performance.now() - S.endAt > 900) play(); }; $('turn').onclick = turn;
const muteLabel = m => { $('mute').textContent = m ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', m); }; muteLabel(Sound.muted); $('mute').onclick = () => { muteLabel(Sound.toggle()); $('mute').blur(); };
document.addEventListener('visibilitychange', () => document.hidden ? Sound.suspend() : Sound.resume());

// ---- one step of the rules ----
function step(dt) {
  S.t += dt; S.safeT -= dt; S.buffer -= dt; S.turnT += dt; if (hintT > 0 && (hintT -= dt) <= 0) $('hint').classList.remove('on'); const run = S.mode === 'in' || S.mode === 'out';
  if (run) {
    const want = S.dir > 0 ? Math.min(T.speedInMax, T.speedIn + S.s / 90) : T.speedOut + Math.min(1.5, S.chain * .15); S.speed += (want - S.speed) * Math.min(1, dt * 3); const was = S.s; S.s += S.speed * S.dir * dt; S.depth = Math.max(S.depth, S.s);
    const k = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); if (k) S.tx = clamp(S.tx + k * S.dir * 17 * dt, -W + .4, W - .4); const v = clamp((S.tx - S.x) * 16, -20, 20); S.x += v * dt; S.lean += (v - S.lean) * Math.min(1, dt * 7);
    if (S.buffer > 0 && S.y <= 0) { S.vy = T.jump; S.y = .01; S.buffer = 0; Sound.jump(); } if (S.y > 0 || S.vy > 0) { S.vy -= T.gravity * dt; S.y += S.vy * dt; if (S.y <= 0) S.y = S.vy = 0; }
    while (level.end < S.s + 135) level.extend(); const room = level.roomOf(S.s); if (S.dir > 0 && room.i !== S.room) { S.room = room.i; const more = coloursIn(room.i) > coloursIn(room.i - 1); hint(`${room.name}. Worth ×${room.i + 1}${more ? `, and ${NAMES[coloursIn(room.i) - 1]} joins in` : ''}`, 2.2); }
    if (S.dir > 0) { S.wake = Math.min(100, S.wake + dt * (.5 + room.i * .3)); if (S.s > 56 && S.s < 70) teach('arch', 'Take the colour of the arch. It opens your way home', 3); if (S.s > 95) teach('turn', touch ? 'Swipe down any time to run home' : 'Down arrow any time to run home', 2.6); }
    else if (S.turnT > 1.6) teach('gate', 'Your top piece opens the next gate', 2.4);
    const hit = level.obstacles.filter(o => { if (o.gone) return false; if (o.roll) { const nx = Math.sin(S.t * o.roll + o.ph) * (W - 1); o.b.rotation.z -= (nx - o.x) / 1.15; o.x = nx; o.g.position.x = nx; } return Math.abs(o.s - S.s) < o.hd + .35 && Math.abs(o.x - S.x) < o.hw + (o.wall ? .04 : .25) && S.y < o.h - .1 && o.s !== S.pass; });
    if (hit.length) { const m = hit.find(o => o.c === S.c), w = hit.find(o => o.wall); if (m) { smash(m); S.pass = m.s; }
      else if (w && !level.obstacles.some(o => o.wall && o.s === w.s && o.c === S.c)) { w.gone = true; S.pass = w.s; burst(S.x, .5, w.s, COL[w.c], 20); Sound.hit(); } // no panel could match, so let them through
      else bump(); }
    if (S.pass !== null && Math.abs(S.pass - S.s) > 3) S.pass = null;
    for (const l of level.coins) if (!l.taken && Math.abs(l.s - S.s) < .9 && Math.abs(l.x - S.x) < 1.1 && Math.abs(l.g.position.y - .5 - S.y) < 1.4) { l.taken = true; if (l.bag) { S.coins += l.bag; hint(`You found your lost ${l.bag}`, 1.8); Sound.bank(); burst(l.x, .5, l.s, GOLD, 40); pop(); } else { S.coins += room.i + 1; Sound.coin(S.coinN++); } }
    for (const j of level.jewels) if (!j.taken && Math.abs(j.s - S.s) < 1 && Math.abs(j.x - S.x) < 1.15 && S.y < 1.6) take(j);
    if (S.dir < 0) { for (const g of level.gates) if (!g.done && g.s <= was && g.s > S.s) gate(g);
      S.hand -= (T.handSpeed + T.handWake * S.wake / 100) * dt; S.hand = Math.min(S.hand, S.s + T.handMaxGap); const gap = S.hand - S.s; $('danger').style.opacity = clamp(1 - (gap - 2) / 11, 0, 1); if (S.s <= 0) finish(true); else if (gap < 1.5) finish(false); }
    if (S.wake >= T.slamFrom && (S.mode === 'out' || S.wake >= 100) && (S.slamT -= dt) < 0) { S.slamT = lerp(4.6, 2.4, S.wake / 100); const q = slams.find(q => !q.on), at = S.s + S.dir * (S.speed * T.slamTell + 3); if (q && at > 14 && !level.obstacles.some(o => !o.gone && Math.abs(o.s - at) < 6) && !level.gates.some(o => !o.done && Math.abs(o.s - at) < 5)) Object.assign(q, { on: true, t: 0, s: at, x: clamp(S.x + (Math.random() - .5) * 2, -2.7, 2.7), hit: false }); else S.slamT = .25; }
  }
  for (const q of slams) if (q.on) { q.t += dt; const a = q.t / T.slamTell, y = a < .82 ? 26 : a < 1 ? 26 * (1 - (a - .82) / .18) : q.t < T.slamTell + .7 ? 0 : (q.t - T.slamTell - .7) * 40; q.g.visible = a > .8; q.sh.visible = true; q.g.position.set(q.x, y, -q.s); q.g.rotation.y = q.x < 0 ? -Math.PI / 2 : Math.PI / 2; q.sh.position.x = q.x; q.sh.position.z = -q.s; q.sh.scale.setScalar(clamp(a, .3, 1)); q.sh.material.opacity = clamp(a, 0, .8) * (y > 0 && a > 1 ? .3 : 1);
    if (a >= 1 && !q.hit) { q.hit = true; Sound.slam(); S.shake = .8; } if (run && a > .95 && y < 1.5 && Math.abs(q.s - S.s) < 1.7 && Math.abs(q.x - S.x) < 2.1) bump(); if (y > 30) q.on = q.g.visible = q.sh.visible = false; }
}

// ---- drawing ----
const look = new THREE.Vector3(); let cx = 0, th = 0;
function draw(dt, t) {
  const run = S.mode === 'in' || S.mode === 'out', portrait = camera.aspect < .8, title = S.mode === 'title'; S.ang += ((S.dir > 0 ? 0 : Math.PI) - S.ang) * (1 - Math.exp(-dt * 8)); cx += (S.x * .72 - cx) * Math.min(1, dt * 9); th += (S.towerH - th) * Math.min(1, dt * 4);
  const ph = t * 19, hop = run && S.y <= 0 ? Math.abs(Math.sin(ph)) * .1 : 0; thief.position.set(S.x, S.y + hop, -S.s); thief.rotation.y = S.ang; thief.visible = !(S.safeT > 0 && run && S.turnT > 1.1 && Math.sin(t * 40) > .3); body.scale.setScalar(1.12);
  body.rotation.z = -S.lean * S.dir * .02; body.rotation.x = run ? -.12 : 0; legs.forEach((l, i) => l.rotation.x = run ? Math.sin(ph + i * Math.PI) * (S.y > 0 ? .3 : 1.1) : 0); tip.rotation.z = Math.sin(t * 9) * .15;
  S.stack.forEach((p, n) => { const q = p.y / 3.6; p.g.position.set(p.j + S.lean * S.dir * -.07 * q * q - Math.sin(t * 5 + n * .3) * .08 * q, p.y, Math.sin(t * 6.3 - n * .2) * .06 * q); p.g.rotation.y = n * .25; });
  S.kick = Math.max(0, S.kick - dt * 3.2); const fov = (portrait ? 70 : 62) + S.kick * 7 + (S.dir < 0 && run ? 4 : 0); if (Math.abs(camera.fov - fov) > .05) { camera.fov = lerp(camera.fov, fov, .35); camera.updateProjectionMatrix(); }
  const D = (portrait ? 11.5 : 9.5) + th * .8, H = (portrait ? 7.2 : 5.8) + th * .72, sn = Math.sin(S.ang), cs = Math.cos(S.ang), z = -S.s;
  if (title) { camera.position.set(Math.sin(t * .22) * 1.1, 2.7 + Math.sin(t * .31) * .25, z + (portrait ? 8.6 : 8.4)); look.set(0, portrait ? -3 : -2.7, z - 8); } else { camera.position.set(cx + sn * D, H, z + cs * D); look.set(cx * .8 - sn * 9, 1.1 + th * .3, z - cs * 9); }
  S.shake = Math.max(0, S.shake - dt * 1.9); const sh = S.shake * S.shake * .7; camera.position.x += Math.sin(t * 71) * sh; camera.position.y += Math.sin(t * 93) * sh; camera.lookAt(look); setMood(title ? 0 : level.roomOf(S.s).i, S.dir < 0 ? 1 : 0, cs, dt, S.x, z, t); lamp.position.set(S.x + .5 * cs, 1.5 + S.y, z - .5 * cs); lantern.rotation.x = Math.sin(t * 9) * .25;
  const br = Math.sin(t * 1.5), open = S.wake >= 100 || S.dir < 0 ? 1 : S.wake > 55 ? .25 : 0; giant.position.set(0, title ? (portrait ? 5 : 3) : 9, z - (title ? 96 : 150)); giant.scale.setScalar(title ? .62 : 1.4); giant.visible = S.ang < 2; chest.scale.y = 1 + br * .05; head.position.y = 6 + br * .9; lids.forEach(l => { l.rotation.x += (-open * 1.75 - l.rotation.x) * Math.min(1, dt * 5); });
  Sound.snore(S.mode === 'end' || open === 1 ? 0 : Math.max(0, br) * .4 * (1 - S.wake / 160)); Sound.music(run, S.dir < 0, S.chain);
  halo.visible = S.dir < 0; halo.position.set(0, 4, 2.6); halo.scale.setScalar(12 + S.s * .22); door.visible = S.dir < 0;
  if (chaser.visible) { chaser.position.set(lerp(chaser.position.x, S.x, Math.min(1, dt * 3)), 0, S.mode === 'end' && S.s > 0 ? z - 1 : -S.hand); chaser.rotation.y = Math.PI; chaser.userData.f.forEach((f, i) => f.rotation.x = Math.max(0, Math.sin(t * 15 + i * 1.6)) * .55); }
  for (const l of level.coins) if (l.g.visible) l.bag ? l.g.rotation.y = t : l.g.rotation.z = t * 3 + l.s; for (const j of level.jewels) if (j.g.visible) { j.g.rotation.y = t * 1.2; j.g.rotation.x = cs * .95; j.g.position.y = .6 + Math.sin(t * 3 + j.s) * .14; }
  for (const g of level.gates) { const want = S.dir < 0 && !g.done && S.s - g.s < 48 ? 0 : 8.2; g.p.position.y += (want - g.p.position.y) * Math.min(1, dt * 5); if (S.dir > 0) { const k = clamp((g.s - S.s - 12) / 14, 0, 1); g.p.scale.y = Math.max(.01, k); g.p.position.y = 8.2 + 3 * (1 - k); } else g.p.scale.y = 1; }
  pool.position.set(S.x, .05, z); pool.visible = !title; document.body.classList.toggle('wide', title || S.mode === 'end' || (S.dir < 0 && S.turnT < 1.1)); pool.scale.setScalar(1 + Math.sin(t * 9) * .07 + S.kick * .8);
  if (run && S.c >= 0 && (S.trail -= dt) < 0) { S.trail = .035; const j = bitN++ % BITS; Object.assign(bit[j], { t: .55, x: S.x + (Math.random() - .5) * .6, y: .25 + S.y, z: z + S.dir * .5, vx: 0, vy: 1.4, vz: 0, k: .9 }); bits.setColorAt(j, COL[S.c]); bits.instanceColor.needsUpdate = true; }
  for (let i = 0; i < BITS; i++) { const b = bit[i]; if (b.t > 1.1) { if (b.k) { b.k = 0; bits.setMatrixAt(i, M4.makeScale(0, 0, 0)); } continue; } b.t += dt; b.vy -= 24 * dt * (b.vx ? 1 : .1); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y < .1 && Math.abs(b.x) < W) { b.y = .1; b.vy *= -.3; b.vx *= .6; b.vz *= .8; } const k = b.k * Math.max(0, 1 - b.t / 1.1); M4.makeScale(k, k, k).setPosition(b.x, b.y, b.z); bits.setMatrixAt(i, M4); } bits.instanceMatrix.needsUpdate = true;
  S.flash = Math.max(0, (S.flash || 0) - dt * 2.4); $('flash').style.opacity = S.flash; level.cull(S.s, S.dir); for (const d of level.decor) if (d.userData.eyes) for (const m of d.userData.eyes) m.rotation.y = Math.atan2(S.x - d.position.x, z - d.position.z); for (const d of level.decor) if (d.userData.flip) d.userData.flip.visible = quality > 0; if (title) level.gates.forEach(g => g.g.visible = false); hud(); lens();
}

addEventListener('resize', size); size();
let last = 0, slowFrames = 0, frames = 0;
function frame(ms) {
  requestAnimationFrame(frame); const raw = (ms - last) / 1000 || 0; last = ms; const dt = Math.min(raw, .05);
  if (++frames > 60 && raw < .3) { slowFrames = raw > .024 ? slowFrames + 1 : Math.max(0, slowFrames - .5); if (slowFrames > 40) { slowFrames = 0; if (quality > 1) { setQuality(1); size(); } else if (ratio > .95) { ratio *= .8; size(); } else if (quality > 0) setQuality(0); } }
  let k = S.mode === 'out' && S.turnT < .28 ? .45 : 1; if (S.stop > 0) { S.stop -= raw; k = .12; }
  if (S.mode === 'out' && save.runs < 2 && S.met < 2) { const g = active()[0]; if (g && S.s - g.s < 13) k *= .6; } // the first gates arrive in slow motion for new players
  if (!window.__manual) for (let left = dt * k; left > 1e-6; left -= 1 / 90) step(Math.min(left, 1 / 90)); draw(dt, ms / 1000);
}
for (const c of [0, 1, 2, 3]) { for (const n in PROPS) obstacle.prop(n, c, 0), obstacle.prop(n, c, 1); for (const n in LOWS) obstacle.low(n, c); obstacle.marble(c); gatePosts(c); for (const n of [2, 3, 4]) obstacle.panel(c, (W * 2 + .4) / n); } // built up front, so nothing stutters mid-run
for (const k in SCENERY) for (let v = 0; v < (k === 'giantProp' ? 6 : 2); v++) scenery(k, v);
reset(false); setMood(0, 0, 1, 9, 0, 0, 0); requestAnimationFrame(frame);

// Synthesised effects plus a small beat that gains layers as your chain grows.
const Sound = (() => {
  let ac, out, noise, hall, muted = false, snore, next = 0, beat = 0;
  try { muted = localStorage.getItem('giantc.mute') === '1'; } catch {}
  function start() {
    if (ac) { ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); const lim = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = muted ? 0 : .5; out.connect(lim).connect(ac.destination);
    { const n = ac.sampleRate * 3 | 0, ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; } hall = ac.createConvolver(); hall.buffer = ir; const w = ac.createGain(); w.gain.value = .5; hall.connect(w).connect(out); } // a huge empty hall
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 160; f.Q.value = 3; snore = ac.createGain(); snore.gain.value = 0; s.connect(f).connect(snore).connect(out); s.start();
  }
  function tone(a, b, len, vol, type = 'sine', at = 0) { if (!ac) return; const t = Math.max(ac.currentTime, at || ac.currentTime), o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); if (type === 'triangle') g.connect(hall); o.start(t); o.stop(t + len); }
  function hiss(len, vol, freq, type = 'lowpass', at = 0) { if (!ac) return; const t = Math.max(ac.currentTime, at || ac.currentTime), s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .4); s.stop(t + len); }
  function pad(f, len, at) { for (const d of [.997, 1.004]) { const o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f * d; l.type = 'lowpass'; l.frequency.setValueAtTime(280, at); l.frequency.linearRampToValueAtTime(900, at + len * .5); l.frequency.linearRampToValueAtTime(280, at + len); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(.035, at + len * .4); g.gain.linearRampToValueAtTime(.0001, at + len * 1.3); o.connect(l).connect(g); g.connect(out); g.connect(hall); o.start(at); o.stop(at + len * 1.35); } }
  const PENT = [0, 3, 5, 7, 10], hz = n => 220 * 2 ** (n / 12), step = n => PENT[n % 5] + 12 * Math.floor(n / 5);
  const now = f => (...a) => ac && f(ac.currentTime, ...a);
  return {
    start, get muted() { return muted; },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : .5; try { localStorage.setItem('giantc.mute', muted ? '1' : '0'); } catch {} return muted; },
    suspend() { ac && ac.suspend(); }, resume() { ac && ac.resume(); },
    coin(n) { const f = hz(24 + PENT[n % 5]); tone(f, f, .1, .07, 'triangle'); },
    jewel(c) { const f = hz(12 + PENT[c]); tone(f, f * 2, .22, .2, 'triangle'); },
    smash(chain) { const f = hz(12 + step(Math.min(chain, 13))); tone(f, f, .35, .22, 'triangle'); tone(f * 1.5, f * 1.5, .3, .1, 'sine'); hiss(.22, .45, 3500, 'highpass'); tone(150, 45, .18, .5); },
    gate: now((t, chain) => { for (let i = 0; i < 3; i++) { const f = hz(12 + step(Math.min(chain, 11) + i)); tone(f, f, .4, .2, 'triangle', t + i * .05); } hiss(.4, .6, 2500, 'highpass'); tone(170, 38, .3, .8); }),
    jump() { tone(260, 520, .14, .1); }, hit() { hiss(.35, .8, 1200); tone(170, 55, .3, .3, 'square'); }, slam() { hiss(.45, .8, 400); tone(75, 28, .45, .9); }, turn() { tone(180, 900, .5, .16, 'sawtooth'); hiss(.6, .3, 900); },
    bank: now(t => [0, 3, 7, 12, 19].forEach((n, i) => tone(hz(12 + n), hz(12 + n), .5, .18, 'triangle', t + i * .09))), lost: now(t => [12, 7, 3, 0].forEach((n, i) => tone(hz(n), hz(n) * .9, .45, .2, 'triangle', t + i * .15))),
    snore(v) { if (snore) snore.gain.value = v; },
    music(on, escape, chain) {
      if (!ac || ac.state !== 'running') return; if (!on) { next = 0; return; } if (!next || next < ac.currentTime - .3) next = ac.currentTime + .05;
      while (next < ac.currentTime + .12) { const b = beat++ % 32, root = [-24, -24, -28, -26][b >> 3]; if (b % 8 === 0) for (const n of [12, 19, 27, 34]) pad(hz(root + n), escape ? .86 : .97, next);
        if (b % 4 === 0 && (escape || b % 8 === 0)) tone(130, 40, .16, .5, 'sine', next); if (b % 4 === 2) hiss(.04, .13, 7000, 'highpass', next); if (escape && b % 8 === 4) hiss(.12, .25, 1800, 'highpass', next);
        if (b % 2 === 0 || escape) tone(hz(root), hz(root), .16, escape ? .2 : .14, 'sine', next); if (chain >= 3 && b % 2 === 0) { const f = hz(root + 24 + PENT[(b * 3 + chain) % 5]); tone(f, f, .3, .07, 'triangle', next); } if (chain >= 7) { const f = hz(root + 36 + PENT[b % 5]); tone(f, f, .2, .05, 'triangle', next); }
        next += escape ? .107 : .121; }
    }
  };
})();

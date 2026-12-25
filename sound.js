// Every sound is synthesised, so the prototype needs no audio files.
const Sound = (() => {
  let ac, out, noise, muted = false, snoreGain;
  const store = k => { try { return localStorage.getItem(k); } catch { return null; } };
  muted = store('giant.mute') === '1';
  function start() {
    if (ac) { ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .5; out.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter();
    src.buffer = noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = 160; f.Q.value = 3;
    snoreGain = ac.createGain(); snoreGain.gain.value = 0;
    src.connect(f).connect(snoreGain).connect(out); src.start();
  }
  function tone(f0, f1, len, vol, type = 'sine', delay = 0) {
    if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
  function crash(len, vol, freq) {
    if (!ac) return;
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(80, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
  }
  return {
    start, get muted() { return muted; },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : .5; try { localStorage.setItem('giant.mute', muted ? '1' : '0'); } catch {} return muted; },
    suspend() { ac && ac.suspend(); }, resume() { ac && ac.resume(); },
    coin(n) { const f = 620 * 2 ** ([0, 2, 4, 7, 9][n % 5] / 12 + Math.floor(n % 15 / 5)); tone(f, f, .16, .16, 'triangle'); },
    big() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .3, .16, 'triangle', i * .06)); },
    jump() { tone(260, 520, .16, .12); },
    hit() { crash(.35, .7, 1800); tone(180, 60, .3, .35, 'square'); },
    topple() { crash(.8, .8, 700); tone(90, 35, .6, .6); },
    slam() { crash(.5, .9, 400); tone(75, 28, .5, .9); },
    turn() { tone(200, 900, .45, .2, 'sawtooth'); },
    step(v) { tone(95, 45, .11, v); },
    bank() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .5, .18, 'triangle', i * .1)); },
    lost() { [330, 262, 196, 131].forEach((f, i) => tone(f, f * .9, .45, .2, 'triangle', i * .16)); },
    snore(v) { if (snoreGain) snoreGain.gain.value = v; }
  };
})();

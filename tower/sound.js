/* Highrise Homeroom: sound effects made in the browser (Web Audio). Three sounds (cash register, building, crowd) use recorded-style samples from sfx.js when they load; the rest are synthesized. */
(function () {
  'use strict';
  let ctx = null, master = null, crowdGain = null, noiseBuf = null, on = true, vol = 0.6, lastCoin = 0;
  const log = [], samples = {}, USE = { dayEnd: 'register', build: 'build', point: 'coin', coin: 'coin', morning: 'morning1', evening: 'evening1', minor: 'build', major: 'build', chef: 'chef_italian', vipHere: 'heremix1' }, GAIN = { build: 0.6, coin: 0.35, morning: 0.55, evening: 0.55, here: 0.8, heremix: 0.85, chef_italian: 0.8, chef_fine: 0.8, chef_burger: 0.8, chef_pizza: 0.8, chef_seafood: 0.8, vip: 0.7 }, PLAYGAIN = { point: 0.55 }, gainOf = k => GAIN[k.replace(/\d+$/, '')] || 0.9;   // which game sounds use a recorded sample when it is loaded
  function loadSamples() {
    const S = window.SFX || {};
    for (const k in S) { try { const bin = atob(S[k]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); ctx.decodeAudioData(u.buffer, b => { samples[k] = b; }, () => { }); } catch (e) { /* keep the code-made sound */ } }
  }
  function sample(k, g) { const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = samples[k]; a.gain.value = g; s.connect(a); a.connect(master); s.start(); }
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => { }); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain(); master.gain.value = on ? vol : 0; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    loadSamples();
    return true;
  }
  /* one note: type, frequency (start, end), start time, length, loudness */
  function tone(type, f0, f1, t, len, g, dest) {
    const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.008); a.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(a); a.connect(dest || master); o.start(t); o.stop(t + len + 0.02);
  }
  function noise(t, len, g, freq, q, type) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1;
    a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(g, t + 0.006); a.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f); f.connect(a); a.connect(master); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }
  const bell = (f, t, g, len) => { tone('sine', f, f, t, len || 0.9, g); tone('sine', f * 2.76, f * 2.76, t, (len || 0.9) * 0.5, g * 0.35); tone('triangle', f * 5.4, f * 5.4, t, 0.12, g * 0.2); };
  const knock = (t, g) => { noise(t, 0.07, g, 1100, 2); tone('sine', 150, 70, t, 0.09, g * 1.2); };
  const SOUNDS = {
    point(t) { tone('triangle', 660, 990, t, 0.12, 0.25); tone('sine', 1320, 1320, t + 0.06, 0.18, 0.15); },
    undo(t) { tone('triangle', 500, 300, t, 0.16, 0.18); },
    coin(t) { tone('square', 1318, 1318, t, 0.05, 0.05); tone('square', 1760, 1760, t + 0.05, 0.16, 0.05); tone('sine', 2637, 2637, t + 0.05, 0.2, 0.05); },
    build(t) {                                                    // hammering, a saw, then a "done" ding
      for (const k of [0, 0.16, 0.32, 0.62, 0.78]) knock(t + k, 0.5);
      for (let i = 0; i < 6; i++) noise(t + 0.98 + i * 0.09, 0.08, 0.16, i % 2 ? 2600 : 1900, 3);
      knock(t + 1.6, 0.6); bell(1047, t + 1.75, 0.22, 0.7);
    },
    minor(t) { knock(t, 0.4); knock(t + 0.14, 0.4); [784, 988, 1175].forEach((f, i) => tone('triangle', f, f, t + 0.3 + i * 0.07, 0.2, 0.16)); },
    major(t) { SOUNDS.build(t); [523, 659, 784, 1047].forEach((f, i) => bell(f, t + 1.9 + i * 0.1, 0.16, 0.6)); },
    tick(t) { tone('square', 900, 900, t, 0.025, 0.03); noise(t, 0.02, 0.05, 3000, 4); },
    morning(t) { [523, 659, 784].forEach((f, i) => bell(f, t + i * 0.22, 0.18)); },
    evening(t) { [784, 659, 523].forEach((f, i) => bell(f, t + i * 0.3, 0.14, 1.2)); },
    dayEnd(t) { noise(t, 0.05, 0.4, 2500, 1); knock(t + 0.05, 0.4); bell(1568, t + 0.16, 0.22, 0.9); bell(2093, t + 0.28, 0.2, 1.1); },   // cash register
    vipComing(t) { [392, 523, 659, 784].forEach((f, i) => { tone('sawtooth', f, f, t + i * 0.16, i === 3 ? 0.6 : 0.15, 0.09); tone('square', f / 2, f / 2, t + i * 0.16, i === 3 ? 0.6 : 0.15, 0.05); }); },
    vipHere(t) { [784, 988, 1175, 1568].forEach((f, i) => bell(f, t + i * 0.09, 0.14, 0.7)); },
    vipGood(t) { [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, t + i * 0.08, 0.15, 0.8)); },
    vipBad(t) { tone('sawtooth', 311, 233, t, 0.35, 0.1); tone('sawtooth', 233, 155, t + 0.36, 0.55, 0.1); },
    compliment(t) { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => bell(f, t + i * 0.1, 0.16, 1.2)); },
    chef(t) { SOUNDS.major(t); },
    place(t) { tone('sine', 300, 600, t, 0.08, 0.15); }
  };
  /* crowd murmur: a few bands of noise, each wobbling at speech-like speeds; loudness follows the number of visitors */
  function startCrowd() {
    if (crowdGain || !ensure()) return;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0; crowdGain.connect(master); crowdGain._nodes = [];
    if (samples.crowd) { const s = ctx.createBufferSource(); s.buffer = samples.crowd; s.loop = true; s.connect(crowdGain); s.start(0, Math.random() * 5); crowdGain._real = true; return; }
    for (const [freq, rate] of [[320, 2.3], [520, 3.1], [760, 4.2], [1150, 3.7], [1700, 5.3], [2400, 2.9]]) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 2.5; a.gain.value = 0.5; l.frequency.value = rate * (0.9 + Math.random() * 0.2); lg.gain.value = 0.45;
      l.connect(lg); lg.connect(a.gain); s.connect(f); f.connect(a); a.connect(crowdGain); s.start(0, Math.random() * 2); l.start(); crowdGain._nodes.push(s, l);
    }
  }
  window.Snd = {
    play(name, key) {                                             // key: optional sample to use instead (a chef voice)
      log.push(key ? name + ':' + key : name); if (log.length > 400) log.shift();
      if (!on || !SOUNDS[name] || !ensure()) return;
      if (name === 'coin') { const n = performance.now(); if (n - lastCoin < 220) return; lastCoin = n; }
      try { if (key && samples[key]) { sample(key, gainOf(key)); return; }
        if (USE[name] && samples[USE[name]]) { sample(USE[name], PLAYGAIN[name] || gainOf(USE[name])); return; } SOUNDS[name](ctx.currentTime + 0.01); } catch (e) { /* sound is never allowed to break the game */ }
    },
    crowd(people) {                                               // call often during a day; 0 fades it out
      if (!on || !ensure()) return; if (people > 0) startCrowd(); if (!crowdGain) return;
      try { crowdGain.gain.setTargetAtTime(crowdGain._real ? Math.min(0.75, 0.15 + people * 0.005) : Math.min(0.2, 0.03 + people * 0.0016), ctx.currentTime, 0.6); if (people <= 0) crowdGain.gain.setTargetAtTime(0, ctx.currentTime, 0.4); } catch (e) { /* ignore */ }
    },
    set(isOn, v) { on = !!isOn; if (v !== undefined) vol = v; if (master) master.gain.value = on ? vol : 0; },
    unlock() { ensure(); },
    hear(k) { log.push('hear:' + k); if (on && ensure() && samples[k]) sample(k, gainOf(k)); },   // play one sample by its own name (Settings > Listen)
    names: () => Object.keys(SOUNDS), sampled: () => Object.keys(samples), _log: log
  };
  document.addEventListener('pointerdown', () => { if (on) ensure(); }, { capture: true });
})();

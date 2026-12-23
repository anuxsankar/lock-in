/* Small made-up noises, so there is nothing to download. One move, one sound, one meaning. */
const Sound = (() => {
  let ac, on = true;
  const ctx = () => { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; };
  const tone = (f, at, len, o = {}) => { const a = ctx(), t = a.currentTime + at, osc = a.createOscillator(), g = a.createGain(); osc.type = o.type || 'triangle'; osc.frequency.setValueAtTime(f, t); if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || .16, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len); osc.connect(g).connect(a.destination); osc.start(t); osc.stop(t + len + .02); };
  const noise = (at, len, f0, f1, vol = .2) => { const a = ctx(), t = a.currentTime + at, b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(g).connect(a.destination); s.start(t); };
  const S = {
    tap: () => tone(520, 0, .07, { vol: .06 }),
    bid: () => { tone(440, 0, .08); tone(660, .06, .1); },
    marbles: (n = 6) => { for (let i = 0; i < Math.min(12, n); i++) tone(1500 + (i * 373) % 900, i * .045, .07, { type: 'sine', vol: .07 }); },
    claim: () => { noise(0, .28, 400, 3800, .3); tone(330, .2, .3, { type: 'square', vol: .06, to: 520 }); },
    face: () => { noise(0, .2, 2600, 300, .3); tone(82, .16, .7, { type: 'sawtooth', vol: .1 }); },
    right: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .09, .3)),
    wrong: () => { tone(220, 0, .3, { type: 'sawtooth', vol: .08, to: 150 }); tone(150, .26, .5, { type: 'sawtooth', vol: .08, to: 70 }); },
    steal: () => { noise(0, .16, 900, 4200, .25); tone(784, .08, .12); tone(988, .18, .3); },
    sonny: () => [392, 494, 587, 740].forEach((f, i) => tone(f, i * .13, .4, { type: 'sine', vol: .12 })),
    signed: () => { tone(1320, 0, .5, { type: 'sine', vol: .12 }); tone(1760, .07, .6, { type: 'sine', vol: .1 }); },
    horn: () => { tone(311, 0, .22, { type: 'square', vol: .07 }); tone(392, 0, .22, { type: 'square', vol: .07 }); },
  };
  const play = (n, ...a) => { if (!on || !S[n]) return; try { S[n](...a); } catch { /* no sound on this device */ } };
  return { play, get on() { return on; }, set on(v) { on = v; } };
})();

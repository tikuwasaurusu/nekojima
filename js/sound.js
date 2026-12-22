/* 効果音はすべてWebAudioで合成する（音源ファイルなし） */
(function (NK) {
  let ctx = null, out = null, on = true;
  const SCALE = [0, 2, 4, 7, 9]; // 五音音階。連鎖やコンボで1段ずつ上がる
  const note = n => 392 * Math.pow(2, (SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
  function unlock() {
    if (!on) return;
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = .22; out.connect(ctx.destination); }
      if (ctx.state === 'suspended') ctx.resume();
    } catch (e) { on = false; }
  }
  function tone(f, at, len, type, vol) {
    if (!on || !ctx) return;
    const t = ctx.currentTime + (at || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .6, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
  }
  function noise(len, freq, vol) {
    if (!on || !ctx) return;
    const n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(out); s.start();
  }
  const arp = (from, n, gap, type) => { for (let i = 0; i < n; i++) tone(note(from + i), i * gap, .35, type); };
  NK.Sound = {
    unlock, set: v => { on = v; if (v) unlock(); },
    tap: () => tone(520, 0, .06, 'sine', .25),
    wait: () => { tone(196, 0, .5, 'sine', .3); tone(220, .3, .3, 'sine', .3); },
    step: n => tone(note(Math.min(n, 14)), 0, .3, 'triangle'),
    reveal(rare, combo) {
      const b = Math.min((combo || 1) - 1, 6);
      if (rare === 'normal') return tone(note(b), 0, .25);
      if (rare === 'rare') return arp(b, 3, .07);
      if (rare === 'big') return arp(b, 6, .07);
      arp(b, 9, .08); tone(note(b) / 2, 0, 1.2, 'sine', .7);
    },
    storm: () => { noise(1, 700, 1); tone(110, 0, .7, 'sawtooth', .25); },
    good: () => arp(2, 4, .08),
  };
})(globalThis.NK = globalThis.NK || {});

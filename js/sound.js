/* 効果音はすべてWebAudioで合成する（音源ファイルなし） */
(function (NK) {
  let ctx = null, out = null, on = true, asked = 0, wait = null;
  const SCALE = [0, 2, 4, 7, 9]; // 五音音階。連鎖やコンボで1段ずつ上がる
  const note = n => 392 * Math.pow(2, (SCALE[n % 5] + 12 * Math.floor(n / 5)) / 12);
  const running = () => !!ctx && ctx.state === 'running';

  /* 音の有効化。iPhoneのSafariは「指を離したとき（touchend）・click・キー入力」の処理の中でしか音を始めさせない。
     pointerdown や読み込み時に作る・再開すると、止まったままになる。だから必ずこの3つから、待ちを挟まずに呼ぶ */
  function unlock() {
    if (!on || running()) return;
    try {
      // 'playback' にすると、マナーモード（消音スイッチ）でも鳴る。未対応の端末では何も起きない
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
      if (ctx && asked && Date.now() - asked > 1500) { const old = ctx; ctx = null; asked = 0; old.close().catch(() => { }); } // 再開を頼んでも動かないときは作り直す
      if (!ctx) {
        const c = ctx = new (window.AudioContext || window.webkitAudioContext)(), lim = c.createDynamicsCompressor();
        out = c.createGain(); out.gain.value = .5; out.connect(lim); lim.connect(c.destination); // 重なった音が割れないようにおさえる
        c.onstatechange = () => { if (c === ctx && running()) ready(); };
      }
      if (!running()) { asked = asked || Date.now(); const p = ctx.resume(); if (p) p.then(ready, () => { }); } // suspended のほか、電話のあとの interrupted からも戻す
      const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(out); s.start(); // 無音を1つ鳴らして確実に開く
    } catch (e) { ctx = null; /* 次のタップでやり直す */ }
  }
  function ready() { if (!running()) return; asked = 0; const w = wait; wait = null; if (w && on && Date.now() - w.t < 1000) w.f(); }
  // 有効になる直前に頼まれた音は、有効になりしだい鳴らす（最初のタップの音が消えないように）
  function play(f) { if (!on) return; if (running()) f(); else wait = { f, t: Date.now() }; }
  function tone(f, at, len, type, vol) {
    const t = ctx.currentTime + (at || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .6, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
  }
  function noise(len, freq, vol) {
    const n = Math.floor(ctx.sampleRate * len), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(out); s.start();
  }
  const arp = (from, n, gap, type) => { for (let i = 0; i < n; i++) tone(note(from + i), i * gap, .35, type); };
  const good = () => arp(2, 4, .08);
  NK.Sound = {
    unlock, state: () => !on ? 'off' : running() ? 'on' : 'wait',
    init: v => { on = v; }, // 読み込み時。ここでは音の装置を作らない（操作の外で作ると、iPhoneでは止まったままになる）
    set(v) { // オン・オフのボタンから。clickの処理の中で呼ぶこと
      on = v;
      if (v) { unlock(); play(good); return; }
      wait = null; if (ctx) ctx.suspend().catch(() => { });
      if (navigator.audioSession) navigator.audioSession.type = 'auto';
    },
    tap: () => play(() => tone(620, 0, .09, 'triangle', .5)),
    wait: () => play(() => { tone(392, 0, .5, 'sine', .4); tone(440, .3, .3, 'sine', .4); }), // 200Hz前後はスマホのスピーカーではほぼ聞こえない
    step: n => play(() => tone(note(Math.min(n, 14)), 0, .3, 'triangle')),
    reveal: (rare, combo) => play(() => {
      const b = Math.min((combo || 1) - 1, 6);
      if (rare === 'normal') return tone(note(b), 0, .25);
      if (rare === 'rare') return arp(b, 3, .07);
      if (rare === 'big') return arp(b, 6, .07);
      arp(b, 9, .08); tone(note(b) / 2, 0, 1.2, 'sine', .7);
    }),
    storm: () => play(() => { noise(1, 700, 1); tone(110, 0, .7, 'sawtooth', .25); }),
    good: () => play(good),
  };
})(globalThis.NK = globalThis.NK || {});

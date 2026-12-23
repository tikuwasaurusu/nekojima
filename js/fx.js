/* 紙吹雪・光・振動。設定の「演出をひかえめに」で光と振動は止まり、紙吹雪は少なくなる */
(function (NK) {
  let calm = false, parts = [], raf = 0;
  const cv = () => document.getElementById('confetti');
  const COL = { rare: ['#3f8fb5', '#9bd0e6', '#fff'], big: ['#e8834a', '#f6c84c', '#fff3c9', '#e25f6c'], legend: ['#b06fd6', '#f6c84c', '#6fc7e8', '#ff9bb0', '#fff'] };
  function confetti(rare) {
    let n = { rare: 24, big: 80, legend: 160 }[rare]; if (!n) return;
    if (calm) n = Math.round(n / 6);
    const c = cv(); c.width = innerWidth; c.height = innerHeight;
    for (let i = 0; i < n; i++) parts.push({
      x: c.width / 2 + (Math.random() - .5) * 120, y: c.height * .42, vx: (Math.random() - .5) * 11, vy: -Math.random() * 11 - 3,
      s: 5 + Math.random() * 6, a: Math.random() * 6, w: (Math.random() - .5) * .3, c: COL[rare][i % COL[rare].length], life: 110,
    });
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    const c = cv(), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    parts = parts.filter(p => --p.life > 0 && p.y < c.height + 20);
    for (const p of parts) {
      p.vy += .32; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.a += p.w;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = Math.min(1, p.life / 25); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); g.restore();
    }
    raf = parts.length ? requestAnimationFrame(tick) : 0;
  }
  function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  function impact(rare) { // 光は1回だけ・弱め。連続点滅はしない
    confetti(rare);
    if (calm || (rare !== 'big' && rare !== 'legend')) return;
    replay(document.getElementById('flash'), rare);
    replay(document.getElementById('modal'), 'shake');
    try { navigator.vibrate && navigator.vibrate(rare === 'legend' ? [60, 60, 120] : 60); } catch (e) { /* 非対応 */ }
  }
  function storm() { if (!calm) { replay(document.getElementById('modal'), 'shake'); try { navigator.vibrate && navigator.vibrate(120); } catch (e) { /* 非対応 */ } } }
  /* 増えた分のアイコンが上のカウンタへ飛び、数字が動く。操作は止めない。before/after は {名前: 数} */
  const ICON = { fish: '🐟', shell: '🐚', wood: '🪵', stone: '🪨', cloth: '🧵', score: '💗' };
  function land(before, after) {
    for (const k in after) {
      const d = after[k] - before[k], el = document.querySelector(`[data-k="${k}"]`); if (!d || !el) continue;
      const box = el.getBoundingClientRect(), fly = d > 0 && !calm;
      if (fly) for (let i = 0, n = Math.min(7, Math.max(2, Math.ceil(d / (k === 'fish' || k === 'score' ? 12 : 1)))); i < n; i++) {
        const e = document.createElement('i'), x = innerWidth / 2 + (Math.random() - .5) * 150, y = innerHeight * .5 + (Math.random() - .5) * 90; e.textContent = ICON[k]; document.getElementById('fly').append(e);
        e.animate([{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0 }, { transform: `translate(${x}px,${y - 26}px) scale(1.25)`, opacity: 1, offset: .3 }, { transform: `translate(${box.left + box.width / 2 - 10}px,${box.top - 4}px) scale(.6)`, opacity: .9 }], { duration: 620, delay: i * 45, easing: 'ease-in', fill: 'both' }).onfinish = () => e.remove();
      }
      el.textContent = before[k].toLocaleString();
      const t0 = performance.now() + (fly ? 380 : 0), step = t => { if (!el.isConnected) return; const r = Math.max(0, Math.min(1, (t - t0) / 420)); el.textContent = Math.round(before[k] + d * r).toLocaleString(); if (r < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      if (!calm) { el.style.animationDelay = fly ? '.45s' : '0s'; replay(el, d > 0 ? 'bump' : 'dip'); }
    }
  }
  NK.FX = { land, isCalm: () => calm,  impact, storm, confetti, setCalm: v => { calm = v; document.body.classList.toggle('calm', v); } };
})(globalThis.NK = globalThis.NK || {});

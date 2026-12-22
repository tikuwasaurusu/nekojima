/* 出会いパック。確率と天井はここだけで決まる */
(function (NK) {
  const C = () => NK.CONFIG.pack;
  // いま実際に適用される確率。イベントで伝説率が上がっている間は★3を同じだけ下げる
  function rates(meta) {
    const r = { ...C().rate }, up = meta.legendUp || 0;
    r.L += up; r[3] -= up;
    return r;
  }
  function drawOne(meta, rnd) {
    const g = meta.gacha, r = rates(meta), c = C();
    let rare, pity = null;
    if (g.sinceL + 1 >= c.pityL) { rare = 'L'; pity = 'L'; }
    else if (g.since5 + 1 >= c.pity5) { rare = rnd() < r.L / (r.L + r[5]) ? 'L' : '5'; pity = '5'; }
    else { const x = rnd(); rare = x < r.L ? 'L' : x < r.L + r[5] ? '5' : x < r.L + r[5] + r[4] ? '4' : '3'; }
    let pool = NK.CATS.filter(k => k.rare === rare);
    if (pity === 'L') { const un = pool.filter(k => !meta.cats[k.id]); if (un.length) pool = un; }
    const cat = rnd.pick(pool);
    g.sinceL = rare === 'L' ? 0 : g.sinceL + 1;
    g.since5 = rare === 'L' || rare === '5' ? 0 : g.since5 + 1;
    const own = meta.cats[cat.id];
    const out = { id: cat.id, rare, pity, isNew: !own, awake: 0, points: 0 };
    if (!own) meta.cats[cat.id] = { awake: 0, love: 0 };
    else if (own.awake < NK.CONFIG.awake.max) out.awake = ++own.awake;
    else { out.awake = own.awake; out.points = c.dupePoints[rare]; meta.points += out.points; }
    return out;
  }
  function open(meta) {
    const rnd = NK.RNG.stream(meta, 'packRng');
    const cards = [];
    for (let i = 0; i < C().size; i++) cards.push(drawOne(meta, rnd));
    meta.legendUp = 0;
    meta.stats.packs++;
    return cards;
  }
  NK.Gacha = { rates, drawOne, open };
})(globalThis.NK = globalThis.NK || {});

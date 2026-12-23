/* 行動のミニ演出。画面のHTMLと、漁のタイミングバーの計算だけ（進める順番は main.js） */
(function (NK) {
  const K = NK.CONFIG, A = NK.Assets;
  const TAG = { fish: '漁', explore: '探索', service: '接客', build: '建築' };
  // その行動が得意な猫がいれば、その猫が出てくる
  function actor(S, type, arg) {
    const p = S.season.party;
    return type === 'play' ? arg : p.find(id => NK.CAT[id].tag === TAG[type]) || p[(S.season.day + S.season.ap) % p.length];
  }
  const cat = (id, cls) => `<span class="st-cat ${cls}">${A.cat(id)}</span>`;
  const items = l => l.map((x, i) => `<i class="st-item n${i}">${x}</i>`).join('');
  const card = (cls, body, text) => `<div class="stage ${cls}">${A.bg('bg_day')}${body}</div><p class="st-text">${text}</p>`;

  function show(S, type, arg) { // 漁いがいの4つ。0.9秒で終わる
    const id = actor(S, type, arg), n = NK.CAT[id].name, skip = '<small>タップで結果へ</small>';
    if (type === 'explore') { const a = NK.AREAS.find(x => x.id === arg); return card('st-explore', `<i class="st-place">${a.icon}</i>${items(['🪵', '🪨', '🧵'])}${cat(id, 'run')}`, `${n}が${a.name}を探索中……${skip}`); }
    if (type === 'service') { const c = NK.Engine.today(S.season).customer; return card('st-service', `<i class="st-guest">${c.icon}</i><i class="st-tea">🍵</i>${items(['💗', '💗', '💗'])}${cat(id, 'serve')}`, `${n}がおもてなし中……${skip}`); }
    if (type === 'build') return card('st-build', `<span class="st-fac">${A.facility(arg)}</span><i class="st-hammer">🔨</i>${items(['💨', '✨', '💨'])}${cat(id, 'work')}`, `${NK.FAC[arg].name}を建築中……${skip}`);
    return card('st-play', `<i class="st-yarn">🧶</i>${items(['💕', '💕', '💕'])}${cat(id, 'jump')}`, `${n}と遊んでいる……${skip}`);
  }

  /* 漁のタイミングバー。位置は0〜1。カーソルは一定の速さで往復する */
  const cursor = (ms, half) => { const t = ms / half % 2; return t < 1 ? t : 2 - t; };
  const judge = (pos, center) => { const d = Math.abs(pos - center); return d <= K.cast.perfectWidth / 2 ? 'perfect' : d <= K.cast.goodWidth / 2 ? 'good' : null; };
  const up = v => '+' + Math.round((v - 1) * 100) + '%';
  const LABEL = { perfect: `🎯 完璧！ さかな${up(K.cast.perfect)}`, good: `👍 いい感じ！ さかな${up(K.cast.good)}`, none: '🎣 釣れた！（通常どおり）' };
  function fish(S, center, first) {
    const zone = (w, c) => `<i class="${c}" style="left:${(center - w / 2) * 100}%;width:${w * 100}%"></i>`;
    return card('st-fish', `<i class="st-shadow">🐟</i><i class="st-rod">🎣</i>${items(['💦', '🐟', '💦'])}${cat(actor(S, 'fish'), 'angler')}`, '<span id="castmsg">黄色のところで止めよう！</span>')
      + `<div class="tbar">${zone(K.cast.goodWidth, 'zg')}${zone(K.cast.perfectWidth, 'zp')}<b id="cursor"></b></div>${NK.Views.btn('tap', '止める！', { cls: 'btn big' })}<p class="note center">${first ? '黄色ならさかながふえます。外しても減りません' : '外しても、そのままでも、いつもどおり釣れます'}</p>`;
  }
  NK.Stage = { show, fish, cursor, judge, LABEL };
})(globalThis.NK = globalThis.NK || {});

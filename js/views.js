/* 画面のHTMLを作るだけの関数。状態は変えない */
(function (NK) {
  const E = NK.Engine, K = NK.CONFIG, A = NK.Assets;
  const ICON = { fish: '🐟', shell: '🐚', wood: '🪵', stone: '🪨', cloth: '🧵', pop: '💗' };
  const NAME = { fish: 'さかな', shell: 'きらめき貝', wood: '木材', stone: '石', cloth: '布', pop: '人気' };
  const RES = { normal: '通常', rare: 'レア', big: '大発見！', legend: '伝説！！' };
  const pct = (v, d) => (v * 100).toFixed(d == null ? 1 : d).replace(/\.0+$/, '') + '%';
  const amounts = g => Object.keys(g).filter(k => g[k]).map(k => `<span class="amt" title="${NAME[k]}">${ICON[k]}<b>${g[k] > 0 ? '+' : ''}${g[k]}</b><small>${NAME[k]}</small></span>`).join('');
  const lackText = l => Object.keys(l).map(k => ICON[k] + l[k]).join(' ');
  const bar = (r, cls) => `<span class="bar ${cls || ''}"><i style="width:${Math.round(Math.max(0, Math.min(1, r)) * 100)}%"></i></span>`;
  const btn = (act, label, o) => { o = o || {}; return `<button type="button" class="${o.cls || 'btn'}" data-act="${act}"${o.arg != null ? ` data-arg="${o.arg}"` : ''}${o.off ? ' disabled' : ''}>${label}</button>`; };
  const awake = own => own.awake ? `<em class="ribbon">覚醒${own.awake}</em>` : '';

  function top(S) {
    const s = S.season;
    const cells = s ? [['fish', s.fish], ['shell', S.meta.shells], ['wood', s.wood], ['stone', s.stone], ['cloth', s.cloth]] : [['shell', S.meta.shells], ['points', S.meta.points]];
    return cells.map(([k, v]) => `<span class="res" title="${NAME[k] || '島ポイント'}"><i>${ICON[k] || '🏝️'}</i><b data-k="${k}">${v.toLocaleString()}</b></span>`).join('') + `<button type="button" class="snd${S.settings.sound ? '' : ' off'}" data-act="toggle" data-arg="sound" aria-label="音は${S.settings.sound ? 'オン。押すとオフ' : 'オフ。押すとオン'}"><i>${S.settings.sound ? '🔊' : '🔇'}</i>音${S.settings.sound ? 'ON' : 'OFF'}</button>`;
  }
  const SOUND = { on: 'いまは音が鳴る状態です', wait: '画面をタップすると音が有効になります', off: '音はオフです' };
  function nav(view) {
    return [['home', '🏝️', '島'], ['pack', '🎁', 'パック'], ['zukan', '📖', '図鑑'], ['build', '🔨', '建築'], ['settings', '⚙️', '設定']]
      .map(([id, i, t]) => `<button type="button" data-act="go" data-arg="${id}"${view === id ? ' aria-current="page"' : ''}><i>${i}</i>${t}</button>`).join('');
  }

  function goals(S) {
    return `<section class="goals" aria-label="あと少し">${E.goals(S).filter(g => g.kind !== 'rank').map(g => { // ランクは上の目標表示に出している
      let icon, text;
      if (g.kind === 'facility') { icon = '🔨'; text = g.done ? '施設をすべて建てた！' : Object.keys(g.lack).length ? `${NK.FAC[g.id].name}まで あと ${lackText(g.lack)}` : `${NK.FAC[g.id].name}を建てられる！`; }
      if (g.kind === 'cat') {
        icon = '🐱';
        const near = !g.lackFish || !g.lackShells ? 'パックを開けられる！' : `次のパックまで ${S.season ? `🐟${g.lackFish} か ` : ''}🐚${g.lackShells}`;
        text = (g.done ? '猫コンプリート！ ' : '') + `${near}<small>★5以上まで最大${g.pity5}枚・伝説まで最大${g.pityL}枚</small>`;
      }
      return `<button type="button" data-act="go" data-arg="${{ facility: 'build', cat: 'pack' }[g.kind]}"><i>${icon}</i><span>${text}</span>${bar(g.rate, g.rate >= 1 ? 'full' : '')}</button>`;
    }).join('')}</section>`;
  }

  // 目標：祭りまでの日数・いまの評価・次のランクまで
  function goalBox(S) {
    const g = E.goal(S);
    return `<button type="button" class="goal" data-act="go" data-arg="rankinfo" aria-label="目標。押すと評価のくわしい説明"><span>🎆 祭りまで <b>${g.days ? `あと${g.days}日` : '今夜！'}</b></span><span>いまの評価 <b data-k="score">${g.score.toLocaleString()}</b></span>${bar(g.rate, g.next ? '' : 'full')}<small>${g.next ? `いまランク${g.rank}・${g.next}まで あと${g.lack.toLocaleString()}` : 'ランクSS！最高ランク'}</small></button>`;
  }
  // 次にやること：1つだけ。押すとその操作へ進む
  function hintBox(S) {
    const h = E.hint(S), f = h.id && NK.FAC[h.id].name;
    const [text, act, arg] = {
      start: ['「シーズンを始める」で30日の島づくりへ', 'party'],
      build: [`${f}が建てられます`, 'go', 'build'],
      packShell: ['きらめき貝で出会いパックが開けられます', 'go', 'pack'],
      packFish: ['さかなで出会いパックが開けられます', 'go', 'pack'],
      serviceNext: [`次の接客は人気×${h.mul}。いま接客がお得です`, 'service'],
      exploreNext: [`次の探索は素材×${h.mul}。いま探索がお得です`, 'explore'],
      request: ['依頼に合う猫がいます。接客で🐚をもらおう', 'service'],
      service: ['接客で人気を集めて、評価を上げよう', 'service'],
      explore: [`探索で「${f}」の素材を集めよう`, 'explore'],
      fish: [`漁で「${f}」の費用を集めよう`, 'fish'],
      evening: ['夜の漁でもうひと稼ぎ。眠れば次の日へ', 'night'],
      sleep: ['今日はおしまい。眠って次の日へ', 'sleep'],
      festival: ['いよいよ島びらき祭！ 結果を見よう', 'sleep'],
    }[h.kind];
    return btn(act, `<i>💡</i><span><small>次にやること</small>${text}</span><b>›</b>`, { cls: 'hint', arg });
  }

  // 結果のあとに毎回見せる「次に買えるものまで」。ホームの「あと少し」と同じ計算
  function near(S) {
    if (!E.seasonLive(S)) return '';
    return `<div class="near" aria-label="次に買えるものまで">${E.goals(S).filter(g => g.kind !== 'rank' && !(g.kind === 'facility' && g.done)).map(g => {
      const f = g.kind === 'facility', ok = f ? !Object.keys(g.lack).length : !g.lackFish || !g.lackShells;
      return `<div><span>${f ? '🔨 ' + NK.FAC[g.id].name : '🎁 パック'}</span>${bar(g.rate, g.rate >= 1 ? 'full' : '')}<b>${ok ? (f ? '建てられる！' : '開けられる！') : 'あと ' + (f ? lackText(g.lack) : `🐟${g.lackFish} か 🐚${g.lackShells}`)}</b></div>`;
    }).join('')}</div>`;
  }

  // 施設を島のどこに置くか（左%, 下%）。GPT背景（昼・夕・夜で共通の構図）の草地と砂浜に合わせた位置
  const SPOT = { pier: [11, 14], market: [25, 24], lighthouse: [90, 34], hammock: [77, 22], cafe: [38, 40], onsen: [62, 40], watchtower: [27, 56], cave: [46, 62], balloon: [66, 62] };
  // 開拓の証：一度そろえたセット（ずっと有効）
  const proofs = S => { const l = NK.SETS.filter(t => S.meta.sets[t.id]); return l.length ? `<div class="proof" aria-label="開拓の証">🎖️${l.map(t => `<span>${t.name.replace('セット', '')}</span>`).join('')}</div>` : ''; };
  function scene(S) {
    const s = S.season, bg = s.ap >= 2 ? 'bg_day' : s.ap === 1 ? 'bg_sunset' : 'bg_night';
    return A.bg(bg) + s.facilities.map(id => `<span class="spot" style="left:${SPOT[id][0]}%;bottom:${SPOT[id][1]}%" title="${NK.FAC[id].name}">${A.facility(id)}</span>`).join('')
      + s.party.map((id, i) => `<span class="walk w${i}">${A.cat(id)}</span>`).join('') + proofs(S);
  }
  const sceneKey = S => { const s = S.season; return [Object.keys(S.meta.sets), Math.min(2, s.ap), s.facilities, s.party].join('|'); };

  function home(S) {
    const s = S.season, t = E.today(s), hit = E.matches(S).length > 0, b = s.buff, last = s.day >= K.season.days;
    const chips = [];
    if (b.exploreNext > 1) chips.push('次の探索 ×' + b.exploreNext);
    if (b.serviceNext > 1) chips.push('次の接客 ×' + b.serviceNext);
    if (b.nightMul > 1) chips.push('次の夜の漁 ×' + b.nightMul);
    if (b.buildOff) chips.push('次の建築 ' + pct(b.buildOff, 0) + '引き');
    if (S.meta.legendUp) chips.push('次のパック 伝説' + pct(NK.Gacha.rates(S.meta).L));
    const play = s.party.some(id => S.meta.cats[id].love < K.play.max);
    const a = (act, icon, name, note, off) => btn(act, `<i>${icon}</i><b>${name}</b><small>${note}</small>`, { cls: 'act ' + act, off });
    return `${goalBox(S)}<section class="day"><div><b>${s.day}</b><small>/${K.season.days}日</small>${s.daily ? '<em class="tag">今日の島</em>' : ''}</div>
<div class="ap" aria-label="行動ポイント 残り${s.ap}">${Array.from({ length: Math.max(K.season.ap, s.ap) }, (_, i) => `<i class="${i < s.ap ? 'on' : ''}"></i>`).join('')}</div>
<div class="wx">${t.weather.icon} ${t.weather.name}<small>${t.weather.desc}</small></div></section>
<p class="cus${hit ? ' hit' : ''}">${t.customer.icon} ${t.customer.special ? '<em class="sp">特別</em>' : ''}${t.customer.name}の依頼：<b>「${t.customer.tag}」の猫</b>${hit ? '<em>編成中！</em>' : ''}</p>
<section class="scene" id="scene"></section>
${chips.length ? `<div class="chipbox"><div class="chips">${chips.map(c => `<span>${c}</span>`).join('')}</div></div>` : ''}
<div class="jack">🌊 伝説の魚群 <b>${s.jackpot.toLocaleString()}</b><small>大発見で放出</small></div>
${hintBox(S)}
${s.ap > 0 ? `<section class="acts">${a('fish', '🎣', '漁', 'さかなが手に入る')}${a('explore', '🧭', '探索', '素材が手に入る')}${a('service', '🍵', '接客', '人気が上がる')}${a('openbuild', '🔨', '建築', '施設を建てて島を強く')}${a('play', '🧶', '猫と遊ぶ', play ? '好感度UPで特技が強く' : '全員MAX', !play)}</section>`
      : `<section class="acts night"><p>${last ? 'いよいよ島びらき祭。' : '日が暮れた。夜はどうする？'}</p>${btn('night', '<i>🌙</i><b>夜の漁</b><small>' + (s.nightDone ? '今夜はもう出た' : 'さかなを増やす賭け') + '</small>', { cls: 'act nightb', off: s.nightDone })}${btn('sleep', last ? '<i>🎆</i><b>島びらき祭へ</b><small>結果発表</small>' : '<i>💤</i><b>眠る</b><small>次の日へ</small>', { cls: 'act sleep' })}</section>`}
${goals(S)}`;
  }

  function title(S, now) {
    const m = S.meta, d = NK.RNG.dateKey(now), nb = m.nextBonus, own = Object.keys(m.cats).length;
    const bonus = [nb.fish + m.stashFish ? `🐟+${nb.fish + m.stashFish}` : '', nb.shells ? `🐚+${nb.shells}` : ''].filter(Boolean).join(' ');
    return `<section class="title"><div class="hero">${A.bg('bg_day')}<h1>ねこじま<br>開拓記</h1>${m.party.map((id, i) => `<span class="walk w${i}">${A.cat(id)}</span>`).join('')}${proofs(S)}</div>
<p class="lead">無人島に流れ着いた猫たちと、島をひらこう。<br>30日後は「島びらき祭」。</p>
${bonus ? `<p class="bonus">次のシーズンの初期ボーナス <b>${bonus}</b></p>` : ''}
${hintBox(S)}
${btn('party', 'シーズンを始める', { cls: 'btn big' })}
${btn('party', `今日の島 <small>${d.slice(5).replace('-', '/')}・天気と客が全員共通${m.dailyDone >= d ? '（報酬は受け取り済み）' : `・完走で🐚${K.dailyShells}`}</small>`, { cls: 'btn sub', arg: 'daily' })}
<dl class="stats"><div><dt>猫</dt><dd>${own}/${NK.CATS.length}</dd></div><div><dt>最高評価</dt><dd>${m.stats.bestScore.toLocaleString()}</dd></div><div><dt>シーズン</dt><dd>${m.stats.seasons}</dd></div><div><dt>二周目</dt><dd>${m.rebirth ? '解放' : `A以上 ${Math.min(m.aCount, K.rebirth.need)}/${K.rebirth.need}`}</dd></div></dl>
${goals(S)}${startShop(S)}</section>`;
  }
  function startShop(S) {
    const m = S.meta;
    return `<details class="panel"><summary>初期施設（島ポイント ${m.points}）</summary><p class="note">${K.startFacilityCost}ポイントで解放。解放した施設から1つを、最初から建てて始められます。</p>
<div class="shop">${NK.FACILITIES.map(f => { const has = m.startFacilities.includes(f.id), on = m.startPick === f.id; return btn(has ? 'pickstart' : 'unlockstart', `${A.facility(f.id)}<b>${f.name}</b><small>${on ? '使う' : has ? '選ぶ' : K.startFacilityCost + 'pt'}</small>`, { cls: 'shopi' + (on ? ' on' : ''), arg: f.id, off: !has && m.points < K.startFacilityCost }); }).join('')}</div></details>`;
  }

  const order = { L: 0, 5: 1, 4: 2, 3: 3 };
  const catCell = (S, id, act, on) => {
    const own = S.meta.cats[id], c = NK.CAT[id];
    return `<button type="button" class="cell${on ? ' on' : ''}" data-act="${act}" data-arg="${id}" aria-pressed="${!!on}">${A.cat(id, { dark: !own })}<span class="cname">${own ? c.name : '？？？'}</span><span class="rl ${NK.RARE[c.rare].css}">${NK.RARE[c.rare].label}</span>${own ? awake(own) : ''}</button>`;
  };
  function party(S, sel, daily) {
    const ids = NK.CATS.filter(c => S.meta.cats[c.id]).sort((a, b) => order[a.rare] - order[b.rare]).map(c => c.id), n = K.season.partySize;
    const set = sel.includes('shimanonushi') && sel.includes('uminonushi');
    return `<h2>${daily ? '今日の島へ' : ''}連れていく猫を${n}匹えらぶ</h2>
<ul class="sel">${sel.map(id => `<li><b>${NK.CAT[id].name}</b>「${NK.CAT[id].tag}」${NK.CAT[id].desc}</li>`).join('') || '<li>まだ選んでいません</li>'}${set ? '<li class="setfx">セット効果「島と海の守り」全効果さらに+20%</li>' : ''}</ul>
<div class="grid">${ids.map(id => catCell(S, id, 'pick', sel.includes(id))).join('')}</div>
<div class="foot">${btn('go', 'もどる', { cls: 'btn sub', arg: 'home' })}${btn('start', `出発する（${sel.length}/${n}）`, { off: sel.length !== n })}</div>`;
  }

  function pack(S) {
    const m = S.meta, p = { ...K.pack, ...E.packPrice(S) }, r = NK.Gacha.rates(m), live = E.seasonLive(S), own = Object.keys(m.cats).length, first = E.firstSeason(S), lack = (n, icon) => n > 0 ? `・<b>あと${icon}${n}</b>` : '';
    return `<h2>出会いパック</h2><div class="packart" aria-hidden="true">🎁<span>5枚入り</span></div>
<div class="foot col">${btn('buy', `🐟 ${p.fish} で開ける<small>${live ? 'もっている数 ' + S.season.fish + lack(p.fish - S.season.fish, '🐟') : 'シーズン中だけ使えます'}</small>`, { arg: 'fish', off: !live || S.season.fish < p.fish })}${btn('buy', `🐚 ${p.shells} で開ける<small>もっている数 ${m.shells}${lack(p.shells - m.shells, '🐚')}${first || m.stats.packs ? '' : `・はじめての1回だけの値段（次から${K.pack.shells}）`}</small>`, { arg: 'shells', off: m.shells < p.shells })}</div>${first ? `<p class="bonus">🔰 <b>初回シーズンだけの特別価格</b><br>2シーズン目からは 🐟${K.pack.fish}・🐚${K.pack.shells}</p>` : ''}
<div class="pity"><div><small>★5以上の確定まで</small><b>あと${p.pity5 - m.gacha.since5}枚</b>${bar(m.gacha.since5 / p.pity5)}</div><div><small>伝説の確定まで</small><b>あと${p.pityL - m.gacha.sinceL}枚</b>${bar(m.gacha.sinceL / p.pityL)}</div></div>
<section class="panel"><h3>1枚ごとの出現確率</h3><table id="rates"><tr><th>★3 通常</th><td>${pct(r[3])}</td><td>16匹</td></tr><tr><th>★4 レア</th><td>${pct(r[4])}</td><td>12匹</td></tr><tr><th>★5 大発見</th><td>${pct(r[5])}</td><td>6匹</td></tr><tr><th>伝説</th><td>${pct(r.L)}</td><td>2匹</td></tr></table>
${m.legendUp ? '<p class="note"><b>次の1パックだけ、イベントの効果で伝説の確率が上がっています</b>（その分★3が下がります）。</p>' : ''}
<ul class="note"><li>同じレアリティの中では、どの猫も同じ確率です。</li><li>天井：★5以上が29枚続けて出なければ、30枚目は★5以上が確定（★5 ${pct(r[5] / (r[5] + r.L))}・伝説 ${pct(r.L / (r[5] + r.L))}）。</li><li>伝説が49枚続けて出なければ、50枚目は伝説が確定。まだ出会っていない伝説を優先します。</li><li>天井までの枚数はシーズンをまたいで引き継ぎます。伝説が出ると両方、★5が出ると★5側だけ数え直しです。</li><li>同じ猫は覚醒レベル+1（上限5、特技の効果+20%ずつ。嵐の軽減は伸びがゆるやか）。上限のあとは島ポイントになります（★3 ${p.dupePoints[3]}・★4 ${p.dupePoints[4]}・★5 ${p.dupePoints[5]}・伝説 ${p.dupePoints.L}）。</li></ul>
<p class="note">出会った猫 ${own}/${NK.CATS.length}・開けたパック ${m.stats.packs}</p></section>`;
  }

  function zukan(S, tab) {
    const m = S.meta, tabs = [['cat', '猫', Object.keys(m.cats).length + '/36'], ['event', 'イベント', Object.keys(m.events).length + '/40'], ['fac', '施設', Object.keys(m.facilities).length + '/9'], ['title', '称号', m.titles.length + '/' + NK.TITLES.length]];
    let body = '';
    if (tab === 'cat') body = ['L', '5', '4', '3'].map(r => `<h3 class="rh ${NK.RARE[r].css}">${NK.RARE[r].label}</h3><div class="grid">${NK.CATS.filter(c => c.rare === r).map(c => catCell(S, c.id, 'cat')).join('')}</div>`).join('');
    if (tab === 'event') body = `<ol class="list">${NK.EVENTS.map(e => `<li class="${m.events[e.id] ? '' : 'un'}"><span>${e.id}</span>${m.events[e.id] ? e.title : '？？？'}</li>`).join('')}</ol>`;
    if (tab === 'fac') body = '<p class="note">セットを一度そろえると「開拓の証」になり、次のシーズンからもずっと効果が続きます。</p>' + NK.SETS.map(t => `<h3>${t.name}<small>${t.desc}</small>${m.sets[t.id] ? '<em class="cert">🎖️開拓の証・ずっと有効</em>' : '<em class="cert off">まだそろえていない</em>'}</h3><div class="shop">${NK.FACILITIES.filter(f => f.set === t.id).map(f => `<div class="shopi">${A.facility(f.id, !m.facilities[f.id])}<b>${m.facilities[f.id] ? f.name : '？？？'}</b></div>`).join('')}</div>`).join('');
    if (tab === 'title') body = `<ul class="list">${NK.TITLES.map(t => `<li class="${m.titles.includes(t.id) ? '' : 'un'}"><span>${m.titles.includes(t.id) ? '🏅' : '・'}</span><div>${m.titles.includes(t.id) ? t.name : '？？？'}<small>${t.desc}</small></div></li>`).join('')}</ul>`;
    return `<h2>図鑑</h2><div class="tabs">${tabs.map(([id, n, c]) => `<button type="button" data-act="tab" data-arg="${id}" aria-pressed="${tab === id}">${n}<small>${c}</small></button>`).join('')}</div>${body}`;
  }
  function catSheet(S, id) {
    const c = NK.CAT[id], own = S.meta.cats[id], r = NK.RARE[c.rare];
    if (!own) return `<div class="big">${A.cat(id, { dark: true })}</div><h2>？？？</h2><p class="center">まだ出会っていない ${r.label} の猫です。</p>${btn('close', '閉じる')}`;
    const k = E.catPower(S.meta, id, [id]), g = E.nightGrow(k), f = c.fx;
    const now = f.kaze ? `行動+1の日に さかな+${Math.round(K.kaze.fish * (k - 1))}` : f.storm ? `嵐率 ×${(1 - f.storm * g).toFixed(3)}` : f.guard ? `嵐で失う割合 ${pct(K.night.half, 0)} → ${pct(K.night.half * (1 - f.guard * g))}` : f.jackpot ? `魚群の積立 ×${k.toFixed(2)}` : f.rareUp ? `レア強化の確率 ${pct(K.rareUpgrade.rate, 0)} → ${pct(K.rareUpgrade.rate * k)}` : '×' + k.toFixed(2);
    return `<div class="big">${A.cat(id)}</div><h2>${c.name} <span class="rl ${r.css}">${r.label}</span></h2><p class="center">特技「${c.tag}」 <b>${c.desc}</b></p>
<dl class="kv"><dt>覚醒</dt><dd>${'🎀'.repeat(own.awake)}${'・'.repeat(K.awake.max - own.awake)} ${own.awake}/${K.awake.max}</dd><dt>好感度</dt><dd>${bar(own.love / K.play.max)} ${own.love}/${K.play.max}</dd><dt>なかよしスキル</dt><dd>${own.love >= K.play.max ? '解放中' : '好感度MAXで解放'}（${f.kaze ? 'もらえるさかなが増える' : f.storm || f.guard ? '嵐の軽減が強くなる' : '特技の効果 ×' + K.play.maxSkill}）</dd><dt>いまの特技の強さ</dt><dd>${now}</dd></dl>${btn('close', '閉じる')}`;
  }

  function build(S) {
    const s = S.season, live = E.seasonLive(S), can = E.canAct(S);
    return `<h2>建築</h2><p class="note">${live ? `島レベル ${E.level(s)}・建てると行動ポイントを1使います${E.firstSeason(S) && s.facilities.length < K.first.facility.length ? `<br>🔰 初回シーズンは、${K.first.facility.length}つ目まで割引` : ''}` : 'シーズン中に建てられます。施設はシーズンごとに建て直しですが、一度そろえたセットの効果は残ります。'}</p>${NK.SETS.map(t => {
      const fs = NK.FACILITIES.filter(f => f.set === t.id), n = live ? fs.filter(f => s.facilities.includes(f.id)).length : 0;
      return `<section class="panel set${S.meta.sets[t.id] ? ' done' : ''}"><h3>${t.name} ${n}/3<small>${S.meta.sets[t.id] ? `${t.desc}（発動中）` : `そろうと ${t.desc}`}</small>${S.meta.sets[t.id] ? '<em class="cert">🎖️開拓の証・ずっと有効</em>' : ''}</h3>${fs.map(f => {
        const has = live && s.facilities.includes(f.id), cost = live && !has ? E.buildCost(S, f.id) : null;
        return `<div class="frow">${A.facility(f.id)}<div><b>${f.name}</b><small>${f.desc}</small>${cost ? `<span class="cost">${Object.keys(cost).map(k => `<i class="${s[k] < cost[k] ? 'lack' : ''}">${ICON[k]}${cost[k]}</i>`).join('')}</span>${E.affordable(S, cost) ? '' : `<small class="lack">あと ${lackText(E.shortage(S, cost))}</small>`}` : ''}</div>${has ? '<em class="ok">完成</em>' : live ? btn('build', '建てる', { cls: 'btn small', arg: f.id, off: !can || !E.affordable(S, cost) }) : ''}</div>`;
      }).join('')}</section>`;
    }).join('')}${live && s.upgrades.length ? `<section class="panel"><h3>今シーズンの強化</h3><ul class="list">${s.upgrades.map(id => `<li><span>${NK.UP[id].icon}</span><div>${NK.UP[id].name}<small>${NK.UP[id].desc}</small></div></li>`).join('')}</ul></section>` : ''}`;
  }

  function settings(S) {
    const sw = (k, t, d) => `<button type="button" class="switch" role="switch" aria-checked="${S.settings[k]}" data-act="toggle" data-arg="${k}"><span>${t}<small>${d}</small></span><i></i></button>`;
    return `<h2>設定</h2><section class="panel">${sw('sound', '効果音', '結果やタップの音。画面右上のボタンでも切り替えられます')}<p class="note"><span id="sndstate" role="status"></span></p>${btn('soundtest', '音をためす', { cls: 'btn sub', off: !S.settings.sound })}<p class="note">聞こえないときは、端末の音量を上げてください。オンの間は、ほかのアプリの音楽が止まることがあります。</p>${sw('calm', '演出をひかえめに', '光とゆれ・振動を止め、紙吹雪を減らします')}</section>
<section class="panel"><h3>遊びかた</h3><ul class="note"><li>1シーズンは30日、1日に3回行動できます。</li><li>漁でさかな、探索で素材、接客で人気。施設を3つそろえるとセット効果が出て、「開拓の証」として次のシーズンからも続きます。</li><li>漁は、黄色のところで止めるとさかなが少しふえます。外しても減りません。</li><li>演出は、画面をタップするととばせます。</li><li>5日ごとに島の強化を1つ選びます。</li><li>夜の漁は、嵐にあうとその夜の分が半分に。いつでも持ち帰れます。</li><li>猫・図鑑・称号・島ポイント・きらめき貝は次のシーズンに残ります。</li><li>遊んでいない間も猫が魚をとります（最大${K.idle.capHours}時間分）。</li></ul>${btn('replay', 'はじめての案内をもう一度見る', { cls: 'btn sub' })}${btn('go', '評価と確率を見る', { cls: 'btn sub', arg: 'rankinfo' })}</section>
<section class="panel"><h3>セーブ</h3><p class="note">この端末のブラウザに自動で保存されます。ブラウザのデータを消すと、セーブも消えます。</p>${btn('reset', 'はじめからやり直す', { cls: 'btn danger' })}</section>`;
  }
  function rankInfo(S) {
    const r = E.rates(S), q = K.rank, n = K.night;
    return `<h2>評価と確率</h2><p class="note">評価 = 人気 + 島レベル×${q.levelPoint} + 島びらき評価</p><table><tr><th>SS</th><td>${q.SS}以上</td></tr><tr><th>S</th><td>${q.S}以上</td></tr><tr><th>A</th><td>${q.A}以上</td></tr><tr><th>B</th><td>${q.B}以上</td></tr><tr><th>C</th><td>${q.B}未満</td></tr></table>
<h3>行動の結果</h3><table><tr><th>通常</th><td>${pct(r.normal)}</td></tr><tr><th>レア</th><td>${pct(r.rare)}</td></tr><tr><th>大発見</th><td>${pct(r.big)}</td></tr><tr><th>伝説</th><td>${pct(r.legend)}</td></tr></table>
${E.firstSeason(S) ? `<p class="note">🔰 初回シーズンだけ：${K.first.luckDays}日目まで大発見率+${pct(K.first.luck, 0)}。パック・建築・大発見が${K.first.drought}回の行動で1つも無ければ、次の漁・探索・接客は大発見以上になります。</p>` : ''}<p class="note">漁のタイミングは、黄色のまん中でさかな×${K.cast.perfect}、そのまわりで×${K.cast.good}。結果の確率は変わりません。</p><h3>夜の漁の嵐</h3><table>${n.storm.slice(0, E.nightMax(S)).map((_, i) => `<tr><th>×${n.mult[i]} → ×${n.mult[i + 1]}</th><td>${pct(E.stormRate(S, i))}</td></tr>`).join('')}</table><p class="note">いまの編成・施設・強化を反映した値です。イベントの好結果は基本${pct(K.event.good, 0)}（一部のイベントは別の値）、連鎖は1回ごとに基本${pct(K.chain.base, 0)}、レア強化は1枠ごとに${pct(E.rareRate(S))}、嵐で失うのは蓄積の${pct(E.lossRate(S))}。</p>${btn('close', '閉じる')}`;
  }

  function result(S) {
    const s = S.season, r = s.result, bonus = `🐟+${r.next.fish} 🐚+${r.next.shells}`;
    const need = r.rank === 'SS' ? '' : { S: `SSまで あと${K.rank.SS - r.score}`, A: `Sまで あと${K.rank.S - r.score}`, B: `Aまで あと${K.rank.A - r.score}`, C: `Bまで あと${K.rank.B - r.score}` }[r.rank];
    return `<section class="result rank${r.rank}${r.special ? ' special' : ''}"><p class="fes">🎆 島びらき祭 🎆</p>${r.special ? `<div class="nushi">${A.cat('shimanonushi')}<p>しまのぬしが祭りの中央に座ると、島じゅうの灯りがいっせいにともった。</p></div>` : ''}
<div class="rank"><small>ランク</small><b>${r.rank}</b></div><p class="score">評価 <b>${r.score.toLocaleString()}</b>${r.best ? '<em>自己ベスト！</em>' : ''}${need ? `<small>${need}</small>` : ''}</p>
<dl class="kv"><dt>人気</dt><dd>${r.pop.toLocaleString()}</dd><dt>島レベル</dt><dd>${r.level}（施設${r.facilities}・セット${r.sets}）</dd>${r.fest ? `<dt>島びらき評価</dt><dd>+${r.fest}</dd>` : ''}<dt>大発見・伝説</dt><dd>${r.count.big}回・${r.count.legend}回</dd><dt>島ポイント</dt><dd>+${r.points}</dd>${r.dailyShells ? `<dt>今日の島 報酬</dt><dd>🐚+${r.dailyShells}</dd>` : ''}</dl>
${r.rebirth ? `<p class="bonus"><b>二周目の島が解放された！</b><br>これからの獲得量がずっと+20%。新エリア「霧の向こうの小島」へ行けるようになります。</p>` : ''}
${r.titles.length ? `<p class="bonus">称号を獲得<br>${r.titles.map(id => `<b>🏅${NK.TITLES.find(t => t.id === id).name}</b>`).join('<br>')}</p>` : ''}
<div class="share">${btn('share', 'Xにポスト', { cls: 'btn dark' })}${btn('copy', '文をコピー', { cls: 'btn sub' })}</div>
<section class="panel next"><h3>次のシーズン</h3><p>初期ボーナス <b>${bonus}</b></p>${r.teaser ? `<div class="tease">${A.cat(r.teaser, { dark: true })}<p>まだ出会っていない <b>${NK.RARE[NK.CAT[r.teaser].rare].label}</b> の猫がいる。得意なのは<b>「${NK.CAT[r.teaser].tag}」</b>らしい。<small>★5以上まで最大${K.pack.pity5 - S.meta.gacha.since5}枚・伝説まで最大${K.pack.pityL - S.meta.gacha.sinceL}枚</small></p></div>` : '<p>36匹すべてと出会いました！</p>'}</section>
${btn('closeseason', '次のシーズンへ', { cls: 'btn big' })}</section>`;
  }
  function shareText(S) {
    const r = S.season.result;
    return `ねこじま開拓記${r.daily ? `「今日の島」${r.daily.slice(5).replace('-', '/')}` : ''}で、島びらき祭ランク${r.rank}！ 評価${r.score}・島レベル${r.level}・出会った猫${Object.keys(S.meta.cats).length}/36 #ねこじま開拓記`;
  }

  /* ---- 重ねて出す画面 ---- */
  function guide(S, n, replay) {
    const q = K.rank, P = [
      ['30日後の「島びらき祭」をめざそう', `<div class="gcats">${['maru', 'sora', 'mugi'].map(id => A.cat(id)).join('')}</div>`, '猫たちと無人島を育てるゲームです。<b>30日</b>で、どれだけにぎやかな島にできるかな？'],
      ['1日に3回、行動できる', `<div class="gdots"><i></i><i></i><i></i></div>`, '<b>漁</b>・<b>探索</b>・<b>接客</b>などから選びます。3回使うと日が暮れて、眠ると次の日です。'],
      ['集めて、建てて、猫を迎える', `<ul class="gflow"><li>🐟 さかな ＋ 🪵 素材 → <b>施設を建てる</b></li><li>🐟 さかな か 🐚 貝 → <b>新しい猫を迎える</b></li><li>🍵 接客 → <b>人気が上がる</b></li></ul>`, '施設と猫がふえるほど、もらえる量がふえていきます。'],
      ['祭りの評価でランクが決まる', `<div class="granks">${['C', 'B', 'A', 'S', 'SS'].map(r => `<span><b>${r}</b><small>${r === 'C' ? '〜' : q[r].toLocaleString()}</small></span>`).join('')}</div>`, '評価は<b>人気</b>と<b>島レベル</b>で上がります。迷ったら、画面の<b>💡次にやること</b>を見てください。'],
    ], last = n === P.length - 1, [h, art, text] = P[n];
    return `<p class="kicker">はじめての案内 ${n + 1}/${P.length}</p><h2>${h}</h2>${art}<p class="scenario">${text}</p>${btn(last ? 'guidestart' : 'guidenext', last ? (replay || S.season ? 'わかった！' : '島づくりを始める') : 'つぎへ')}
<div class="gfoot">${n ? btn('guideback', '‹ もどる', { cls: 'link' }) : '<span></span>'}${btn('toggle', S.settings.sound ? '🔊 音ON' : '🔇 音OFF', { cls: 'link', arg: 'sound' })}${last ? '<span></span>' : btn('guideskip', 'スキップ', { cls: 'link' })}</div>`;
  }
  const exploreSheet = S => `<h2>どこを探索する？</h2><div class="areas">${E.areas(S).map(a => a.open ? btn('goexplore', `<i>${a.icon}</i><b>${a.name}</b><small>${a.desc}</small>`, { cls: 'area', arg: a.id }) : `<div class="area un"><i>${a.icon}</i><b>？？？</b><small>あと${a.left}回の探索で発見</small></div>`).join('')}</div>${btn('close', 'やめる', { cls: 'btn sub' })}`;
  const playSheet = S => `<h2>だれと遊ぶ？</h2><div class="grid three">${S.season.party.map(id => { const l = S.meta.cats[id].love, max = l >= K.play.max; return `<button type="button" class="cell" data-act="goplay" data-arg="${id}"${max ? ' disabled' : ''}>${A.cat(id)}<span class="cname">${NK.CAT[id].name}</span>${bar(l / K.play.max)}<small>${max ? 'MAX' : l + '/' + K.play.max}</small></button>`; }).join('')}</div>${btn('close', 'やめる', { cls: 'btn sub' })}`;
  function event(S, id) {
    const e = NK.EVENT[id], cost = c => c ? Object.keys(c).map(k => k === 'mat' ? '素材' + c[k] : ICON[k] + c[k]).join(' ') : '';
    return `<p class="kicker">島のできごと ${id}/40</p><h2>${e.title}</h2><p class="scenario">${e.scene}</p><div class="choices">${e.choices.map((c, i) => btn('choose', `<b>${c.label}</b><small>${c.hint}${c.cost ? `<em>${cost(c.cost)} 使う</em>` : ''}</small>`, { cls: 'choice', arg: i, off: !E.canChoose(S, c) })).join('')}</div>`;
  }
  function upgrade(S, q) {
    const c = E.rerollCost(S);
    return `<p class="kicker">島の強化</p><h2>ひとつ選ぼう</h2><div class="choices">${q.choices.map(id => btn('upgrade', `<i>${NK.UP[id].icon}</i><b>${NK.UP[id].name}${NK.UP[id].rare ? '<em>レア</em>' : ''}</b><small>${NK.UP[id].desc}</small>`, { cls: 'choice up' + (NK.UP[id].rare ? ' rareup' : ''), arg: id })).join('')}</div>${btn('reroll', c ? `引き直す（🐚${c}／所持${S.meta.shells}）` : '引き直す（無料）', { cls: 'btn sub', off: S.meta.shells < c })}<p class="note center">レア強化は1枠ごとに${pct(E.rareRate(S))}</p>`;
  }
  function night(S, q) {
    const n = K.night, max = E.nightMax(S), v = E.nightValue(q), next = Math.round(q.base * n.mult[q.step + 1]), keep = Math.round(v * (1 - E.lossRate(S)));
    return `<p class="kicker">夜の漁</p><h2>もう一投、いく？</h2><div class="ladder">${n.mult.slice(0, max + 1).map((m, i) => `<span class="${i === q.step ? 'on' : i < q.step ? 'past' : ''}">×${m}</span>`).join('')}</div>
<p class="hold">いま <b>🐟${v}</b></p><p class="center odds">成功 ${pct(1 - E.stormRate(S, q.step), 0)} → 🐟${next}<br>嵐 ${pct(E.stormRate(S, q.step), 0)} → 🐟${keep}（そこで終わり）</p>
<div class="foot col">${btn('cast', '🎣 もう一投')}${btn('haul', `🐟${v} を持ち帰る`, { cls: 'btn sub' })}</div>`;
  }

  NK.Views = { near, SOUND, guide, top, nav, home, title, party, pack, zukan, catSheet, build, settings, rankInfo, result, shareText, scene, sceneKey, exploreSheet, playSheet, event, upgrade, night, amounts, btn, awake, RES, ICON, NAME };
})(globalThis.NK = globalThis.NK || {});

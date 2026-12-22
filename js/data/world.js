/* 施設・セット・3択強化・天気・客・探索エリア・称号 */
(function (NK) {
  // need は素材の配分（合計1）。fx は施設単体の小さな効果【仮】
  const F = (id, name, set, icon, need, fx, desc) => ({ id, name, set, icon, need, fx, desc });
  NK.FACILITIES = [
    F('pier', '桟橋', 'sea', '🛶', { wood: .7, stone: .3 }, { fish: .1 }, '漁 +10%'),
    F('lighthouse', '灯台', 'sea', '🗼', { stone: .8, cloth: .2 }, { nightBase: .1 }, '夜の漁の元手 +10%'),
    F('market', '魚市場', 'sea', '🐟', { wood: .5, cloth: .5 }, { fish: .1 }, '漁 +10%'),
    F('cafe', '猫カフェ', 'relax', '☕', { wood: .5, cloth: .5 }, { service: .1 }, '接客人気 +10%'),
    F('onsen', '温泉', 'relax', '♨️', { stone: .8, wood: .2 }, { service: .1 }, '接客人気 +10%'),
    F('hammock', 'ハンモック広場', 'relax', '🌴', { cloth: .7, wood: .3 }, { love: .2 }, '好感度上昇 +20%'),
    F('watchtower', '見張り台', 'quest', '🔭', { wood: .8, stone: .2 }, { explore: .1 }, '探索素材 +10%'),
    F('cave', '洞窟入口', 'quest', '🕳️', { stone: .8, wood: .2 }, { luck: .005 }, '大発見率 +0.5%'),
    F('balloon', '気球乗り場', 'quest', '🎈', { cloth: .8, wood: .2 }, { service: .1 }, '接客人気 +10%'),
  ];
  NK.FAC = Object.fromEntries(NK.FACILITIES.map(f => [f.id, f]));
  const b = NK.CONFIG.sets;
  NK.SETS = [
    { id: 'sea', name: '海セット', desc: '漁 +30%', fx: { fish: b.bonus } },
    { id: 'relax', name: 'くつろぎセット', desc: '好感度と人気 +30%', fx: { love: b.bonus, pop: b.bonus } },
    { id: 'quest', name: '探検セット', desc: '探索素材2倍', fx: {}, exploreDouble: true },
  ];

  NK.UPGRADES = [
    { id: 'net', icon: '🎣', name: '大きな網', desc: '漁 +20%', fx: { fish: .2 } },
    { id: 'bag', icon: '🎒', name: '丈夫なかばん', desc: '探索素材 +25%', fx: { explore: .25 } },
    { id: 'bell', icon: '🛎️', name: 'おもてなしの鈴', desc: '接客人気 +20%', fx: { service: .2 } },
    { id: 'plan', icon: '📐', name: '設計図', desc: '建築のさかな費用 -15%', fx: { build: .15 } },
    { id: 'saw', icon: '🪚', name: 'よく切れるのこぎり', desc: '建築素材の消費 -15%', fx: { mat: .15 } },
    { id: 'toy', icon: '🧶', name: '毛糸玉の山', desc: '好感度上昇 +40%', fx: { love: .4 } },
    { id: 'clover', icon: '🍀', name: '四つ葉のしおり', desc: '大発見率 +1.5%', fx: { luck: .015 } },
    { id: 'lantern', icon: '🏮', name: '夜釣りランタン', desc: '夜の漁の元手 +25%', fx: { nightBase: .25 } },
    { id: 'charm', icon: '🎐', name: '風鈴のお守り', desc: 'イベント好結果率 +15%', fx: { event: .15 } },
    { id: 'flag', icon: '🚩', name: '島の旗', desc: '人気 +12%', fx: { pop: .12 } },
    { id: 'link', icon: '⛓️', name: 'つながる宝箱', desc: '連鎖ドロップ率 1.4倍', fx: { chain: .4 } },
    { id: 'post', icon: '📮', name: '依頼ポスト', desc: '依頼報酬 +50%', fx: { request: .5 } },
    { id: 'clock', icon: '⏰', name: '早起き時計', desc: '行動ポイント +1（5日に1回）', fx: { ap: .2 } },
    { id: 'crate', icon: '📦', name: '補給の木箱', desc: 'すぐに 木材・石・布 +6ずつ', now: { wood: 6, stone: 6, cloth: 6 } },
    { id: 'feast', icon: '🍱', name: '大漁弁当', desc: 'すぐに さかな +180', now: { fish: 180 } },
  ];
  for (const u of NK.UPGRADES) u.rare = ['net', 'bell', 'clover', 'flag', 'clock'].includes(u.id); // レア強化
  NK.UP = Object.fromEntries(NK.UPGRADES.map(u => [u.id, u]));

  NK.WEATHER = [
    { id: 'sun', icon: '☀️', name: '晴れ', w: 34, desc: '接客 +20%', service: 1.2 },
    { id: 'cloud', icon: '☁️', name: 'くもり', w: 22, desc: '影響なし' },
    { id: 'rain', icon: '🌧️', name: '雨', w: 16, desc: '漁 +20%・接客 -20%', fish: 1.2, service: .8 },
    { id: 'wind', icon: '🍃', name: '追い風', w: 16, desc: '探索 +20%', explore: 1.2 },
    { id: 'star', icon: '🌌', name: '星空予報', w: 12, desc: '夜の漁 +30%', night: 1.3 },
  ];
  NK.WX = Object.fromEntries(NK.WEATHER.map(w => [w.id, w]));

  NK.CUSTOMERS = [
    { id: 'angler', icon: '🎣', name: '釣り好きのおじさん', tag: '漁' },
    { id: 'hiker', icon: '🥾', name: '山歩きの学生', tag: '探索' },
    { id: 'family', icon: '👨‍👩‍👧', name: '家族連れ', tag: '接客' },
    { id: 'poet', icon: '🖋️', name: '猫好きの詩人', tag: '好感度' },
    { id: 'napper', icon: '😴', name: '休みに来た会社員', tag: '放置' },
    { id: 'gambler', icon: '🎲', name: '運試しの旅人', tag: '幸運' },
    { id: 'carpenter', icon: '🔨', name: '引退した大工', tag: '建築' },
    { id: 'astronomer', icon: '🔭', name: '夜更かしの天文家', tag: '夜漁' },
  ];
  // 特別枠：さくらを所持しているときだけ混ざる
  NK.SPECIAL_CUSTOMER = { id: 'courier', icon: '📮', name: '旅の配達人', tag: '依頼', special: true };
  NK.CUS = Object.fromEntries([...NK.CUSTOMERS, NK.SPECIAL_CUSTOMER].map(c => [c.id, c]));

  // at: そのシーズンの探索回数がこれに達すると発見
  NK.AREAS = [
    { id: 'beach', icon: '🏖️', name: '白い砂浜', at: 0, mix: { wood: .4, cloth: .4, stone: .2 }, desc: '木材と布' },
    { id: 'forest', icon: '🌲', name: 'こもれびの森', at: 2, mix: { wood: .8, cloth: .2 }, desc: '木材が多い' },
    { id: 'rock', icon: '🪨', name: 'ごつごつ岩場', at: 5, mix: { stone: .8, wood: .2 }, desc: '石が多い' },
    { id: 'hill', icon: '🌾', name: '風の高台', at: 9, mix: { cloth: .8, stone: .2 }, desc: '布が多い' },
    { id: 'grotto', icon: '✨', name: '光る入り江', at: 14, mix: { wood: .34, stone: .33, cloth: .33 }, shell: .2, desc: '20%できらめき貝' },
    { id: 'mist', icon: '🌫️', name: '霧の向こうの小島', at: 6, rebirth: true, mix: { wood: .34, stone: .33, cloth: .33 }, mult: 1.4, shell: .25, desc: '素材1.4倍・25%できらめき貝' },
  ];
  NK.AREA = Object.fromEntries(NK.AREAS.map(a => [a.id, a]));

  const owned = m => Object.keys(m.cats).length;
  NK.TITLES = [
    { id: 'first', name: 'はじめての島びらき', desc: '島びらき祭を1回迎える', ok: m => m.stats.seasons >= 1 },
    { id: 'rankA', name: '人気の島主', desc: 'ランクA以上', ok: m => m.ranks.A + m.ranks.S + m.ranks.SS >= 1 },
    { id: 'rankS', name: 'にゃんと最高の島', desc: 'ランクS以上', ok: m => m.ranks.S + m.ranks.SS >= 1 },
    { id: 'sets', name: '島の建築家', desc: '1シーズンで施設9種をすべて建てる', ok: (m, r) => r && r.facilities >= 9 },
    { id: 'night', name: '嵐を越えし者', desc: '夜の漁で×5以上を持ち帰る', ok: m => m.stats.bestNight >= 5 },
    { id: 'jackpot', name: '伝説の魚群を見た', desc: '「伝説の魚群」を放出させる', ok: m => m.stats.jackpots >= 1 },
    { id: 'cats18', name: '猫だまりの主', desc: '猫18匹と出会う', ok: m => owned(m) >= 18 },
    { id: 'cats36', name: 'ねこじまコンプリート', desc: '猫36匹すべてと出会う', ok: m => owned(m) >= 36 },
    { id: 'events', name: '島の語り部', desc: 'イベント40枚をすべて見る', ok: m => Object.keys(m.events).length >= 40 },
    { id: 'legends', name: '島と海の守り', desc: '伝説の猫2匹と出会う', ok: m => m.cats.shimanonushi && m.cats.uminonushi },
    { id: 'rebirth', name: '二周目の島主', desc: '二周目の島を解放する', ok: m => m.rebirth > 0 },
  ];
})(globalThis.NK = globalThis.NK || {});

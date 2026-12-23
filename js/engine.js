/* ゲームの進行。画面にも時計にも触らない（検証スクリプトからそのまま動かせる）。
   S = { v, meta:永続, season:今のシーズン|null, settings, time } */
(function (NK) {
  const K = NK.CONFIG, R = NK.RNG, MATS = ['wood', 'stone', 'cloth'];
  const has = (a, x) => a.includes(x);

  function newState(now, seed) {
    seed = seed || R.randomSeed();
    const cats = {};
    for (const id of K.starters) cats[id] = { awake: 0, love: 0 };
    return {
      v: NK.SAVE_VERSION,
      meta: {
        cats, party: K.starters.slice(), shells: K.start.firstShells, points: 0, rebirth: 0, aCount: 0,
        gacha: { since5: 0, sinceL: 0 }, legendUp: 0, packRng: R.hash('pack-' + seed), pendingPack: null,
        events: {}, facilities: {}, sets: {}, startFacilities: [], startPick: null, titles: [], guided: false, dailyDone: '',
        ranks: { SS: 0, S: 0, A: 0, B: 0, C: 0 }, nextBonus: { fish: 0, shells: 0 }, stashFish: 0,
        stats: { packs: 0, seasons: 0, bestScore: 0, bestNight: 0, jackpots: 0, casts: 0, perfects: 0 },
      },
      season: null,
      settings: { sound: true, calm: false },
      time: { lastSeen: now, pendingMs: 0 },
    };
  }

  /* ---- 効果の集計 ---- */
  function catPower(meta, id, party) {
    const own = meta.cats[id];
    const set = has(party, 'shimanonushi') && has(party, 'uminonushi') ? 1 + K.legendSet : 1;
    return (1 + K.awake.step * own.awake) * (own.love >= K.play.max ? K.play.maxSkill : 1) * set;
  }
  const nightGrow = k => 1 + K.night.grow * (k - 1);
  function mods(S) {
    const m = { fish: 0, explore: 0, service: 0, pop: 0, build: 0, mat: 0, love: 0, idle: 0, luck: 0, event: 0, nightBase: 0, storm: 1, guard: 0, jackpot: 1, rareUp: 1, kaze: 0, ap: 0, chain: 0, request: 0, allres: 0, exploreMul: 1, flags: {} };
    const add = (fx, k) => { for (const key in fx) m[key] += fx[key] * k; };
    const s = S.season, party = s ? s.party : S.meta.party;
    for (const id of party) {
      const { storm, guard, jackpot, rareUp, kaze, ...fx } = NK.CAT[id].fx, k = catPower(S.meta, id, party);
      add(fx, k);
      if (storm) m.storm *= 1 - storm * nightGrow(k); // 嵐率は相対で下げ、重ねがけは乗算
      if (guard) m.guard = guard * nightGrow(k);
      if (jackpot) m.jackpot = k;
      if (rareUp) m.rareUp = k;
      if (kaze) m.kaze = k; // 頻度は固定。育った分（k-1）は行動+1の日のさかなになる
      for (const f of NK.CAT[id].flags) m.flags[f] = true;
    }
    for (const t of NK.SETS) if (S.meta.sets[t.id]) { add(t.fx, 1); if (t.exploreDouble) m.exploreMul *= 1 + K.sets.exploreBonus; } // 開拓の証
    if (s) {
      for (const id of s.facilities) add(NK.FAC[id].fx, 1);
      for (const id of s.upgrades) if (NK.UP[id].fx) add(NK.UP[id].fx, 1);
      m.service += s.staff;
    }
    m.world = 1 + (S.meta.rebirth ? K.rebirth.bonus : 0);
    m.res = (1 + m.allres) * m.world; // 資源（さかな・貝・素材）すべてにかかる倍率
    return m;
  }
  const doneSets = s => NK.SETS.filter(t => NK.FACILITIES.every(f => f.set !== t.id || has(s.facilities, f.id)));

  /* ---- シーズン ---- */
  function makeEnv(seed, special) {
    const box = { e: R.hash('env-' + seed) }, rnd = R.stream(box, 'e'), env = [];
    for (let i = 0; i < K.season.days; i++)
      env.push({ weather: rnd.weighted(NK.WEATHER, w => w.w).id, customer: rnd.pick(NK.CUSTOMERS).id });
    // さくら所持時の特別枠。別の乱数で差し替えるので、ほかの日の天気と客は変わらない
    if (special) { const b2 = { e: R.hash('special-' + seed) }, r2 = R.stream(b2, 'e'); for (const d of env) if (r2() < K.specialRequest) d.customer = NK.SPECIAL_CUSTOMER.id; }
    return env;
  }
  function startSeason(S, party, opt) {
    opt = opt || {};
    if (S.season) throw new Error('シーズン進行中');
    if (party.length !== K.season.partySize || new Set(party).size !== party.length || party.some(id => !S.meta.cats[id])) throw new Error('編成が不正');
    const m = S.meta, seed = opt.daily ? 'daily-' + opt.daily : opt.seed || R.randomSeed();
    const runSeed = opt.daily ? opt.runSeed || R.randomSeed() : null; // 今日の島でも、行動の結果は人それぞれ
    m.party = party.slice();
    const b = m.nextBonus;
    m.shells += b.shells;
    const s = S.season = {
      seed, runSeed, daily: opt.daily || null, env: makeEnv(seed, !opt.daily && !!m.cats.sakura), // 今日の島は全員共通なので特別枠なし
      rng: R.hash('act-' + (opt.daily ? runSeed : seed)),
      party: party.slice(), day: 1, ap: 0, apBank: 0,
      fish: K.start.fish + b.fish + m.stashFish, wood: K.start.wood, stone: K.start.stone, cloth: K.start.cloth,
      pop: 0, fest: 0, jackpot: K.jackpot.start, facilities: [], upgrades: [], staff: 0, serviceFish: 0,
      explores: 0, seen: [], queue: [], requestDone: false, nightDone: false,
      buff: { exploreNext: 1, serviceNext: 1, nightMul: 1, buildOff: 0 }, combo: 0, dry: 0, // dry: 中くらいの報酬（パック・建設・大発見）が無いまま続いた行動の数
      count: { rare: 0, big: 0, legend: 0 }, result: null,
    };
    m.nextBonus = { fish: 0, shells: 0 }; m.stashFish = 0;
    if (m.startPick && has(m.startFacilities, m.startPick)) s.facilities.push(m.startPick);
    beginDay(S);
    return s;
  }
  function beginDay(S) {
    const s = S.season, m = mods(S);
    s.ap = K.season.ap; s.combo = 0; s.requestDone = false; s.nightDone = false; s.morning = null;
    if (m.kaze && s.day % K.kaze.every === 0) {
      s.ap++;
      s.morning = { ap: 1, fish: gain(S, { fish: K.kaze.fish * (m.kaze - 1) }).fish || 0 };
    }
    s.apBank += m.ap;
    if (s.apBank >= 1 - 1e-9) { s.apBank -= 1; s.ap++; }
  }
  const today = s => ({ weather: NK.WX[s.env[s.day - 1].weather], customer: NK.CUS[s.env[s.day - 1].customer] });
  const matches = S => { const t = today(S.season).customer.tag; return S.season.party.filter(id => NK.CAT[id].tag === t); };

  /* ---- 資源 ---- */
  function gain(S, g) { // 倍率をかけて加え、実際に増えた量を返す
    const s = S.season, m = mods(S), rnd = R.stream(s, 'rng'), out = {};
    const put = (k, v) => { if (v) { out[k] = (out[k] || 0) + v; } };
    if (g.fish) put('fish', Math.round(g.fish * m.res));
    for (const k of MATS) if (g[k]) put(k, rnd.round(g[k] * m.res));
    if (g.mat) for (let i = rnd.round(g.mat * m.res); i > 0; i--) put(rnd.pick(MATS), 1);
    if (g.shell) put('shell', rnd.round(g.shell * m.res));
    if (g.pop) put('pop', Math.round(g.pop * (1 + m.pop) * m.world));
    for (const k in out) if (k === 'shell') S.meta.shells += out[k]; else s[k] += out[k];
    return out;
  }
  function addLove(S, id, v) {
    const c = S.meta.cats[id], before = c.love;
    if (v > 0) v *= 1 + mods(S).love;
    c.love = Math.max(0, Math.min(K.play.max, Math.round(before + v)));
    return { id, add: c.love - before, max: before < K.play.max && c.love >= K.play.max };
  }

  function addJackpot(S, v) { v = Math.round(v * mods(S).jackpot); S.season.jackpot += v; return v; }

  // 初回シーズンの間だけ true（結果発表で seasons が増えると終わる）
  const firstSeason = S => S.meta.stats.seasons === 0;

  /* ---- 結果のレアリティ ---- */
  function rates(S) {
    const r = K.result, s = S.season, big = r.big + mods(S).luck + (s && firstSeason(S) && s.day <= K.first.luckDays ? K.first.luck : 0);
    return { legend: r.legend, big, rare: r.rare, normal: 1 - r.legend - big - r.rare };
  }
  function roll(S, rnd) {
    const r = rates(S), x = rnd();
    if (x >= r.legend && firstSeason(S) && K.first.drought && S.season.dry >= K.first.drought) return 'big'; // 初回シーズンだけの救済
    return x < r.legend ? 'legend' : x < r.legend + r.big ? 'big' : x < r.legend + r.big + r.rare ? 'rare' : 'normal';
  }
  function afterRoll(S, res, rnd) { // 大発見：貝・素材の連鎖・魚群の放出。通常：魚群の積立
    const s = S.season, rare = res.rare;
    s.combo += rare === 'normal' ? 1 : 2;
    res.combo = s.combo;
    if (rare === 'normal') { addJackpot(S, K.jackpot.normal); return; }
    s.count[rare]++;
    if (rare === 'rare') return;
    merge(res.gain, gain(S, { shell: K.result.shells[rare] }));
    const p = Math.min(K.chain.cap, K.chain.base * (1 + mods(S).chain));
    res.chain = [];
    do res.chain.push(gain(S, { mat: K.chain.mat })); while (res.chain.length < K.chain.max && rnd() < p);
    res.jackpot = s.jackpot; s.fish += s.jackpot; s.jackpot = K.jackpot.start; S.meta.stats.jackpots++;
  }
  const merge = (a, b) => { for (const k in b) a[k] = (a[k] || 0) + b[k]; return a; };

  /* ---- 行動 ---- */
  const canAct = S => S.season && !S.season.result && !S.season.queue.length && S.season.ap > 0;
  function areas(S) {
    const s = S.season;
    return NK.AREAS.filter(a => !a.rebirth || S.meta.rebirth).map(a => ({ ...a, open: s.explores >= a.at, left: Math.max(0, a.at - s.explores) }));
  }
  function buildCost(S, id) {
    const s = S.season, m = mods(S), f = NK.FAC[id], n = s.facilities.length, k = K.facility;
    const cut = x => 1 - Math.min(k.discountCap, x);
    const early = firstSeason(S) && K.first.facility[n] || 1; // 初回シーズンの最初の数軒は安い
    const c = { fish: Math.round(early * (k.fishBase + k.fishStep * n) * cut(m.build + s.buff.buildOff)) };
    const total = early * (k.matBase + k.matStep * n) * cut(m.mat + s.buff.buildOff);
    for (const t in f.need) c[t] = Math.max(1, Math.round(total * f.need[t]));
    return c;
  }
  const shortage = (S, cost) => { const o = {}; for (const k in cost) if (S.season[k] < cost[k]) o[k] = cost[k] - S.season[k]; return o; };
  const affordable = (S, cost) => !Object.keys(shortage(S, cost)).length;

  // timing: 漁のタイミングバーの結果（'perfect' | 'good' | なし）。乱数は使わないので、レアリティの出かたは変わらない
  function act(S, type, arg, timing) {
    if (!canAct(S)) throw new Error('いまは行動できない');
    const s = S.season, m = mods(S), rnd = R.stream(s, 'rng'), wx = today(s).weather;
    const res = { type, gain: {}, notes: [] };
    if (type === 'fish') {
      res.rare = roll(S, rnd);
      const hit = timing === 'perfect' || timing === 'good' ? timing : null;
      S.meta.stats.casts++; if (hit === 'perfect') S.meta.stats.perfects++;
      res.timing = hit;
      res.gain = gain(S, { fish: K.fish.base * (hit ? K.cast[hit] : 1) * (1 + m.fish) * (wx.fish || 1) * K.result.mult[res.rare] });
    } else if (type === 'explore') {
      const a = areas(S).find(x => x.id === arg);
      if (!a || !a.open) throw new Error('未発見のエリア');
      res.rare = roll(S, rnd);
      const n = K.explore.base * (1 + m.explore) * m.exploreMul * (wx.explore || 1) * (a.mult || 1) * s.buff.exploreNext * K.result.mult[res.rare];
      s.buff.exploreNext = 1;
      const g = {}; for (const k in a.mix) g[k] = n * a.mix[k];
      if (a.shell && rnd() < a.shell) g.shell = 1;
      res.gain = gain(S, g);
      const before = areas(S).filter(x => x.open).length;
      s.explores++;
      const now = areas(S).filter(x => x.open);
      if (now.length > before) res.notes.push('新しいエリアを発見！');
    } else if (type === 'service') {
      res.rare = roll(S, rnd);
      const hit = matches(S).length > 0, k = K.service, mul = K.result.mult[res.rare];
      const bonus = hit ? 1 + (k.requestMult - 1) * (1 + m.request) : 1;
      res.gain = gain(S, {
        pop: k.pop * (1 + m.service) * (wx.service || 1) * bonus * s.buff.serviceNext * mul,
        fish: k.fish * (1 + s.serviceFish) * mul,
      });
      s.buff.serviceNext = 1;
      if (hit) {
        res.notes.push('依頼にぴったりの猫がいた！');
        if (!s.requestDone) { s.requestDone = true; merge(res.gain, gain(S, { shell: k.requestShell * (1 + m.request) })); }
      }
    } else if (type === 'build') {
      if (!NK.FAC[arg] || has(s.facilities, arg)) throw new Error('建てられない施設');
      const cost = buildCost(S, arg);
      if (!affordable(S, cost)) throw new Error('材料が足りない');
      for (const k in cost) s[k] -= cost[k];
      s.buff.buildOff = 0;
      const sets = doneSets(s).length;
      s.facilities.push(arg); S.meta.facilities[arg] = true;
      res.facility = arg; res.gain = gain(S, { pop: K.facility.pop });
      const done = doneSets(s); if (done.length > sets) { res.setDone = NK.FAC[arg].set; res.setNew = !S.meta.sets[res.setDone]; S.meta.sets[res.setDone] = true; }
    } else if (type === 'play') {
      if (!has(s.party, arg) || S.meta.cats[arg].love >= K.play.max) throw new Error('遊べない猫');
      res.love = [addLove(S, arg, K.play.love)];
    } else throw new Error('不明な行動: ' + type);
    s.ap--;
    if (res.rare) afterRoll(S, res, rnd);
    s.dry = type === 'build' || res.rare === 'big' || res.rare === 'legend' ? 0 : s.dry + 1;
    if ((type === 'explore' || type === 'service' || type === 'build') && rnd() < K.event.chance) queueEvent(S, rnd);
    return res;
  }

  /* ---- イベント ---- */
  function queueEvent(S, rnd) { // 同じシーズンでは同じイベントは出ない
    const s = S.season, pool = NK.EVENTS.filter(e => !has(s.seen, e.id));
    if (!pool.length) return;
    const e = rnd.pick(pool);
    s.seen.push(e.id); S.meta.events[e.id] = true;
    s.queue.push({ t: 'event', id: e.id });
  }
  function canChoose(S, choice) {
    const c = choice.cost, s = S.season;
    return !c || ((!c.fish || s.fish >= c.fish) && (!c.mat || s.wood + s.stone + s.cloth >= c.mat));
  }
  function chooseEvent(S, index) {
    const s = S.season, q = s.queue[0];
    if (!q || q.t !== 'event') throw new Error('イベント中ではない');
    const c = NK.EVENT[q.id].choices[index], rnd = R.stream(s, 'rng');
    if (!canChoose(S, c)) throw new Error('支払えない');
    s.queue.shift();
    if (c.cost) {
      if (c.cost.fish) s.fish -= c.cost.fish;
      for (let i = 0; i < (c.cost.mat || 0); i++) s[MATS.reduce((a, b) => s[b] > s[a] ? b : a)]--; // 多い素材から使う
    }
    const m = mods(S), x = rnd(), good = !!m.flags.goodAlways || x < Math.min(1, (c.p == null ? K.event.good : c.p) + m.event);
    const o = good ? c.good : c.normal, f = o.fx;
    const res = { type: 'event', good, text: o.text, notes: [], love: [], gain: gain(S, f) };
    const note = t => res.notes.push(t), pct = v => Math.round(v * 100) + '%';
    if (f.love) res.love = s.party.map(id => addLove(S, id, f.love));
    if (f.love1) res.love = [addLove(S, rnd.pick(s.party), f.love1)];
    if (f.jackpot) note('伝説の魚群 +' + addJackpot(S, f.jackpot));
    if (f.jackpotHalf) { const d = Math.floor(s.jackpot / 2); s.jackpot -= d; note('伝説の魚群 -' + d); }
    if (f.points) { S.meta.points += f.points; note('島ポイント +' + f.points); }
    if (f.fest) { s.fest += f.fest; note('島びらき評価 +' + f.fest); }
    if (f.ap) { s.ap += f.ap; note('行動ポイント +' + f.ap); }
    if (f.buildOff) { s.buff.buildOff = Math.max(s.buff.buildOff, f.buildOff); note('次の建築 ' + pct(f.buildOff) + '引き'); }
    if (f.legendUp) { S.meta.legendUp = Math.max(S.meta.legendUp, f.legendUp); note('次のパックの伝説率 +' + +(f.legendUp * 100).toFixed(1) + '%'); }
    if (f.nightMul) { s.buff.nightMul = Math.max(s.buff.nightMul, f.nightMul); note('次の夜の漁 ×' + f.nightMul); }
    if (f.exploreNext) { s.buff.exploreNext = Math.max(s.buff.exploreNext, f.exploreNext); note('次の探索 ×' + f.exploreNext); }
    if (f.serviceNext) { s.buff.serviceNext = Math.max(s.buff.serviceNext, f.serviceNext); note('次の接客 ×' + f.serviceNext); }
    if (f.serviceFish) { s.serviceFish += f.serviceFish; note('接客で得るさかな +' + pct(f.serviceFish) + '（シーズン中）'); }
    if (f.staff) { s.staff += f.staff; note('接客人気 +' + pct(f.staff) + '（シーズン中）'); }
    if (f.rain) { s.env[s.day - 1].weather = 'rain'; note('今日の天気が雨になった'); }
    if (f.chain) queueEvent(S, rnd);
    if (f.night) startNight(S, true);
    return res;
  }

  /* ---- 夜の漁 ---- */
  function startNight(S, extra) { // extra: イベントからの直行。その日の夜の漁とは別枠
    const s = S.season;
    if (!extra && (s.ap > 0 || s.nightDone || s.queue.length || s.result)) throw new Error('まだ夜ではない');
    if (!extra) s.nightDone = true;
    const m = mods(S), wx = today(s).weather;
    s.queue.unshift({ t: 'night', step: 0, base: Math.round(K.night.base * (1 + m.fish) * (1 + m.nightBase) * (wx.night || 1) * s.buff.nightMul * m.res) });
    s.buff.nightMul = 1;
  }
  const nightMax = S => mods(S).flags.night8 ? K.night.mult.length - 1 : K.night.mult.length - 2;
  const stormRate = (S, step) => Math.max(K.night.stormMin, K.night.storm[step] * mods(S).storm);
  const lossRate = S => K.night.half * (1 - mods(S).guard); // 嵐で失う割合
  const nightValue = q => Math.round(q.base * K.night.mult[q.step]);
  function night(S) {
    const q = S.season && S.season.queue[0];
    if (!q || q.t !== 'night') throw new Error('夜の漁の最中ではない');
    return q;
  }
  function castNight(S) {
    const s = S.season, q = night(S), rnd = R.stream(s, 'rng');
    if (rnd() < stormRate(S, q.step)) {
      const before = nightValue(q), keep = Math.round(before * (1 - lossRate(S)));
      s.queue.shift(); s.fish += keep;
      return { storm: true, before, fish: keep, lost: before - keep, pooled: addJackpot(S, before - keep), end: true };
    }
    q.step++;
    return q.step >= nightMax(S) ? { ...stopNight(S), auto: true } : { storm: false, step: q.step, value: nightValue(q) };
  }
  function stopNight(S) {
    const s = S.season, q = night(S), fish = nightValue(q), mult = K.night.mult[q.step];
    s.queue.shift(); s.fish += fish;
    S.meta.stats.bestNight = Math.max(S.meta.stats.bestNight, mult);
    return { storm: false, end: true, fish, mult };
  }

  /* ---- 1日の終わり・3択強化 ---- */
  const rareRate = S => Math.min(1, K.rareUpgrade.rate * mods(S).rareUp);
  function offer(S) {
    const s = S.season, rnd = R.stream(s, 'rng'), n = K.upgrade.choices + (mods(S).flags.fourChoices ? 1 : 0);
    const all = rnd.shuffle(NK.UPGRADES.filter(u => u.now || !has(s.upgrades, u.id))), pool = { true: all.filter(u => u.rare), false: all.filter(u => !u.rare) }, out = [];
    while (out.length < n && out.length < all.length) { const r = rnd() < rareRate(S); out.push((pool[r].length ? pool[r] : pool[!r]).pop().id); }
    return out;
  }
  function endDay(S) {
    const s = S.season;
    if (!s || s.result || s.queue.length || s.ap > 0) throw new Error('まだ1日は終わらない');
    for (const id of s.party) addLove(S, id, K.play.daily);
    if (s.day >= K.season.days) return finish(S);
    if (s.day % K.upgrade.every === 0) s.queue.push({ t: 'upgrade', choices: offer(S) });
    s.day++;
    beginDay(S);
    return null;
  }
  const rerollCost = S => mods(S).flags.freeReroll ? 0 : K.upgrade.rerollShells;
  function reroll(S) {
    const q = S.season.queue[0], c = rerollCost(S);
    if (!q || q.t !== 'upgrade' || S.meta.shells < c) throw new Error('リロールできない');
    S.meta.shells -= c; q.choices = offer(S);
  }
  function pickUpgrade(S, id) {
    const s = S.season, q = s.queue[0];
    if (!q || q.t !== 'upgrade' || !has(q.choices, id)) throw new Error('選べない強化');
    s.queue.shift(); s.upgrades.push(id);
    const g = NK.UP[id].now ? gain(S, NK.UP[id].now) : {};
    return { gain: g };
  }

  /* ---- 島びらき祭 ---- */
  const level = s => 1 + s.facilities.length + doneSets(s).length;
  const score = s => s.pop + level(s) * K.rank.levelPoint + s.fest;
  const rankOf = v => v >= K.rank.SS ? 'SS' : v >= K.rank.S ? 'S' : v >= K.rank.A ? 'A' : v >= K.rank.B ? 'B' : 'C';
  function checkTitles(S, result) {
    const got = NK.TITLES.filter(t => !has(S.meta.titles, t.id) && t.ok(S.meta, result));
    for (const t of got) S.meta.titles.push(t.id);
    return got.map(t => t.id);
  }
  function finish(S) {
    const s = S.season, m = S.meta, total = score(s), rank = rankOf(total);
    const r = {
      rank, score: total, pop: s.pop, fest: s.fest, level: level(s), facilities: s.facilities.length, sets: doneSets(s).length,
      count: { ...s.count }, daily: s.daily, leftFish: s.fish, points: K.rankPoints[rank] + Math.floor(s.fish / K.fishPerPoint),
      next: { ...K.nextBonus[rank] }, best: total > m.stats.bestScore, dailyShells: 0, rebirth: false,
      special: has(s.party, 'shimanonushi'),
    };
    m.points += r.points; m.nextBonus = { ...r.next };
    m.ranks[rank]++; m.stats.seasons++; m.stats.bestScore = Math.max(m.stats.bestScore, total);
    if (rank !== 'B' && rank !== 'C') m.aCount++;
    if (!m.rebirth && m.aCount >= K.rebirth.need) { m.rebirth = 1; r.rebirth = true; }
    if (s.daily && m.dailyDone < s.daily) { m.dailyDone = s.daily; r.dailyShells = K.dailyShells; m.shells += r.dailyShells; }
    r.titles = checkTitles(S, r);
    const un = NK.CATS.filter(c => !m.cats[c.id]);
    r.teaser = un.length ? R.stream(s, 'rng').pick(un).id : null;
    s.result = r;
    return r;
  }
  function closeSeason(S) { if (!S.season || !S.season.result) throw new Error('結果が出ていない'); S.season = null; }

  /* ---- パック・島ポイント ---- */
  const seasonLive = S => !!(S.season && !S.season.result);
  const packPrice = S => firstSeason(S) ? { fish: K.first.packFish, shells: K.first.packShells } : { fish: K.pack.fish, shells: S.meta.stats.packs ? K.pack.shells : K.pack.firstShells };
  function buyPack(S, pay) {
    const p = packPrice(S);
    if (S.meta.pendingPack) throw new Error('開封待ちのパックがある');
    if (pay === 'fish') { if (!seasonLive(S) || S.season.fish < p.fish) throw new Error('さかなが足りない'); S.season.fish -= p.fish; }
    else { if (S.meta.shells < p.shells) throw new Error('貝が足りない'); S.meta.shells -= p.shells; }
    if (S.season) S.season.dry = 0;
    const cards = NK.Gacha.open(S.meta);
    S.meta.pendingPack = { cards, opened: [] };
    return cards;
  }
  function unlockStart(S, id) {
    const m = S.meta;
    if (!NK.FAC[id] || has(m.startFacilities, id) || m.points < K.startFacilityCost) throw new Error('解放できない');
    m.points -= K.startFacilityCost; m.startFacilities.push(id); m.startPick = id;
  }

  /* ---- 放置報酬 ---- */
  function accrueIdle(S, now) { // 前回の訪問からの経過を貯める。合計で上限8時間
    const t = S.time, cap = K.idle.capHours * 3600e3, d = now - t.lastSeen;
    if (d >= K.idle.minMinutes * 60e3) t.pendingMs = Math.min(cap, t.pendingMs + d);
    t.lastSeen = now;
    return t.pendingMs;
  }
  function idleReward(S) {
    const m = mods(S);
    return Math.floor(S.time.pendingMs / 3600e3 * K.idle.perHour * (1 + m.idle) * m.res);
  }
  function claimIdle(S) {
    const fish = idleReward(S);
    S.time.pendingMs = 0;
    if (seasonLive(S)) S.season.fish += fish; else S.meta.stashFish += fish;
    return fish;
  }

  /* ---- あと少し ---- */
  function goals(S) {
    const s = S.season, out = [], p = { ...K.pack, ...packPrice(S) };
    if (s) {
      const left = NK.FACILITIES.filter(f => !has(s.facilities, f.id)).map(f => {
        const cost = buildCost(S, f.id), sh = shortage(S, cost);
        const lack = Object.values(sh).reduce((a, b) => a + b, 0), all = Object.values(cost).reduce((a, b) => a + b, 0);
        const inSet = NK.FACILITIES.filter(x => x.set === f.set && has(s.facilities, x.id)).length;
        return { f, sh, rate: 1 - lack / all, inSet };
      }).sort((a, b) => b.rate - a.rate || b.inSet - a.inSet);
      out.push(left.length ? { kind: 'facility', id: left[0].f.id, lack: left[0].sh, rate: left[0].rate } : { kind: 'facility', done: true, rate: 1 });
      const sc = score(s), next = sc >= K.rank.S ? 'SS' : 'S'; // Sに届いたら、次はSSまでの不足を出す
      out.push({ kind: 'rank', next, lack: Math.max(0, K.rank[next] - sc), rate: Math.min(1, sc / K.rank[next]), now: rankOf(sc), done: sc >= K.rank.SS });
    }
    const owned = Object.keys(S.meta.cats).length, fish = s ? s.fish : 0;
    out.push({
      kind: 'cat', owned, done: owned === NK.CATS.length, rate: Math.min(1, Math.max(fish / p.fish, S.meta.shells / p.shells)),
      lackFish: Math.max(0, p.fish - fish), lackShells: Math.max(0, p.shells - S.meta.shells),
      pity5: p.pity5 - S.meta.gacha.since5, pityL: p.pityL - S.meta.gacha.sinceL,
    });
    return out;
  }

  /* ホーム上部の目標：祭りまでの日数、いまの評価、次のランクまでの不足 */
  function goal(S) {
    const s = S.season, sc = score(s), rank = rankOf(sc), next = { C: 'B', B: 'A', A: 'S', S: 'SS' }[rank] || null;
    return { days: K.season.days - s.day, score: sc, rank, next, lack: next ? K.rank[next] - sc : 0, rate: next ? sc / K.rank[next] : 1 };
  }
  /* 「次にやること」を1つだけ選ぶ。上にあるものほど優先 */
  function hint(S) {
    const s = S.season, shells = S.meta.shells >= packPrice(S).shells;
    if (!seasonLive(S)) return shells ? { kind: 'packShell' } : { kind: 'start' };
    if (s.ap === 0) return { kind: s.day >= K.season.days ? 'festival' : s.nightDone ? 'sleep' : 'evening' };
    const g = goals(S)[0], end = s.day >= K.season.days - 2;
    if (!g.done && !Object.keys(g.lack).length) return { kind: 'build', id: g.id };
    if (shells) return { kind: 'packShell' };
    const price = packPrice(S).fish; // 次の施設の分を残しても買えるなら、パックをすすめる
    if (s.fish >= price + (g.done || end ? 0 : buildCost(S, g.id).fish)) return { kind: 'packFish' };
    if (s.buff.serviceNext > 1) return { kind: 'serviceNext', mul: s.buff.serviceNext };
    if (s.buff.exploreNext > 1 && !end) return { kind: 'exploreNext', mul: s.buff.exploreNext };
    if (matches(S).length && !s.requestDone) return { kind: 'request' };
    if (g.done || end || s.ap === 1) return { kind: 'service' }; // 1日の最後の1回は評価に使う
    const mat = Object.keys(g.lack).filter(k => k !== 'fish');
    return mat.length ? { kind: 'explore', id: g.id, lack: Object.fromEntries(mat.map(k => [k, g.lack[k]])) } : { kind: 'fish', id: g.id, lack: g.lack };
  }

  NK.Engine = {
    newState, mods, catPower, nightGrow, lossRate, rareRate, packPrice, startSeason, makeEnv, today, matches, rates, canAct, act, areas, buildCost, shortage, affordable,
    canChoose, chooseEvent, startNight, castNight, stopNight, nightMax, stormRate, nightValue, endDay, reroll, rerollCost, pickUpgrade,
    level, score, rankOf, doneSets, checkTitles, closeSeason, seasonLive, buyPack, unlockStart, accrueIdle, idleReward, claimIdle, goals, goal, hint, firstSeason,
  };
})(globalThis.NK = globalThis.NK || {});

/* 画面の切り替え・操作・演出の順番。保存は必ず演出より先に行う（途中で閉じても結果は変わらない） */
(function (NK) {
  const E = NK.Engine, V = NK.Views, A = NK.Assets, Snd = NK.Sound, FX = NK.FX;
  const $ = id => document.getElementById(id), sleep = ms => new Promise(r => setTimeout(r, ms));
  const loaded = NK.Save.load(storage(), Date.now());
  let S = loaded.state, view = 'home', tab = 'cat', sel = [], daily = false, busy = false, locked = false, saveOk = true, sheet = null, onTap = null, onDown = null, sceneKey = '';

  function storage() { try { return window.localStorage; } catch (e) { return { getItem() { throw e; }, setItem() { throw e; }, removeItem() { } }; } }
  function save() {
    if (locked) return;
    const ok = NK.Save.save(storage(), S);
    if (!ok && saveOk) toast('この環境ではセーブできません。閉じると進行が消えます');
    saveOk = ok;
  }
  let toastT; function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2600); }

  /* ---- 描画 ---- */
  function render() {
    const s = S.season;
    $('top').innerHTML = V.top(S);
    if (view === 'settings') setTimeout(() => { const e = $('sndstate'); if (e) e.textContent = V.SOUND[Snd.state()]; }, 300);
    $('nav').innerHTML = V.nav(view);
    let h;
    if (s && s.result && view === 'home') h = V.result(S);
    else if (view === 'home') h = s ? V.home(S) : V.title(S, Date.now());
    else h = { party: () => V.party(S, sel, daily), pack: () => V.pack(S), zukan: () => V.zukan(S, tab), build: () => V.build(S), settings: () => V.settings(S) }[view]();
    const old = $('scene'); // 猫の歩きが途切れないよう、変化がなければ島の景色は使い回す
    $('view').innerHTML = h;
    const box = $('scene');
    if (box) { const k = V.sceneKey(S); if (old && k === sceneKey) box.replaceWith(old); else { box.innerHTML = V.scene(S); sceneKey = k; NK.Island.walk(box, FX.isCalm()); } NK.Island.marks($('scene'), S); }
    document.body.classList.toggle('fest', !!(s && view === 'home' && NK.Island.isFest(s)));
    document.body.dataset.view = s && s.result && view === 'home' ? 'result' : view;
  }
  function go(v) { view = v; render(); scrollTo(0, 0); }
  function open(html, kind) {
    const m = $('modal'); sheet = kind || 'sheet'; onTap = null;
    m.innerHTML = `<div class="card ${sheet}" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.classList.remove('shake');
    $('app').inert = true;
    const f = m.querySelector('button:not([disabled])'); if (f) f.focus({ preventScroll: true });
  }
  function close() { $('modal').hidden = true; $('modal').innerHTML = ''; sheet = null; onTap = null; $('app').inert = false; }
  // 画面のどこかがタップされるまで待つ。ms を渡すと、その時間で先へ進む（演出のスキップ）。直前の操作のタップを拾わないよう、出てすぐは受け付けない
  const waitTap = (ms, guard) => new Promise(r => {
    let ready = false, t; setTimeout(() => { ready = true; }, guard || 200);
    const f = () => { if (ready) end(true); }, end = v => { if (onTap !== f) return; onTap = null; clearTimeout(t); r(v); };
    onTap = f; if (ms != null) t = setTimeout(() => end(false), ms);
  });

  // やりかけのもの（放置報酬・開封待ち・イベント・強化・夜の漁）があれば続きを出す
  function resume() {
    if (locked) return;
    if (S.time.pendingMs > 0 && E.idleReward(S) > 0) return showIdle();
    if (S.meta.pendingPack) return showPack();
    const s = S.season, q = s && !s.result && s.queue[0];
    if (!q) { close(); render(); if (!S.meta.guided) guide(0); return; }
    if (view !== 'home') { view = 'home'; }
    render();
    if (q.t === 'event') open(V.event(S, q.id), 'event');
    if (q.t === 'upgrade') open(V.upgrade(S, q), 'event');
    if (q.t === 'night') open(V.night(S, q), 'nightc');
  }

  /* ---- はじめての案内（最後まで見るか、スキップしたら、もう出さない） ---- */
  let step = 0, replay = false;
  function guide(n) { step = n; open(V.guide(S, n, replay), 'guide'); }
  function guideDone() { S.meta.guided = true; replay = false; save(); close(); }

  /* ---- 結果開封 ---- */
  async function flip(front, rare, combo, label) { // 0.6秒ためてから裏返す
    open(`<div class="flip" id="flip"><div class="back"><span>🐾</span><small>${label}</small></div><div class="front ${rare}">${front}</div></div><p class="tapto" id="tapto"></p>`, 'reveal');
    Snd.wait(); await waitTap(600);
    $('flip').classList.add('open'); Snd.reveal(rare, combo); FX.impact(rare); countUp();
  }
  function countUp() { // 数字ポップ
    document.querySelectorAll('.front .amt b').forEach(b => {
      const to = parseInt(b.textContent, 10); if (!(to > 1)) return;
      const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 350); b.textContent = '+' + Math.round(to * k); if (k < 1 && b.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f);
    });
  }
  async function endFlip(near) { $('tapto').innerHTML = V.btn('tap', 'つづける') + (near ? V.near(S) : ''); $('tapto').firstChild.focus({ preventScroll: true }); await waitTap(); }
  const loveLines = l => (l || []).map(x => `<li>${NK.CAT[x.id].name} 好感度 ${x.add >= 0 ? '+' : ''}${x.add}${x.max ? ' <b>MAX！なかよしスキル解放</b>' : ''}</li>`).join('');

  async function showResult(r) {
    const name = { fish: '漁', explore: '探索', service: '接客', build: '建築', play: '猫と遊ぶ' }[r.type], big = r.chain;
    const head = r.facility ? `<p class="rar">${NK.FAC[r.facility].name}が完成！</p>${A.facility(r.facility)}` : r.type === 'play' ? `<p class="rar">なかよし</p><div class="mid">${A.cat(r.love[0].id)}</div>` : `<p class="rar">${V.RES[r.rare]}</p>`;
    if (r.timing) r.notes.unshift(NK.Stage.LABEL[r.timing]);
    const set = r.setDone && NK.SETS.find(t => t.id === r.setDone);
    await flip(`<small>${name}</small>${head}<div class="amts">${V.amounts(r.gain)}</div><ul class="notes">${r.notes.map(n => `<li>${n}</li>`).join('')}${loveLines(r.love)}${set ? `<li class="setfx">${set.name}がそろった！ ${set.desc}${r.setNew ? '<br>🎖️開拓の証を獲得（次のシーズンからもずっと有効）' : ''}</li>` : ''}</ul>${r.combo > 1 ? `<p class="combo">コンボ ${r.combo}</p>` : ''}<div id="chain"></div>`,
      r.rare || (set ? 'big' : 'normal'), r.combo || 1, name);
    if (big) {
      const gap = Math.min(380, 1200 / r.chain.length); let skip = false;
      for (let i = 0; i < r.chain.length; i++) { // 連鎖が長くても全部で1.2秒まで。タップで残りをまとめて出す
        if (!skip) skip = await waitTap(gap, 60); Snd.step(r.combo + 2 + i);
        $('chain').insertAdjacentHTML('beforeend', `<div class="link"><b>${i + 1}連鎖</b>${V.amounts(r.chain[i])}</div>`);
      }
      if (!skip) await waitTap(300, 60); Snd.good(); FX.confetti('big');
      $('chain').insertAdjacentHTML('beforeend', `<div class="link jackp"><b>🌊 伝説の魚群 放出！</b><span class="amt">🐟<b>+${r.jackpot}</b></span></div>`);
    }
    await endFlip(true);
  }
  async function showEvent(r) {
    await flip(`<p class="rar">${r.good ? '好結果！' : '結果'}</p><p class="scenario">${r.text}</p><div class="amts">${V.amounts(r.gain)}</div><ul class="notes">${r.notes.map(n => `<li>${n}</li>`).join('')}${loveLines(r.love)}</ul>`, r.good ? 'rare' : 'normal', 1, 'どうなる？');
    await endFlip();
  }

  /* ---- パック開封 ---- */
  function showPack() {
    const p = S.meta.pendingPack; A.preload(p.cards.map(c => 'cat_' + c.id));
    open(`<p class="kicker">出会いパック</p><h2>1枚ずつめくろう</h2><div class="cards">${p.cards.map((_, i) => `<button type="button" class="pc" data-act="flipcard" data-arg="${i}" aria-label="${i + 1}枚目をめくる"><span class="flip"><span class="back"><span>🐾</span></span><span class="front"></span></span></button>`).join('')}</div><div class="foot" id="packfoot">${V.btn('flipall', 'ぜんぶめくる', { cls: 'btn sub' })}</div>`, 'packopen');
    p.opened.forEach(i => turn(i, true));
    packDone();
  }
  function turn(i, silent) {
    const p = S.meta.pendingPack, c = p.cards[i], el = document.querySelector(`.pc[data-arg="${i}"]`), r = NK.RARE[c.rare], f = el.querySelector('.front');
    f.className = 'front ' + r.css;
    f.innerHTML = `${A.cat(c.id)}<b>${NK.CAT[c.id].name}</b><small>${r.label}</small><em>${c.isNew ? 'はじめて！' : c.points ? `島ポイント+${c.points}` : `覚醒${c.awake}`}</em>${c.pity ? '<small>天井</small>' : ''}`;
    el.disabled = true; el.querySelector('.flip').classList.add('open');
    if (silent) return;
    p.opened.push(i); save();
    const k = { 3: 'normal', 4: 'rare', 5: 'big', L: 'legend' }[c.rare];
    Snd.reveal(k, p.opened.length); FX.impact(k);
  }
  function packDone() { if (S.meta.pendingPack.opened.length === S.meta.pendingPack.cards.length) $('packfoot').innerHTML = V.btn('packend', '猫たちを迎える'); }

  function showIdle() {
    const ms = S.time.pendingMs, h = Math.floor(ms / 3600e3), m = Math.floor(ms % 3600e3 / 60e3), full = ms >= NK.CONFIG.idle.capHours * 3600e3;
    open(`<p class="kicker">おかえり！</p><h2>猫たちが留守番していた</h2><div class="basket">🧺</div><p class="center">${h ? h + '時間' : ''}${m || !h ? m + '分' : ''}ぶんの魚${full ? '（上限）' : ''}</p>${V.btn('claim', 'かごを開ける')}`, 'event');
  }

  /* ---- 操作 ---- */
  async function doAct(type, arg) {
    if (type === 'fish') return doFish();
    const stage = type === 'build' && NK.Island.stageOf(S.season), r = E.act(S, type, arg); E.checkTitles(S); save();
    open(NK.Stage.show(S, type, arg), 'stagec'); Snd.step(2); setTimeout(() => Snd.step(4), 300);
    await waitTap(FX.isCalm() ? 500 : 900);
    await showResult(r); if (type === 'build') await showBuilt(arg, stage); resume();
  }
  // 建てたら島へ戻り、施設が置かれる瞬間を見せる。続けてできごとが起きるときは、見せ終わるまで待つ（タップで先へ）
  async function showBuilt(id, before) {
    close(); view = 'home'; render(); scrollTo(0, 0);
    const box = $('scene'), now = NK.Island.stageOf(S.season);
    if (!FX.isCalm()) { NK.Island.born(box, id); Snd.good(); for (let k = before + 1; k <= now; k++) NK.Island.grow(box, k); if (now > before) FX.confetti('rare'); }
    if (now > before) toast(`🏝️ 島が「${NK.Island.STAGE[now][1]}」になった！`);
    if (S.season.queue.length) await waitTap(FX.isCalm() ? 600 : 1100);
  }
  // 漁：カーソルを止めた位置で、さかなが少しふえる。止めた瞬間に結果を決めて保存する
  async function doFish() {
    if (!E.canAct(S)) throw new Error('いまは行動できない');
    const first = S.meta.stats.casts === 0, center = .3 + Math.random() * .4, half = FX.isCalm() ? 1300 : 800;
    open(NK.Stage.fish(S, center, first), 'stagec');
    const t0 = performance.now(), cur = $('cursor'); let stopped = null;
    const pos = () => NK.Stage.cursor((stopped == null ? performance.now() : stopped) - t0, half);
    const draw = () => { if (!cur.isConnected) return; cur.style.left = pos() * 100 + '%'; if (stopped == null) requestAnimationFrame(draw); }; draw();
    onDown = () => { if (stopped == null && performance.now() - t0 > 150) { stopped = performance.now(); if (onTap) onTap(); } }; // 指を離すまで待たず、触れた瞬間の位置で決める
    const tapped = await waitTap(first ? null : 1700, 150); // はじめての1回だけは、止めるまで待つ
    onDown = null; const manual = tapped || stopped != null; if (stopped == null) stopped = performance.now(); cur.style.left = pos() * 100 + '%';
    const hit = manual ? NK.Stage.judge(pos(), center) : null, r = E.act(S, 'fish', null, hit); E.checkTitles(S); save();
    $('castmsg').textContent = NK.Stage.LABEL[hit || 'none']; document.querySelector('.stagec').classList.add('stopped', hit || 'none');
    if (hit === 'perfect') { Snd.good(); FX.confetti('rare'); } else Snd.step(hit ? 5 : 1);
    await waitTap(350, 250);
    await showResult(r); resume();
  }
  async function dayEnd() {
    const r = E.endDay(S); save();
    if (r) { close(); view = 'home'; render(); scrollTo(0, 0); const top = r.rank[0] === 'S'; Snd.reveal(top ? 'legend' : r.rank === 'C' ? 'rare' : 'big', 1); FX.impact(r.special || top ? 'legend' : r.rank === 'C' ? 'rare' : 'big'); if (r.special || r.rank === 'SS') setTimeout(() => FX.confetti('legend'), 900); return; }
    const d = S.season.morning; if (d) toast(`かぜのおかげで 行動ポイント+1${d.fish ? `・さかな+${d.fish}` : ''}`);
    resume();
  }
  const ACT = {
    go(v) { if (v === 'rankinfo') return open(V.rankInfo(S)); go(v); },
    close() { close(); render(); },
    tap() { },
    guidenext() { guide(step + 1); },
    guideback() { guide(step - 1); },
    guideskip() { guideDone(); render(); },
    guidestart() { const first = !replay && !S.season; guideDone(); if (first) E.startSeason(S, S.meta.party, {}); save(); go('home'); }, // 最初は3匹しかいないので、選ぶ画面を挟まずに始める
    replay() { replay = true; guide(0); },
    soundtest() { Snd.unlock(); Snd.good(); setTimeout(() => toast(V.SOUND[Snd.state()]), 400); },
    tab(t) { tab = t; render(); },
    cat(id) { open(V.catSheet(S, id)); },
    party(d) { daily = d === 'daily'; sel = S.meta.party.filter(id => S.meta.cats[id]); go('party'); },
    pick(id) { const i = sel.indexOf(id), n = NK.CONFIG.season.partySize; if (i >= 0) sel.splice(i, 1); else if (sel.length < n) sel.push(id); else return toast(`${n}匹までです。先に1匹外してください`); render(); document.querySelector(`[data-act="pick"][data-arg="${id}"]`).focus({ preventScroll: true }); },
    start() { E.startSeason(S, sel, daily ? { daily: NK.RNG.dateKey(Date.now()) } : {}); save(); go('home'); },
    unlockstart(id) { E.unlockStart(S, id); save(); Snd.good(); render(); document.querySelector('details').open = true; },
    pickstart(id) { S.meta.startPick = S.meta.startPick === id ? null : id; save(); render(); document.querySelector('details').open = true; },
    fish: () => doAct('fish'),
    service: () => doAct('service'),
    explore() { open(V.exploreSheet(S)); },
    goexplore: id => doAct('explore', id),
    play() { open(V.playSheet(S)); },
    goplay: id => doAct('play', id),
    openbuild() { go('build'); },
    async build(id) { await doAct('build', id); if (!sheet) go('home'); },
    async choose(i) { const r = E.chooseEvent(S, +i); E.checkTitles(S); save(); await showEvent(r); resume(); },
    async upgrade(id) { const r = E.pickUpgrade(S, id); save(); Snd.good(); const g = Object.keys(r.gain).map(k => V.ICON[k] + '+' + r.gain[k]).join(' '); toast(`${NK.UP[id].name}：${g || NK.UP[id].desc}`); resume(); },
    reroll() { E.reroll(S); save(); resume(); },
    night() { E.startNight(S); save(); resume(); },
    async cast() {
      const r = E.castNight(S); E.checkTitles(S); save();
      open('<div class="wave">🌊</div><p class="center">糸がぐっと引いている……</p>', 'nightc'); Snd.wait(); await sleep(600);
      if (r.end) { await nightEnd(r); return; }
      Snd.reveal('rare', r.step * 2); FX.impact('rare'); resume();
    },
    async haul() { const r = E.stopNight(S); E.checkTitles(S); save(); await nightEnd(r); },
    sleep: dayEnd,
    buy(p) { E.buyPack(S, p); E.checkTitles(S); save(); showPack(); },
    flipcard(i) { turn(+i); packDone(); },
    async flipall() { for (let i = 0; i < S.meta.pendingPack.cards.length; i++) if (!S.meta.pendingPack.opened.includes(i)) { turn(i); await sleep(320); } packDone(); },
    packend() { S.meta.pendingPack = null; save(); resume(); },
    async claim() {
      const f = E.claimIdle(S); save();
      await flip(`<p class="rar">留守番のおみやげ</p><div class="amts">${V.amounts({ fish: f })}</div>${E.seasonLive(S) ? '' : '<ul class="notes"><li>次のシーズンの初期資源に入ります</li></ul>'}`, 'rare', 2, '留守番'); await endFlip(); resume();
    },
    closeseason() { E.closeSeason(S); save(); go('home'); },
    share() { const u = /^https?:/.test(location.protocol) ? '&url=' + encodeURIComponent(location.origin + location.pathname) : ''; window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(V.shareText(S)) + u, '_blank', 'noopener'); },
    async copy() { try { await navigator.clipboard.writeText(V.shareText(S)); toast('コピーしました'); } catch (e) { open(`<h2>シェア文</h2><textarea readonly rows="4">${V.shareText(S)}</textarea>${V.btn('close', '閉じる')}`); } },
    toggle(k) { S.settings[k] = !S.settings[k]; if (k === 'sound') { Snd.set(S.settings.sound); toast(S.settings.sound ? '🔊 音をオンにしました' : '🔇 音をオフにしました'); } FX.setCalm(S.settings.calm); sceneKey = ''; save(); render(); if (sheet === 'guide') guide(step); },
    reset() { open(`<h2>はじめからやり直す？</h2><p class="center">猫も図鑑もすべて消えます。元には戻せません。</p><div class="foot">${V.btn('close', 'やめる')}${V.btn('doreset', 'すべて消す', { cls: 'btn danger' })}</div>`); },
    doreset() { S = E.newState(Date.now()); S.settings.calm = matchMedia('(prefers-reduced-motion: reduce)').matches; applySettings(); save(); close(); sceneKey = ''; go('home'); resume(); },
    reload() { location.reload(); },
  };
  async function nightEnd(r) {
    if (r.storm) { Snd.storm(); FX.storm(); } else { Snd.reveal(r.mult >= 3 ? 'big' : 'rare', 2); FX.confetti(r.mult >= 3 ? 'big' : 'rare'); }
    open(`<div class="wave">${r.storm ? '⛈️' : '🌅'}</div><h2>${r.storm ? '嵐だ！' : r.auto ? 'これ以上は積めない大漁！' : '持ち帰った！'}</h2><div class="amts">${V.amounts({ fish: r.fish })}</div><p class="center">${r.storm ? `逃げた🐟${r.lost}は「伝説の魚群」へ（積立 +${r.pooled}）${E.mods(S).guard ? '<br>うみのぬしが舟を守ってくれた' : ''}` : '×' + r.mult + ' で確定'}</p>${V.btn('tap', 'つづける')}`, 'nightc');
    await waitTap(); resume();
  }

  const snap = () => { const s = S.season; return s && !s.result ? { seed: s.seed, n: { fish: s.fish, shell: S.meta.shells, wood: s.wood, stone: s.stone, cloth: s.cloth, score: E.score(s) } } : null; };
  function land(a) { // 操作の前後を比べて、増減を画面に出す
    const b = snap(); if (!a || !b || a.seed !== b.seed) return;
    FX.land(a.n, b.n);
  }
  document.addEventListener('pointerdown', ev => { if (onDown && ev.target.closest('#modal')) onDown(); }, { passive: true });
  document.addEventListener('click', async ev => {
    if (onTap && $('modal').hidden) return onTap(); // 建った瞬間を見せているあいだ
    const b = ev.target.closest('[data-act]');
    if (!b && onTap && ev.target.closest('#modal')) return onTap(); // 演出中・結果のあとは、どこをタップしてもよい
    if (!b || b.disabled) return;
    if (b.dataset.act === 'tap') { Snd.tap(); if (onTap) onTap(); return; }
    if (busy) return;
    if (locked && b.dataset.act !== 'reload') return;
    busy = true; Snd.tap(); const before = snap();
    try { await ACT[b.dataset.act](b.dataset.arg); } catch (e) { console.error(e); toast('うまくいきませんでした。もう一度どうぞ'); resume(); } finally { busy = false; land(before); }
  });
  // どこをタップしても音を有効にする。理由は sound.js の unlock を参照（pointerdown では iPhone で鳴らない）
  for (const t of ['touchend', 'click', 'keydown']) document.addEventListener(t, Snd.unlock, { capture: true, passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet === 'sheet' && !busy) { close(); render(); } });

  /* ---- 時間・タブ ---- */
  function beat() { // 開いたまま端末がスリープした場合も、ここで経過時間を拾う
    if (locked) return;
    E.accrueIdle(S, Date.now()); save();
    if (!busy && !sheet && !document.hidden && S.time.pendingMs > 0) resume();
  }
  setInterval(beat, 30000);
  document.addEventListener('visibilitychange', beat);
  addEventListener('pagehide', beat);
  addEventListener('storage', e => { // 2つのタブで遊ぶと上書きし合うため、古いほうを止める
    if (e.key !== NK.Save.KEY || locked) return;
    locked = true; open(`<h2>別のタブで遊んでいます</h2><p class="center">このタブは止めました。ここで続けるには読み込み直してください。</p>${V.btn('reload', '読み込み直す')}`, 'event');
  });
  function applySettings() { Snd.init(S.settings.sound); FX.setCalm(S.settings.calm); }

  if (loaded.status !== 'ok') S.settings.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  applySettings();
  E.accrueIdle(S, Date.now()); save();
  if (loaded.status === 'broken') toast('セーブを読めなかったので、新しく始めます（元のデータは退避しました）');
  NK.debug = () => S; // 検証用
  render(); resume();
  const own = () => Object.keys(S.meta.cats).map(id => 'cat_' + id);
  A.preload(['bg_day', 'bg_sunset', 'bg_night', ...own(), ...NK.FACILITIES.flatMap(f => ['fac_' + f.id, 'cut/fac_' + f.id])]);
})(globalThis.NK = globalThis.NK || {});

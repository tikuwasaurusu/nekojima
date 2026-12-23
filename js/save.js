/* セーブ。形を変えたら SAVE_VERSION を上げ、MIGRATE[旧版] に変換を書く */
(function (NK) {
  NK.SAVE_VERSION = 5;
  const KEY = 'nekojima-save', BAD = 'nekojima-save-broken';
  const MIGRATE = {
    1: s => { // 開拓の証（セットの永続化）を追加。遊んでいる途中のシーズンでそろっている分は認める
      s.meta.sets = {};
      if (s.season) for (const t of NK.Engine.doneSets(s.season)) s.meta.sets[t.id] = true;
      s.v = 2; return s;
    },
    2: s => { s.meta.ranks.SS = 0; s.v = 3; return s; }, // ランクSSを追加
    3: s => { s.meta.guided = !!(s.season || s.meta.stats.seasons || s.meta.stats.packs); s.v = 4; return s; }, // はじめての案内。もう遊んでいる人には出さない
    4: s => { s.meta.stats.casts = s.meta.stats.perfects = 0; if (s.season) s.season.dry = 0; s.v = 5; return s; }, // 漁のタイミングバー
  };
  const valid = s => !!(s && s.meta && s.meta.cats && s.meta.gacha && s.settings && s.time && Number.isFinite(s.time.lastSeen));
  function parse(text) {
    let s = JSON.parse(text);
    if (s.v > NK.SAVE_VERSION) throw new Error('新しい版のセーブ');
    while (s.v < NK.SAVE_VERSION) { if (!MIGRATE[s.v]) throw new Error('変換できない版'); s = MIGRATE[s.v](s); }
    if (s.v !== NK.SAVE_VERSION || !valid(s)) throw new Error('壊れたセーブ');
    return s;
  }
  // 戻り値 status: ok / new / broken（退避して新規） / off（保存できない環境）
  function load(storage, now) {
    let text = null;
    try { text = storage.getItem(KEY); } catch (e) { return { state: NK.Engine.newState(now), status: 'off' }; }
    if (!text) return { state: NK.Engine.newState(now), status: 'new' };
    try { return { state: parse(text), status: 'ok' }; } catch (e) {
      try { storage.setItem(BAD, text); } catch (_) { /* 退避できなくても続行 */ }
      return { state: NK.Engine.newState(now), status: 'broken' };
    }
  }
  function save(storage, S) { try { storage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
  function clear(storage) { try { storage.removeItem(KEY); } catch (e) { /* 何もしない */ } }
  NK.Save = { KEY, BAD, MIGRATE, load, save, clear, parse };
})(globalThis.NK = globalThis.NK || {});

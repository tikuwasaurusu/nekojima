/* シード付き乱数。状態は整数1つなので、そのままセーブできる */
(function (NK) {
  function hash(str) {
    let h = 2166136261;
    for (const c of String(str)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
    h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }
  // box[key] に乱数の状態を持つ（mulberry32）
  function stream(box, key) {
    const next = () => {
      let t = box[key] = (box[key] + 0x6D2B79F5) | 0;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.int = n => Math.floor(next() * n);
    next.pick = a => a[next.int(a.length)];
    next.weighted = (items, w) => {
      let r = next() * items.reduce((s, x) => s + w(x), 0);
      for (const x of items) if ((r -= w(x)) < 0) return x;
      return items[items.length - 1];
    };
    next.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = next.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    next.round = x => { const f = Math.floor(x); return f + (next() < x - f ? 1 : 0); }; // 端数は確率で切り上げ
    return next;
  }
  // 今日の島の日付は、全員が同じになるよう日本時間で固定
  const dateKey = now => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const randomSeed = () => Math.random().toString(36).slice(2, 10);
  NK.RNG = { hash, stream, dateKey, randomSeed };
})(globalThis.NK = globalThis.NK || {});

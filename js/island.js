/* 島の絵。施設の場所・空き地・段階ごとの飾り・祭りの飾り・猫の散歩。状態は変えない（表示だけ） */
(function (NK) {
  const E = NK.Engine, A = NK.Assets, W = 345, H = 156;
  // 施設の場所 [中心の左%, 足もとの下%, 幅px]。背景の草地と砂浜に合わせてある
  const SPOT = { cave: [63, 62, 46], watchtower: [36, 63, 42], balloon: [82, 57, 46], cafe: [19, 47, 50], onsen: [50, 41, 50], lighthouse: [92, 29, 44], pier: [8, 20, 52], market: [30, 15, 50], hammock: [72, 21, 52] };
  // 猫が歩く場所。施設の足もとの手前や、あいだの草地
  const WAY = [[17, 27], [23, 40], [36, 41], [40, 25], [43, 12], [55, 13], [58, 27], [63, 41], [75, 45], [80, 13], [60, 52], [48, 58]];
  const HOME = [[41, 24], [58, 25], [24, 36]]; // 動きを止めているときの立ち位置
  const STAGE = [[0, '無人島'], [1, '小さな入り江'], [3, '猫の集落'], [5, 'にぎわいの島'], [8, '猫の港町'], [12, '猫たちの楽園']];
  const stageOf = s => { const n = E.level(s) - 1; let k = 0; STAGE.forEach(([at], i) => { if (n >= at) k = i; }); return k; }; // 施設の数＋そろえたセットの数
  const isFest = s => !!s.result || s.day >= NK.CONFIG.season.days;

  /* ---- 飾り（SVG） ---- */
  const at = (x, y, body, k) => `<g transform="translate(${x} ${y})${k ? ` scale(${k})` : ''}">${body}</g>`;
  const flower = (x, y, c) => at(x, y, `<path d="M0 0v5" stroke="#4e8a3c"/><g fill="${c}"><circle cx="-2" cy="-1" r="2"/><circle cx="2" cy="-1" r="2"/><circle cy="-3" r="2"/><circle cy="1" r="2"/></g><circle cy="-1" r="1.3" fill="#ffe27a"/>`);
  const flag = (x, y, c) => at(x, y, `<path d="M0 0v-17" stroke="#7a5230" stroke-width="1.6"/><path class="wave" d="M0-17l12 3.5-12 4z" fill="${c}"/>`);
  const tree = (x, y, k) => at(x, y, '<ellipse rx="9" ry="2.4" fill="#0002"/><path d="M-1.6 0h3.2l-.6-9h-2z" fill="#8a5d38"/><circle cx="-5" cy="-12" r="6" fill="#5f9d45"/><circle cx="5" cy="-12" r="6" fill="#579340"/><circle cy="-17" r="7" fill="#74b352"/>', k);
  const boat = (x, y, c, k) => at(x, y, `<g class="boat"><path d="M-12 0h24l-4 6h-16z" fill="#9a6238"/><path d="M0-1v-19" stroke="#6b4526" stroke-width="1.4"/><path d="M1.5-19l11 16h-11z" fill="#fffaf0"/><path d="M-1-16v13h-8z" fill="${c}"/><path d="M-15 7q4 2 8 0t8 0 8 0 6 0" fill="none" stroke="#fff9" stroke-width="1.2"/></g>`, k);
  const lamp = (x, y) => at(x, y, '<g class="lit"><circle r="9" class="halo" fill="url(#lamp)"/><rect x="-2.5" y="-4" width="5" height="6.5" rx="1" fill="#ffd977" stroke="#6b4526"/></g><path d="M0 3v11" stroke="#6b4526" stroke-width="1.6"/>');
  const COL = ['#e2574c', '#f2b632', '#3f8fb5', '#6faa4e', '#b06fd6'];
  // 2点のあいだにたるませた紐。旗か提灯を等間隔に下げる
  function rope(x1, y1, x2, y2, sag, n, lantern) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag * 2; let o = `<path d="M${x1} ${y1}Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="#7a5230" stroke-width="1.1"/>`;
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1), u = 1 - t, x = (u * u * x1 + 2 * u * t * mx + t * t * x2).toFixed(1), y = (u * u * y1 + 2 * u * t * my + t * t * y2).toFixed(1);
      o += lantern ? at(x, y, '<g class="lit"><circle cy="6" r="11" class="halo" fill="url(#lamp)"/><rect x="-1.8" y="0" width="3.6" height="1.6" fill="#5a3a20"/><ellipse cy="5.8" rx="4.6" ry="4.8" fill="#e8492f"/><path d="M-4.3 4.500h8.600M-4.3 7.200h8.6" stroke="#ffb27a" stroke-width=".7"/><rect x="-1.8" y="10" width="3.6" height="1.4" fill="#5a3a20"/></g>') : at(x, y, `<path d="M-4 0h8l-4 8z" fill="${COL[i % 5]}"/>`);
    }
    return o;
  }
  // 段階ごとに足していく。[うしろに描くもの, 手前（上のほう）に描くもの]
  const DECOR = [
    ['', ''],
    [flower(60, 108, '#ff9bb0') + flower(70, 112, '#fff') + flower(180, 116, '#ffd35c') + flower(232, 110, '#ff9bb0') + flower(280, 90, '#fff') + flag(48, 132, '#e2574c'), ''],
    [tree(148, 60, .9) + tree(262, 60, .8) + flower(112, 70, '#fff') + flower(120, 74, '#ff9bb0') + flower(205, 72, '#ffd35c') + boat(316, 148, '#e2574c', .8), rope(82, 25, 210, 24, 7, 9)],
    [tree(36, 74, .85) + tree(322, 84, .8) + lamp(134, 92) + lamp(212, 92) + boat(22, 45, '#f2b632', .6) + flag(300, 116, '#3f8fb5') + flower(150, 136, '#ff9bb0') + flower(196, 138, '#fff') + flower(90, 88, '#ffd35c'), rope(210, 24, 318, 30, 7, 7)],
    [boat(330, 46, '#3f8fb5', .6) + lamp(78, 98) + lamp(272, 98) + flag(170, 142, '#6faa4e') + flag(120, 142, '#f2b632') + flower(40, 84, '#ff9bb0') + flower(250, 128, '#ffd35c'), rope(4, 30, 82, 25, 6, 5, true)],
    [boat(300, 22, '#b06fd6', .45) + flower(140, 78, '#b06fd6') + flower(222, 80, '#ff9bb0') + flower(168, 90, '#fff') + flower(104, 128, '#b06fd6') + `<path d="M62 60A110 78 0 0 1 282 60" fill="none" stroke="#ff8a7a55" stroke-width="4"/><path d="M66 60A106 74 0 0 1 278 60" fill="none" stroke="#ffe27a66" stroke-width="4"/><path d="M70 60A102 70 0 0 1 274 60" fill="none" stroke="#7ec8e866" stroke-width="4"/>`, rope(82, 10, 318, 12, 7, 13, true)],
  ];
  const GLOW = '<defs><radialGradient id="lamp"><stop stop-color="#ffe89a"/><stop offset="1" stop-color="#ffd25a" stop-opacity="0"/></radialGradient></defs>';
  const svg = (cls, z, body) => body ? `<svg class="${cls}" style="z-index:${z}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${GLOW}${body}</svg>` : '';
  const garland = () => `<svg class="garland" viewBox="0 0 340 40" aria-hidden="true">${GLOW}${rope(-6, 2, 116, 2, 8, 5, true)}${rope(116, 2, 226, 2, 8, 5, true)}${rope(226, 2, 346, 2, 8, 5, true)}</svg>`;
  const burst = (x, y, c, d) => { let o = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; o += `<circle cx="${(Math.cos(a) * 15).toFixed(1)}" cy="${(Math.sin(a) * 15).toFixed(1)}" r="1.7"/><circle cx="${(Math.cos(a) * 8).toFixed(1)}" cy="${(Math.sin(a) * 8).toFixed(1)}" r="1.1"/>`; } return at(x, y, `<g class="burst" style="animation-delay:${d}s" fill="${c}">${o}</g>`); };
  const fireworks = () => svg('sc-fw', 1, burst(58, 24, '#ffd35c', 0) + burst(172, 20, '#ff9bb0', 1.1) + burst(288, 26, '#9be0ff', 2.1));

  /* ---- 島 ---- */
  function scene(S, extra) {
    const s = S.season, fest = isFest(s), bg = s.result ? 'bg_night' : s.ap >= 2 ? 'bg_day' : s.ap === 1 ? 'bg_sunset' : 'bg_night', st = stageOf(s), live = !s.result;
    const spots = Object.keys(SPOT).map(id => {
      const [x, y, w] = SPOT[id], f = NK.FAC[id], pos = `style="left:${x}%;bottom:${y}%;width:${w / W * 100}%;z-index:${100 - y}"`;
      if (s.facilities.includes(id)) return `<span class="spot" data-fac="${id}" ${pos} role="img" aria-label="${f.name}">${A.cut('fac_' + id, f.icon)}</span>`;
      return live ? `<button type="button" class="spot plot" data-fac="${id}" data-act="go" data-arg="build" ${pos} aria-label="空き地：${f.name}が建つ場所。押すと建築へ">${A.cut('fac_' + id, f.icon)}<i>🔨</i></button>` : '';
    }).join('');
    const cats = s.party.map((id, i) => `<span class="stroll" data-i="${i}">${A.cut('cat_' + id, '🐱')}</span>`).join('');
    const deco = i => DECOR.slice(0, st + 1).map((d, k) => d[i] ? `<g class="dk${k}">${d[i]}</g>` : '').join('');
    return `<div class="sc ${bg.replace('bg_', 'sc-')}${fest ? ' sc-fest' : ''}" data-stage="${st}">${A.bg(bg)}${fest && bg === 'bg_night' ? fireworks() : ''}${svg('sc-deco', 2, deco(0))}${spots}${cats}${svg('sc-top', 30, (fest ? DECOR.slice(0, Math.min(st, 4) + 1).map(d => d[1]).join('') : deco(1)) + (fest ? rope(-6, 4, 116, 4, 8, 6, true) + rope(116, 4, 230, 4, 8, 6, true) + rope(230, 4, 351, 4, 8, 6, true) : ''))}</div>${extra || ''}`;
  }
  const sceneKey = S => { const s = S.season; return [Object.keys(S.meta.sets), s.result ? 'end' : Math.min(2, s.ap), isFest(s), s.facilities, s.party].join('|'); };
  // いま建てられる空き地に金づちの印を出す（島を描き直さずに付け替える）
  function marks(box, S) { for (const e of box.querySelectorAll('.plot')) e.classList.toggle('can', E.canAct(S) && E.affordable(S, E.buildCost(S, e.dataset.fac))); }

  /* ---- 猫の散歩：ゆっくり歩いて、ときどき止まる ---- */
  const place = {}; let run = 0;
  const free = i => { const used = Object.keys(place).filter(k => +k !== i).map(k => place[k]); const l = WAY.filter(p => !used.some(u => Math.hypot(u[0] - p[0], (u[1] - p[1]) / 2) < 9)); return l[Math.floor(Math.random() * l.length)]; };
  function put(el, p, ms) { el.style.transition = ms ? `left ${ms}ms linear,bottom ${ms}ms linear,z-index ${ms}ms linear` : 'none'; el.style.left = p[0] + '%'; el.style.bottom = p[1] + '%'; el.style.zIndex = 100 - p[1]; }
  function walk(box, still) { // 島を描き直したときや設定を変えたときに呼ぶ。前の散歩は止まる
    const me = ++run;
    for (const el of box.querySelectorAll('.stroll')) {
      const i = +el.dataset.i; el.classList.remove('mv');
      if (still) { delete place[i]; put(el, HOME[i]); continue; }
      place[i] = place[i] || HOME[i]; put(el, place[i]);
      const step = () => {
        if (me !== run || !el.isConnected) return;
        const from = place[i], to = free(i), d = Math.hypot(to[0] - from[0], (to[1] - from[1]) / 2), ms = Math.round(d * 130); // 島の端から端まで約10秒
        place[i] = to; el.classList.toggle('left', to[0] < from[0]); el.classList.add('mv'); put(el, to, ms);
        setTimeout(() => { if (me !== run) return; el.classList.remove('mv'); setTimeout(step, 1200 + Math.random() * 3200); }, ms);
      };
      setTimeout(step, 500 + i * 900);
    }
  }
  function born(box, id) { // 建った瞬間：上から降りて跳ね、光の輪と星が広がる
    const e = box.querySelector(`.spot[data-fac="${id}"]`); if (!e) return;
    e.classList.add('born'); e.insertAdjacentHTML('beforeend', '<i class="ring"></i>' + [0, 1, 2, 3, 4].map(i => `<i class="star s${i}">✨</i>`).join(''));
    setTimeout(() => { e.classList.remove('born'); e.querySelectorAll('.ring,.star').forEach(x => x.remove()); }, 1600);
  }
  const grow = (box, k) => box.querySelectorAll('.dk' + k).forEach(g => g.classList.add('grow')); // 段階が上がったとき、足された飾りだけふわっと出す
  NK.Island = { scene, sceneKey, marks, walk, born, grow, garland, fireworks, stageOf, isFest, STAGE, SPOT, WAY };
})(globalThis.NK = globalThis.NK || {});

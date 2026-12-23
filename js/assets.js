/* 画像とプレースホルダ。画像が読めたら上に重ね、読めなければ下の絵（色面＋猫の顔＋名前）がそのまま見える */
(function (NK) {
  const status = {}; // name -> 'ok' | 'ng'
  const url = name => NK.CONFIG.assetBase + name + (name.startsWith('cut/') ? '.webp' : NK.CONFIG.assetExt); // cut/ は背景を抜いた島用の画像（tools/cut.py）
  const img = name => status[name] === 'ng' ? '' :
    `<img class="as${status[name] === 'ok' ? ' ok' : ''}" src="${url(name)}" alt="" draggable="false" onload="NK.Assets.done(this,'${name}')" onerror="NK.Assets.fail(this,'${name}')">`;
  function done(el, name) { status[name] = 'ok'; el.classList.add('ok'); }
  function fail(el, name) { status[name] = 'ng'; el.remove(); }

  const face = c => `<svg viewBox="0 0 100 100" aria-hidden="true"><g stroke="#4a4038" stroke-width="3" stroke-linejoin="round">
<path d="M20 46 22 14 44 28Z M80 46 78 14 56 28Z" fill="${c}"/><ellipse cx="50" cy="52" rx="35" ry="29" fill="${c}"/></g>
<g fill="#2b2622" stroke="#fff" stroke-width="1.5"><ellipse cx="37" cy="50" rx="4.5" ry="6"/><ellipse cx="63" cy="50" rx="4.5" ry="6"/></g>
<path d="M46 60h8l-4 4z" fill="#e88b8b" stroke="#4a4038" stroke-width="1"/><path d="M50 64q-5 7-10 2M50 64q5 7 10 2" fill="none" stroke="#4a4038" stroke-width="2"/></svg>`;
  // opt.dark: 未所持のシルエット（画像も読み込まない）
  function cat(id, opt) {
    const c = NK.CAT[id], dark = opt && opt.dark;
    return `<span class="cat ${NK.RARE[c.rare].css}${dark ? ' dark' : ''}" style="--c:${c.color}">${face(dark ? '#5d6470' : c.color)}<b>${dark ? '？？？' : c.name}</b>${dark ? '' : img('cat_' + id)}</span>`;
  }
  // 島の上に置く、背景のない絵。読めなければ絵文字のまま
  const cut = (name, icon) => `<span class="cut"><i>${icon}</i>${img('cut/' + name)}</span>`;
  const facility = (id, dark) => `<span class="facic${dark ? ' dark' : ''}"><i>${NK.FAC[id].icon}</i>${dark ? '' : img('fac_' + id)}</span>`;
  const island = `<svg class="isle" viewBox="0 0 400 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<ellipse cx="200" cy="182" rx="205" ry="52" fill="#ffffff44"/><ellipse cx="200" cy="176" rx="190" ry="46" fill="#ecd7a7"/>
<path d="M40 168Q90 96 160 104 206 48 262 98 330 92 362 168 200 208 40 168Z" fill="#8fbc7e"/><path d="M150 112Q206 48 262 98 228 96 214 112 186 96 150 112Z" fill="#a9cf94"/></svg>`;
  const bg = name => `<div class="bg ${name}">${island}${img(name)}</div>`;
  // 先読み。背景の切り替わりやパック開封で、プレースホルダが一瞬見えるのを防ぐ
  function preload(names) {
    for (const n of names) if (!status[n]) { const i = new Image(); i.onload = () => { status[n] = 'ok'; keep.push(i); }; i.onerror = () => { status[n] = 'ng'; }; i.src = url(n); }
  }
  const keep = [];
  NK.Assets = { cut, img, preload, done, fail, cat, facility, bg, status };
})(globalThis.NK = globalThis.NK || {});

/* 数値設定。バランス調整はこのファイルだけで完結させる。
   【仕様】= 仕様書で決まっている値（変えるときはモカの判断）
   【仮】  = 仕様書に数値が無く、Claudeが仮置きした値 */
(function (NK) {
  NK.CONFIG = {
    // 画像の置き場所
    assetBase: 'assets/',
    assetExt: '.png',

    season: { days: 30, ap: 3, partySize: 3 },                        // 【仕様】
    starters: ['maru', 'sora', 'mugi'],                               // 【仮】初期の固定3匹（漁・探索・接客）
    start: { fish: 100, wood: 4, stone: 4, cloth: 4, firstShells: 10 },// 【仮】firstShellsは初回のみ（=パック1回分）

    kaze: { every: 3, fish: 50 },                                     // everyは【仕様】固定。fishは【仮】行動+1の日のさかな（育った分だけ：覚醒1段階で+20%ぶん=+10）
    specialRequest: 1 / 9,                                            // 【仮】さくら所持時に「依頼」系統の客が来る確率（9系統が均等になる値）

    // 結果開封のレアリティ
    result: {
      rare: 0.15, big: 0.04, legend: 0.008,                           // 【仕様】
      mult: { normal: 1, rare: 2, big: 4, legend: 10 },               // 【仮】
      shells: { normal: 0, rare: 0, big: 1, legend: 4 },              // 【仮】
    },
    chain: { base: 0.35, cap: 0.9, max: 8, mat: 2 },                  // 【仮】大発見時の素材連鎖

    // 初回シーズンだけの後押し。2シーズン目からは通常に戻る
    first: {
      packFish: 400, packShells: 10,                                  // 【仮】パックの値段（通常は750・15）
      facility: [0.5, 0.7, 0.85],                                     // 【仮】1〜3つ目の施設の費用（4つ目からは通常）
      luck: 0.03, luckDays: 10,                                       // 【仮】10日目まで大発見率 +3ポイント
      drought: 10,                                                    // 【仮】パック・建設・大発見がこの回数の行動で1つも無ければ、次の漁・探索・接客は大発見
    },
    // 漁のタイミングバー。外しても減らない
    cast: { perfect: 1.2, good: 1.05, perfectWidth: 0.14, goodWidth: 0.4 }, // 【仮】さかなの倍率と、当たりの幅（バー全体を1とする）

    fish: { base: 34 },                                               // 【仮】
    explore: { base: 5 },                                             // 【仮】
    service: { pop: 12, fish: 8, requestMult: 1.5, requestShell: 1 },// 【仮】
    play: { love: 12, max: 100, maxSkill: 1.25, daily: 1 },           // 【仮】maxSkill=好感度MAXで特技1.25倍【仕様・12/22モカ判断】

    facility: { fishBase: 90, fishStep: 40, matBase: 8, matStep: 1.5, pop: 15, discountCap: 0.6 }, // 【仮】
    sets: { bonus: 0.3, exploreBonus: 1.0 },                          // 【仕様】+30% / 探索2倍

    event: { chance: 0.4, good: 0.5 },                                // 【仮】
    upgrade: { every: 5, choices: 3, rerollShells: 1 },               // everyと3択は【仕様】
    rareUpgrade: { rate: 0.2 },                                       // 【仮】強化1枠ごとにレアが出る確率。ほくと編成時は育ち具合の倍率をかける

    night: {
      mult: [1, 1.5, 2, 3, 5, 8],                                     // 【仕様】8は「うみのぬし」編成時のみ
      // 続ける期待値÷確定する値が、どの編成・どの段でも0.95〜1.25に収まるように決めた値（verify.cjs が総当たりで確認）
      storm: [0.45, 0.45, 0.50, 0.61, 0.65],                          // 【仮】n段目へ進むときの嵐の確率
      stormMin: 0.2, half: 0.5, base: 10,                             // 【仕様】下限20%・嵐で半減
      grow: 0.15,                                                     // 【仮】嵐の軽減（ほし・ふぶき・うみのぬし）が育ちで伸びる割合。1なら他の特技と同じ伸び
    },
    jackpot: { start: 80, normal: 6 },                               // 【仮】

    pack: {
      size: 5,                                                        // 【仕様】
      rate: { 3: 0.70, 4: 0.20, 5: 0.09, L: 0.01 },                   // 【仕様】
      pity5: 30, pityL: 50,                                           // 【仕様】枚数
      firstShells: 10,                                                // 初回の1パックだけの値段（最初に渡す貝と同じ）
      fish: 750, shells: 15,                                         // 【仮】
      dupePoints: { 3: 1, 4: 3, 5: 10, L: 30 },                       // 【仮】覚醒MAX後の被り
    },
    awake: { max: 5, step: 0.2 },                                     // 【仕様】
    legendSet: 0.2,                                                   // 【仕様】

    idle: { capHours: 8, perHour: 30, minMinutes: 5 },                // capHoursは【仕様】、ほかは【仮】

    rank: { levelPoint: 30, SS: 7700, S: 3500, A: 1700, B: 1000 },               // 【仮】
    rankPoints: { SS: 40, S: 30, A: 20, B: 12, C: 6 },                        // 【仮】島ポイント
    nextBonus: {                                                      // 【仮】次シーズンの初期ボーナス
      SS: { fish: 200, shells: 7 }, S: { fish: 150, shells: 5 }, A: { fish: 100, shells: 3 },
      B: { fish: 60, shells: 2 }, C: { fish: 40, shells: 1 },
    },
    fishPerPoint: 100,                                                // 【仮】シーズン末に余ったさかな→島ポイント
    startFacilityCost: 30,                                            // 【仮】初期施設の解放（島ポイント）
    dailyShells: 5,                                                   // 【仮】今日の島を最後まで遊んだ報酬（1日1回）
    rebirth: { need: 3, bonus: 0.2 },                                 // 【仕様】
  };
})(globalThis.NK = globalThis.NK || {});

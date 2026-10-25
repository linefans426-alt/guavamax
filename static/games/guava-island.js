/* 芭樂島怪獸冒險 Guava Island Monsters
   原創的怪獸收集 RPG：俯視角地圖、草叢遇敵、回合制戰鬥、收服、升級、進化、道館。
   畫面上半部 160×144 是遊戲螢幕，下半部是掌機按鍵（手機可以直接按）。 */
(() => {
  const W = 160, H = 256, SW = 160, SH = 144;
  const FONT = '"Cubic", monospace';
  const SAVE_KEY = "guava-island-save-v1";
  const K = "#241a3a", PAPER = "#fff8ec";
  const PN = "Max";

  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const flipRows = (rows) => rows.map((r) => [...r].reverse().join(""));
  const sprite = (rows, pal, name = "") => {
    const w = rows[0].length;
    rows.forEach((r, i) => { if (r.length !== w) console.error(`[guava-island] 像素圖寬度不一致：${name} 第 ${i} 列`); });
    return PX.sprite(rows, pal);
  };
  const tile = (fn) => {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const x = c.getContext("2d");
    fn((a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); }, x);
    return c;
  };

  // ═════════════════════ 音效 ═════════════════════
  const beep = (...a) => PX.beep(...a);
  const sfx = {
    blip: () => beep(1046, 0.03, "square", 0.035),
    bump: () => beep(90, 0.07, "square", 0.06),
    door: () => { beep(392, 0.05); setTimeout(() => beep(262, 0.08), 60); },
    hit: () => beep(180, 0.12, "sawtooth", 0.08, -120),
    big: () => beep(110, 0.2, "sawtooth", 0.09, -70),
    weak: () => beep(320, 0.08, "triangle", 0.06, -100),
    faint: () => beep(520, 0.5, "square", 0.05, -440),
    alert: () => { beep(880, 0.06); setTimeout(() => beep(1175, 0.1), 70); },
    toss: () => beep(500, 0.22, "triangle", 0.06, 500),
    shake: () => beep(220, 0.05, "square", 0.05),
    stat: (up) => beep(up ? 400 : 760, 0.25, "triangle", 0.06, up ? 500 : -420),
    heal: () => beep(660, 0.25, "triangle", 0.06, 400),
  };
  const jingle = (notes, type = "square", vol = 0.05) => {
    let t = 0;
    for (const [f, d] of notes) { setTimeout(() => f && beep(f, d * 0.9, type, vol), t * 1000); t += d; }
  };
  const J = {
    wild: [[523, .07], [494, .07], [523, .07], [587, .07], [659, .07], [698, .07], [784, .16]],
    trainer: [[392, .08], [523, .08], [659, .08], [784, .08], [1046, .22]],
    heal: [[523, .12], [659, .12], [784, .12], [1046, .12], [784, .12], [1046, .3]],
    level: [[523, .08], [659, .08], [784, .08], [1046, .24]],
    get: [[784, .1], [784, .1], [880, .1], [1046, .3]],
    caught: [[659, .1], [784, .1], [880, .1], [1046, .1], [1318, .3]],
    win: [[523, .1], [523, .1], [523, .1], [659, .3], [587, .1], [659, .1], [784, .4]],
    evolve: [[392, .1], [494, .1], [587, .1], [784, .1], [988, .1], [1175, .4]],
    badge: [[523, .12], [659, .12], [784, .12], [1046, .12], [988, .12], [1046, .12], [1318, .45]],
  };

  // ═════════════════════ 屬性與招式 ═════════════════════
  const TYPE_COLOR = { 平: "#9a9aa8", 苔: "#2fa83a", 熔: "#e8542a", 潮: "#2a8ae0", 雷: "#d8a800", 土: "#a8743a" };
  const CHART = {
    熔: { 苔: 2, 潮: 0.5, 土: 0.5, 熔: 0.5 },
    苔: { 潮: 2, 土: 2, 熔: 0.5, 苔: 0.5 },
    潮: { 熔: 2, 土: 2, 苔: 0.5, 潮: 0.5 },
    雷: { 潮: 2, 土: 0.5, 苔: 0.5, 雷: 0.5 },
    土: { 熔: 2, 雷: 2, 苔: 0.5 },
  };
  const eff = (mt, dt) => (CHART[mt] && CHART[mt][dt]) || 1;
  const STAT_NAME = { atk: "攻擊", def: "防禦", spd: "速度" };
  // p 威力、a 命中（0 = 必中）、pri 先制、foe/self 能力變化、heal 回復比例、drain 吸取一半傷害
  const MOVES = {
    撞擊: { t: "平", p: 40, a: 100 }, 抓: { t: "平", p: 40, a: 100 }, 啄: { t: "平", p: 35, a: 100 },
    快速衝: { t: "平", p: 40, a: 100, pri: 1 }, 咬碎: { t: "平", p: 60, a: 100 }, 夾擊: { t: "平", p: 55, a: 100 },
    翅膀拍: { t: "平", p: 60, a: 100 }, 猛撞: { t: "平", p: 80, a: 85 }, 吸血: { t: "平", p: 35, a: 100, drain: true },
    叫聲: { t: "平", p: 0, a: 100, foe: ["atk", -1] }, 瞪眼: { t: "平", p: 0, a: 100, foe: ["def", -1] },
    吐絲: { t: "苔", p: 0, a: 95, foe: ["spd", -2] }, 閃光: { t: "雷", p: 0, a: 100, foe: ["atk", -1] },
    縮殼: { t: "平", p: 0, a: 0, self: ["def", 1] }, 光合作用: { t: "苔", p: 0, a: 0, heal: 0.5 },
    葉片: { t: "苔", p: 40, a: 100 }, 藤鞭: { t: "苔", p: 60, a: 100 }, 芭樂砲: { t: "苔", p: 85, a: 90 },
    火花: { t: "熔", p: 40, a: 100 }, 炭火: { t: "熔", p: 60, a: 100 }, 熔岩爆: { t: "熔", p: 85, a: 90 },
    水泡: { t: "潮", p: 40, a: 100 }, 浪花: { t: "潮", p: 60, a: 100 }, 海嘯: { t: "潮", p: 85, a: 90 },
    電光: { t: "雷", p: 40, a: 100 }, 雷擊: { t: "雷", p: 70, a: 95 },
    落石: { t: "土", p: 50, a: 90 }, 地震: { t: "土", p: 85, a: 100 },
  };

  // ═════════════════════ 怪獸圖鑑（全部原創） ═════════════════════
  const MONPAL = { K, W: "#fff1e8", P: "#ff77a8", Y: "#ffec27", R: "#ff004d", O: "#ffa300" };
  const LEARN = {
    sprout: [[1, "撞擊"], [1, "叫聲"], [5, "葉片"], [9, "光合作用"], [13, "藤鞭"], [22, "芭樂砲"]],
    coal: [[1, "撞擊"], [1, "瞪眼"], [5, "火花"], [9, "快速衝"], [13, "炭火"], [22, "熔岩爆"]],
    oyster: [[1, "撞擊"], [1, "縮殼"], [5, "水泡"], [9, "夾擊"], [13, "浪花"], [22, "海嘯"]],
    boba: [[1, "撞擊"], [1, "叫聲"], [6, "快速衝"], [10, "咬碎"], [16, "猛撞"]],
    worm: [[1, "撞擊"], [1, "吐絲"], [5, "葉片"], [8, "閃光"], [11, "吸血"], [14, "藤鞭"]],
  };
  const DEX = [
    { id: "sprout", name: "芭芽", type: "苔", base: [50, 49, 52, 45], cr: 45, xp: 64, evo: [16, "beast"], learn: LEARN.sprout,
      desc: "芭樂園裡剛發芽的小怪獸。頭上的葉子曬到太陽，就會開心地搖來搖去。",
      pal: { G: "#008751", L: "#8be04a", D: "#3aa858" },
      spr: [
        ".......GG.......", "......GLG.......", ".......G........", "....KKKKKKKK....",
        "...KLLLLLLLLK...", "..KLLLLLLLLLLK..", "..KLWKLLLLWKLK..", "..KLKKLLLLKKLK..",
        "..KLPLLLLLLPLK..", "..KLLLLKKLLLLK..", "..KLLLLLLLLLLK..", "...KLLLLLLLLK...",
        "...KDLLLLLLDK...", "....KKDKKDKK....", ".....KK..KK.....", "................"] },
    { id: "beast", name: "芭樂獸", type: "苔", base: [75, 72, 78, 60], cr: 45, xp: 150, learn: LEARN.sprout,
      desc: "長大後頭上冒出兩片硬葉子。生氣的時候，會從嘴巴射出熟透的芭樂。",
      pal: { G: "#008751", L: "#8be04a", D: "#3aa858" },
      spr: [
        "..GG........GG..", "..GLG......GLG..", "...GKKKKKKKKG...", "...KLLLLLLLLK...",
        "..KLLLLLLLLLLK..", ".KLLWKLLLLWKLLK.", ".KLLKKLLLLKKLLK.", ".KLPLLLLLLLLPLK.",
        ".KLLLKWKKWKLLLK.", ".KDLLLKKKKLLLDK.", "..KDLLLLLLLLDK..", "..KLDLLLLLLDLK..",
        "...KDDLLLLDDK...", "..KKDKK..KKDKK..", "..KKK......KKK..", "................"] },
    { id: "coal", name: "炭丸", type: "熔", base: [44, 56, 43, 62], cr: 45, xp: 64, evo: [16, "kiln"], learn: LEARN.coal,
      desc: "身體像一塊燒紅的木炭，摸起來暖呼呼的，冬天特別受歡迎。",
      pal: { A: "#5f574f" },
      spr: [
        ".......R........", "......ROR.......", "......OYO.......", "....KKKOKKK.....",
        "...KAAAAAAAK....", "..KAAAAAAAAAK...", "..KAWKAAAWKAK...", "..KAKKAAAKKAK...",
        "..KAOAAAAAOAK...", "..KAAAKOKAAAK...", "..KAOAAAAAAAK...", "...KAAAAOAAK....",
        "....KKAAAKK.....", "....KK...KK.....", "................", "................"] },
    { id: "kiln", name: "窯獅", type: "熔", base: [66, 82, 62, 82], cr: 45, xp: 150, learn: LEARN.coal,
      desc: "鬃毛是永遠不會熄滅的火焰。據說老窯場的第一把火，就是牠點起來的。",
      pal: { A: "#5f574f" },
      spr: [
        "..R..R...R..R...", "..ROROR.ROROR...", ".ROOOOKKKKOOOR..", ".ROOKAAAAAAKOOR.",
        "ROOKAAAAAAAAKOOR", "ROKAWKAAAAWKAKOR", "ROKAKKAAAAKKAKOR", ".RKAOAAAAAAOAKR.",
        ".RKAAAKYYKAAAKR.", "..ROKAAKKAAKOR..", "...RKAAAAAAKR...", "...KAAKAAKAAK...",
        "..KAAKKAAKKAAK..", "..KAAK.KK.KAAK..", "..KKKK....KKKK..", "................"] },
    { id: "oyster", name: "蚵寶", type: "潮", base: [48, 48, 60, 43], cr: 45, xp: 64, evo: [16, "general"], learn: LEARN.oyster,
      desc: "最喜歡躲在殼裡睡覺。殼裡那顆圓圓的珍珠，其實就是牠的臉。",
      pal: { B: "#29adff", L: "#a8e0ff" },
      spr: [
        "................", "....KKKKKKKK....", "...KBBBBBBBBK...", "..KBLBBLBBLBBK..",
        "..KBBBBBBBBBBK..", ".KKKKKKKKKKKKKK.", ".KWWWWWWWWWWWWK.", ".KWWKWWWWWWKWWK.",
        ".KWPWWWKKWWWPWK.", ".KWWWWWWWWWWWWK.", ".KKKKKKKKKKKKKK.", "..KBBBBBBBBBBK..",
        "..KBLBBLBBLBBK..", "...KBBBBBBBBK...", "....KKKKKKKK....", "................"] },
    { id: "general", name: "蚵將", type: "潮", base: [72, 74, 86, 58], cr: 45, xp: 150, learn: LEARN.oyster,
      desc: "戴著鐵殼頭盔的海邊守衛。一對大鉗子連石頭都夾得碎。",
      pal: { B: "#29adff", L: "#a8e0ff", N: "#1d2b53" },
      spr: [
        ".......Y........", "......KYK.......", "...KKKKKKKKKK...", "..KNBBBBBBBBNK..",
        ".KNBLBBLBBLBBNK.", ".KNNNNNNNNNNNNK.", "KKWWKWWWWWWKWWKK", "KWWKKWWWWWWKKWWK",
        "KWPWWWKWWKWWWPWK", "KWWWWWWKKWWWWWWK", "KKKKKKKKKKKKKKKK", "RK.KNBBBBBBNK.KR",
        "RRK.KNLBBLNK.KRR", ".RR..KKKKKK..RR.", "................", "................"] },
    { id: "boba", name: "珍珠鼠", type: "平", base: [35, 50, 35, 70], cr: 255, xp: 50, evo: [12, "milktea"], learn: LEARN.boba,
      desc: "身上的黑色斑點看起來像珍珠。最喜歡偷喝夜市攤位上的飲料。",
      pal: { T: "#c88a5a", D: "#3a2a20" },
      spr: [
        "..KKK......KKK..", ".KTPTK....KTPTK.", ".KTTTKKKKKKTTTK.", "..KKTTTTTTTTKK..",
        "..KTTTTTTTTTTK..", ".KTTWKTTTTWKTTK.", ".KTTKKTTTTKKTTK.", ".KTPTTTKKTTTPTK.",
        ".KTTTTTTTTTTTTK.", "..KTTDTTTTDTTK..", "..KTTTTDTTTTTK..", "...KTTTTTTTTK.KK",
        "...KKTKKKKTKKKK.", "....KK....KK....", "................", "................"] },
    { id: "milktea", name: "奶茶鼠", type: "平", base: [60, 76, 58, 92], cr: 90, xp: 120, learn: LEARN.boba,
      desc: "頭上插著一根吸管。據說會用吸管偷偷吸走對手的力氣。",
      pal: { T: "#c88a5a", M: "#e0b88a", D: "#3a2a20", S: "#ff77a8" },
      spr: [
        ".......KS.......", "KKK....KS....KKK", "KTPK...KS...KTPK", "KTTKKKKKKKKKKTTK",
        ".KKMMMMMMMMMMKK.", ".KMMMMMMMMMMMMK.", "KMMWKMMMMMMWKMMK", "KMMKKMMMMMMKKMMK",
        "KMPMMMMKKMMMMPMK", "KMMMMMMMMMMMMMMK", ".KMDMMDMMDMMDMK.", ".KMMDMMDMMDMMMK.",
        "..KMMMMMMMMMMK.K", "..KKMKKKKKKMKKK.", "...KK......KK...", "................"] },
    { id: "chick", name: "雞排雀", type: "平", base: [40, 45, 40, 58], cr: 255, xp: 50,
      learn: [[1, "啄"], [1, "叫聲"], [5, "快速衝"], [11, "翅膀拍"], [18, "猛撞"]],
      desc: "羽毛像炸得酥酥脆脆的麵衣。牠飛過的地方，都會留下一股香味。",
      pal: { D: "#ab5236", B: "#7a3a1a" },
      spr: [
        "................", "......KKKK......", ".....KOOOOK.....", "....KOOOOOOK....",
        "....KOWKOOOKK...", "....KOKKOOOYYK..", "....KOOOOOOKK...", "...KKOOOOOOK....",
        "..KBKODODOOOK...", ".KBBKOODODOOK...", ".KBBBKODODOK....", "..KKKKOOOOOK....",
        "....KKKKKKK.....", "......Y..Y......", ".....YY.YY......", "................"] },
    { id: "worm", name: "芭樂蟲", type: "苔", base: [42, 32, 38, 40], cr: 255, xp: 40, evo: [7, "moth"], learn: LEARN.worm,
      desc: "躲在芭樂葉底下的小毛毛蟲。啃葉子的時候會發出沙沙沙的聲音。",
      pal: { L: "#8be04a" },
      spr: [
        "................", "................", "..........K.K...", "..........K.K...",
        ".........KKKKK..", "........KLLLLLK.", "........KLWKLWK.", "..KKK...KLKKLKK.",
        ".KLLLKKKKLLLLK..", "KLPLLKLLKLPLK...", "KLLLKLPLLKLLK...", ".KKKKLLLKKKK....",
        "..K.KKKKK.K.....", "................", "................", "................"] },
    { id: "moth", name: "芭蛾", type: "苔", base: [60, 52, 55, 72], cr: 120, xp: 110, learn: LEARN.worm,
      desc: "粉綠色的大翅膀會灑下亮晶晶的鱗粉，喜歡在夜晚的果園裡飛舞。",
      pal: { L: "#8be04a", G: "#3aa858", D: "#1f6e3a" },
      spr: [
        "...K........K...", "....K......K....", ".KKK.KKKKKK.KKK.", "KPPPKKLLLLKKPPPK",
        "KPLPPKLWWLKPPLPK", "KPPPPKLKKLKPPPPK", "KPPLPPKLLKPPLPPK", ".KPPPPKLLKPPPPK.",
        "..KKKKKLLKKKKK..", "..KGGGKLLKGGGK..", ".KGGLGKLLKGLGGK.", ".KGGGGKDDKGGGGK.",
        "..KKKK.KK.KKKK..", "................", "................", "................"] },
    { id: "firefly", name: "火金姑", type: "雷", base: [40, 55, 40, 80], cr: 150, xp: 70,
      learn: [[1, "撞擊"], [1, "閃光"], [6, "電光"], [11, "快速衝"], [16, "雷擊"]],
      desc: "夏天夜晚溪邊的小燈。尾巴的光會放出一點點電，摸到會麻麻的。",
      pal: { A: "#3a3a5a", C: "#c2e8ff" },
      spr: [
        "................", "...K......K.....", "....K....K......", ".....KKKK.......",
        "....KAAAAK......", "....KWKKWK......", "..KKKAAAAKKK....", ".KCCKAAAAKCCK...",
        ".KCCCKAAKCCCK...", "..KKKYYYYKKK....", "....KYYYYYK.....", "....KYWWYYK.....",
        "....KYYYYYK.....", ".....KYYYK......", "......KKK.......", "................"] },
    { id: "lion", name: "石獅仔", type: "土", base: [50, 65, 85, 25], cr: 150, xp: 75,
      learn: [[1, "撞擊"], [1, "縮殼"], [6, "落石"], [12, "咬碎"], [19, "地震"]],
      desc: "在廟口守了好幾百年的石獅子。某一天，牠突然自己動了起來。",
      pal: { S: "#83769c", A: "#c2c3c7" },
      spr: [
        "...KKKKKKKKK....", "..KSSSKSSSSSK...", ".KSSKSSSSKSSSK..", ".KSKAAAAAAAKSK..",
        ".KSAWKAAAWKASK..", ".KSAKKAAAKKASK..", ".KSAAARRRAAASK..", ".KSAAKWKWKAASK..",
        "..KSAAAAAAASK...", "...KKSSSSSKKK...", "..KAAKAAAKAAK...", "..KAAKAAAKAAK...",
        "..KAAKKKKKAAK...", "..KKKK...KKKK...", "................", "................"] },
    { id: "bat", name: "夜燈蝠", type: "雷", base: [42, 52, 42, 74], cr: 150, xp: 68,
      learn: [[1, "吸血"], [1, "叫聲"], [7, "電光"], [12, "咬碎"], [17, "雷擊"]],
      desc: "肚子像一盞小燈籠。在漆黑的山洞裡，會替迷路的人照亮回家的路。",
      pal: { N: "#5a4a8a" },
      spr: [
        "................", "..K..........K..", ".KNK..KKKK..KNK.", ".KNNKKNNNNKKNNK.",
        "KNNNNKWNNWKNNNNK", "KNKNNKNNNNKNNKNK", "KK.KNKYYYYKNK.KK", "....KKYWWYKK....",
        ".....KYYYYK.....", "......KKKK......", "................", "................",
        "................", "................", "................", "................"] },
    { id: "crab", name: "寄居仔", type: "潮", base: [45, 62, 75, 40], cr: 150, xp: 75,
      learn: [[1, "抓"], [1, "縮殼"], [6, "水泡"], [10, "夾擊"], [15, "浪花"]],
      desc: "背著貝殼到處搬家的小螃蟹。殼越漂亮，走路的樣子就越驕傲。",
      pal: { S: "#ffccaa", L: "#ffa300" },
      spr: [
        "................", "......KKKKK.....", ".....KSSSSSK....", "....KSLSSLSSK...",
        "...KSSSSSSSSSK..", "...KSLSSLSSLSK..", "..KKKKKKKKKKKKK.", ".KRRWKRRRRWKRRK.",
        ".KRRKKRRRRKKRRK.", "KKRRRRRKKRRRRRKK", "KRK.KRRRRRRK.KRK", ".K.K.KK..KK.K.K.",
        "................", "................", "................", "................"] },
    { id: "king", name: "芭樂王", type: "苔", base: [95, 95, 90, 85], cr: 25, xp: 250,
      learn: [[1, "藤鞭"], [1, "光合作用"], [20, "熔岩爆"], [25, "芭樂砲"], [30, "地震"]],
      desc: "芭樂島的傳說怪獸。島上的芭樂樹之所以能結出甜甜的果實，據說都是牠的功勞。",
      pal: { G: "#008751", L: "#8be04a", D: "#3aa858" },
      spr: [
        "....Y..Y..Y.....", "....YKYKYKY.....", "....YYYYYYY.....", "GG.KKKKKKKKK.GG.",
        "GLGKLLLLLLLLKGLG", ".GKLLLLLLLLLLKG.", "GLKLWKLLLLWKLKLG", "GLKLKKLLLLKKLKLG",
        ".GKLPLLLLLLPLKG.", "..KLLLKKKKLLLK..", "..KLLLLLLLLLLK..", "..KDLLLLLLLLDK..",
        "...KDDLLLLDDK...", "....KKKKKKKK....", "....KK....KK....", "................"] },
  ];
  const SP = {};
  DEX.forEach((d, i) => { d.no = i + 1; SP[d.id] = d; d.img = sprite(d.spr, { ...MONPAL, ...d.pal }, d.id); d.imgF = sprite(flipRows(d.spr), { ...MONPAL, ...d.pal }, d.id); });

  const expFor = (lv) => (lv <= 1 ? 0 : Math.floor(0.6 * lv ** 3));
  function calc(m) {
    const b = SP[m.id].base, s = (v) => Math.floor((v * 2 * m.lv) / 100) + 5;
    m.max = Math.floor((b[0] * 2 * m.lv) / 100) + m.lv + 10;
    m.atk = s(b[1]); m.def = s(b[2]); m.spd = s(b[3]);
    return m;
  }
  function makeMon(id, lv) {
    const m = { id, lv, exp: expFor(lv), moves: [] };
    for (const [l, mv] of SP[id].learn) {
      if (l <= lv && !m.moves.includes(mv)) { m.moves.push(mv); if (m.moves.length > 4) m.moves.shift(); }
    }
    calc(m); m.hp = m.max;
    return m;
  }
  const nm = (m) => SP[m.id].name;

  const ITEMS = {
    ball: { name: "封印瓶", price: 100, desc: "丟向野生怪獸，把牠收進瓶子裡。" },
    juice: { name: "芭樂汁", price: 60, heal: 20, desc: "回復 20 點體力。" },
    big: { name: "芭樂原汁", price: 200, heal: 60, desc: "回復 60 點體力。" },
  };
  const ITEM_ORDER = ["ball", "juice", "big"];

  // ═════════════════════ 人物像素圖（用模板＋配色產生） ═════════════════════
  const HEAD = {
    short: {
      down: ["................", ".....KKKKKK.....", "....KHHHHHHK....", "...KHHHHHHHHK...", "...KBBBBBBBBK...", "...KSSSSSSSSK...", "...KSKSSSSKSK...", "...KSKSSSSKSK..."],
      up: ["................", ".....KKKKKK.....", "....KHHHHHHK....", "...KHHHHHHHHK...", "...KHHHHHHHHK...", "...KBBBBBBBBK...", "...KSBBBBBBSK...", "...KSSSSSSSSK..."],
      left: ["................", ".....KKKKKK.....", "....KHHHHHHK....", "...KHHHHHHHHK...", "..KBBBBBHHHHK...", "...KSSSSSHHHK...", "...KSKSSSSHHK...", "...KSKSSSSSHK..."],
    },
    long: {
      down: ["................", ".....KKKKKK.....", "....KHHHHHHK....", "...KHHHHHHHHK...", "..KHHHHHHHHHHK..", "..KHSSSSSSSSHK..", "..KHSKSSSSKSHK..", "..KHSKSSSSKSHK..",
        "..KHHSSSSSSHHK..", "..KHCCCCCCCCHK.."],
      up: ["................", ".....KKKKKK.....", "....KHHHHHHK....", "...KHHHHHHHHK...", "..KHHHHHHHHHHK..", "..KHHHHHHHHHHK..", "..KHHHHHHHHHHK..", "..KHHHHHHHHHHK..",
        "..KHHHHHHHHHHK..", "..KHCCCCCCCCHK.."],
      left: ["................", ".....KKKKKK.....", "....KHHHHHHK....", "...KHHHHHHHHK...", "..KHHHHHHHHHHK..", "...KSSSSHHHHHK..", "...KSKSSSHHHHK..", "...KSKSSSHHHHK..",
        "....KSSSSHHHHK..", "....KKCCCKHHK..."],
    },
  };
  const BODY_D = ["....KSSSSSSK....", "...KCCCCCCCCK...", "..KSCCCCCCCCSK..", "..KSKCCCCCCKSK..", "...KKPPPPPPKK...", "....KPPKKPPK....", "....KKK..KKK....", "................"];
  const BODY_DW = [...BODY_D.slice(0, 6), "....KKK..KPK....", ".........KK....."];
  const BODY_L = ["....KSSSSSSK....", "....KKCCCCK.....", "....KCSSCCK.....", "....KCCCCCK.....", "....KPPPPPK.....", "....KPPKPPK.....", "....KKK.KKK.....", "................"];
  const BODY_LW = [...BODY_L.slice(0, 5), "...KPPK.KPPK....", "...KKK...KKK....", "................"];
  function buildChar(o) {
    const pal = { K, H: o.H, B: o.B || o.H, S: o.S || "#ffccaa", C: o.C, P: o.P };
    const hd = HEAD[o.style];
    const mk = (dir, body) => {
      const head = hd[dir];
      const rows = [...head.slice(0, 8), ...body];
      if (head.length > 8) for (let i = 8; i < head.length; i++) rows[i] = head[i];
      return rows;
    };
    const im = (rows) => sprite(rows, pal, "char");
    const d = mk("down", BODY_D), dw = mk("down", BODY_DW), u = mk("up", BODY_D), uw = mk("up", BODY_DW);
    const l = mk("left", BODY_L), lw = mk("left", BODY_LW);
    return {
      down: [im(d), im(dw), im(flipRows(dw))],
      up: [im(u), im(uw), im(flipRows(uw))],
      left: [im(l), im(lw), im(lw)],
      right: [im(flipRows(l)), im(flipRows(lw)), im(flipRows(lw))],
    };
  }
  const LOOKS = {
    max: { style: "short", H: "#00a050", B: "#006b3a", C: "#ff6a4a", P: "#1d2b53" },
    una: { style: "long", H: "#ffa300", C: "#ff77a8", P: "#1d2b53" },
    grandpa: { style: "short", H: "#e8e8f0", B: "#b8b8c8", C: "#fff1e8", P: "#5f574f" },
    mom: { style: "long", H: "#ab5236", C: "#ffa300", P: "#7e2553" },
    auntie: { style: "long", H: "#5f574f", C: "#83769c", P: "#1d2b53" },
    aide: { style: "short", H: "#1d2b53", B: "#3a4a7a", C: "#fff1e8", P: "#29adff" },
    kid: { style: "short", H: "#ffec27", B: "#d8b800", C: "#29adff", P: "#ab5236" },
    girl: { style: "long", H: "#4a3a5a", C: "#ff77a8", P: "#1d2b53" },
    granny: { style: "long", H: "#c2c3c7", C: "#7e2553", P: "#5f574f" },
    fisher: { style: "short", H: "#ffec27", B: "#c8a000", C: "#29adff", P: "#5f574f" },
    bugboy: { style: "short", H: "#00e436", B: "#008751", C: "#ffec27", P: "#ab5236" },
    aunt: { style: "long", H: "#7e2553", C: "#ff004d", P: "#1d2b53" },
    hiker: { style: "short", H: "#ab5236", B: "#7a3a1a", C: "#ffa300", P: "#5f574f" },
    explorer: { style: "short", H: "#c8b080", B: "#a08850", C: "#008751", P: "#5f574f" },
    guard: { style: "short", H: "#c2c3c7", B: "#9a9aa8", C: "#7e2553", P: "#5f574f" },
    nurse: { style: "long", H: "#ff77a8", C: "#fff1e8", P: "#ff77a8" },
    clerk: { style: "short", H: "#29adff", B: "#1d6fd0", C: "#29adff", P: "#1d2b53" },
    sailor: { style: "short", H: "#fff1e8", B: "#c2c3c7", C: "#fff1e8", P: "#1d2b53" },
    leader: { style: "long", H: "#29adff", C: "#fff1e8", P: "#1d6fd0" },
    visitor: { style: "short", H: "#5f574f", B: "#3a3a3a", C: "#00e436", P: "#1d2b53" },
  };
  const CHARS = {};
  for (const k in LOOKS) CHARS[k] = buildChar(LOOKS[k]);
  const JAR_ROWS = [
    "................", "................", ".....KKKKKK.....", "....KGGGGGGK....",
    "....KKKKKKKK....", ".....KLWLLK.....", "....KLWLLLLK....", "...KLWLLLLLLK...",
    "...KLWLLLLLLK...", "...KLLLLLLLLK...", "...KLLLLLLLLK...", "....KLLLLLLK....",
    ".....KKKKKK.....", "................", "................", "................"];
  const JAR = sprite(JAR_ROWS, { K, G: "#00a050", L: "#a8e0ff", W: "#fff1e8" }, "jar");

  // ═════════════════════ 地圖圖塊 ═════════════════════
  const TP = {
    K, a: "#a8dc78", A: "#78c050", j: "#3f8f3a", J: "#2a6a2a", t: "#8a5a2a", x: "#f6ead2", X: "#d8c8a8",
  };
  const TALL_ROWS = [
    "aaaaaaaaaaaaaaaa", "ajaajaaaajaajaaa", "jAjjAjaajAjjAjaa", "jAAAAjaajAAAAjaa",
    "jAjjAjaajAjjAjaa", "jjAAjjaajjAAjjaa", "ajjjjaaaajjjjaaa", "aaaaaaaaaaaaaaaa",
    "aaaaajaajaaaajaa", "aaaajAjjAjaajAjj", "aaaajAAAAjaajAAA", "aaaajAjjAjaajAjj",
    "aaaajjAAjjaajjAA", "aaaaajjjjaaaajjj", "aaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaa"];
  const TREE_ROWS = [
    "aaaaKKKKKKKKaaaa", "aaKKjjjjjjjjKKaa", "aKjjAAjjjjAAjjKa", "aKjAAAAjjAAAAjKa",
    "KjjAAAjjjjAAAjjK", "KjjjjjjAAjjjjjjK", "KjAAjjAAAAjjAAjK", "KjAAAjjAAjjAAAjK",
    "KjjAjjjjjjjjAjjK", "aKjjjjAAAAjjjjKa", "aKJjjAAAAAAjjJKa", "aaKJJjjjjjjJJKaa",
    "aaaKKKKttKKKKaaa", "aaaaaaKttKaaaaaa", "aaaaaaKttKaaaaaa", "aaaaaKKKKKKaaaaa"];
  const FENCE_ROWS = [
    "aaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaa", "aaaKKaaaaaaKKaaa", "aaKxxKaaaaKxxKaa",
    "KKKxxKKKKKKxxKKK", "xxxxxxxxxxxxxxxx", "XXXxxXXXXXXxxXXX", "KKKxxKKKKKKxxKKK",
    "aaKxxKaaaaKxxKaa", "KKKxxKKKKKKxxKKK", "xxxxxxxxxxxxxxxx", "XXXxxXXXXXXxxXXX",
    "KKKxxKKKKKKxxKKK", "aaKXXKaaaaKXXKaa", "aaaKKaaaaaaKKaaa", "aaaaaaaaaaaaaaaa"];
  const SIGN_ROWS = [
    "aaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaa", "aKKKKKKKKKKKKKKa", "aKxxxxxxxxxxxxKa",
    "aKxKKKKxKKKKxxKa", "aKxxxxxxxxxxxxKa", "aKxKKKxKKKKKxxKa", "aKxxxxxxxxxxxxKa",
    "aKXXXXXXXXXXXXKa", "aKKKKKKKKKKKKKKa", "aaaaaaKttKaaaaaa", "aaaaaaKttKaaaaaa",
    "aaaaaaKttKaaaaaa", "aaaaaKKKKKKaaaaa", "aaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaa"];

  const grassBase = (r) => {
    r(0, 0, 16, 16, TP.a);
    for (const [x, y] of [[3, 3], [11, 6], [5, 11], [13, 13]]) { r(x, y, 1, 1, TP.A); r(x - 1, y + 1, 1, 1, TP.A); r(x + 1, y + 1, 1, 1, TP.A); }
  };
  const roofT = (c1, c2) => tile((r) => {
    r(0, 0, 16, 16, c1);
    for (let y = 0; y < 16; y += 4) {
      r(0, y + 3, 16, 1, c2);
      for (let x = (y / 4) % 2 ? 2 : 0; x < 16; x += 4) r(x, y, 1, 3, c2);
    }
  });
  const wallBase = (r) => { r(0, 0, 16, 16, "#f6ead2"); r(0, 5, 16, 1, "#e6d6b6"); r(0, 10, 16, 1, "#e6d6b6"); r(0, 14, 16, 2, "#c8b48c"); };
  const rockBase = (r, c1, c2, c3) => {
    r(0, 0, 16, 16, c1);
    for (const [x, y, w] of [[1, 2, 5], [9, 1, 5], [4, 7, 6], [12, 8, 3], [0, 12, 4], [7, 12, 6]]) { r(x, y, w, 1, c3); r(x, y + 1, w, 3, c2); }
  };
  const floorBase = (r) => { r(0, 0, 16, 16, "#f4e2bc"); r(0, 7, 16, 1, "#dcc494"); r(0, 15, 16, 1, "#dcc494"); r(5, 0, 1, 7, "#dcc494"); r(12, 8, 1, 7, "#dcc494"); };
  const caveFloor = (r) => { r(0, 0, 16, 16, "#c8a888"); for (const [x, y] of [[2, 3], [10, 2], [6, 9], [13, 12], [3, 13]]) { r(x, y, 2, 1, "#a88868"); r(x, y + 1, 1, 1, "#a88868"); } };

  const TILES = {
    ".": tile(grassBase),
    ",": sprite(TALL_ROWS, TP, "tall"),
    T: sprite(TREE_ROWS, TP, "tree"),
    g: (() => {
      const rows = TREE_ROWS.map((r) => [...r]);
      for (const [x, y] of [[4, 3], [11, 4], [7, 7], [4, 9], [11, 9]]) { rows[y][x] = "h"; rows[y][x + 1] = "h"; rows[y + 1][x] = "h"; rows[y + 1][x + 1] = "i"; }
      return sprite(rows.map((r) => r.join("")), { ...TP, h: "#d8f060", i: "#ff77a8" }, "guava");
    })(),
    F: sprite(FENCE_ROWS, TP, "fence"),
    S: sprite(SIGN_ROWS, TP, "sign"),
    p: tile((r) => { r(0, 0, 16, 16, "#ecd9a8"); for (const [x, y] of [[2, 2], [9, 4], [13, 1], [5, 9], [12, 11], [1, 13], [8, 14]]) r(x, y, 2, 1, "#d4bc84"); }),
    d: tile((r) => { r(0, 0, 16, 16, "#c8925a"); for (let y = 3; y < 16; y += 4) r(0, y, 16, 1, "#8a5a2a"); r(3, 0, 1, 3, "#8a5a2a"); r(11, 4, 1, 3, "#8a5a2a"); r(6, 8, 1, 3, "#8a5a2a"); r(13, 12, 1, 3, "#8a5a2a"); }),
    R: roofT("#e05040", "#a83028"),
    U: roofT("#4a70e0", "#2a4aa8"),
    V: roofT("#ff9a30", "#c86a10"),
    W: tile(wallBase),
    N: tile((r) => { wallBase(r); r(3, 2, 10, 9, K); r(4, 3, 8, 7, "#8fd0ff"); r(4, 3, 3, 2, "#fff1e8"); r(7, 3, 1, 7, K); r(4, 6, 8, 1, K); }),
    D: tile((r) => { wallBase(r); r(3, 1, 10, 15, K); r(4, 2, 8, 14, "#a86a3a"); r(4, 2, 8, 1, "#c88a5a"); r(9, 9, 2, 1, "#ffec27"); }),
    M: tile((r) => rockBase(r, "#b08a68", "#9a7656", "#d0aa84")),
    E: tile((r) => { rockBase(r, "#b08a68", "#9a7656", "#d0aa84"); r(3, 4, 10, 12, K); r(4, 3, 8, 1, K); r(4, 5, 8, 11, "#10131f"); }),
    c: tile((r) => rockBase(r, "#6a4c3a", "#5a3e2e", "#8a6a50")),
    C: tile(caveFloor),
    O: tile((r) => { caveFloor(r); r(3, 0, 10, 10, "#fff1e8"); r(4, 10, 8, 2, "#ffe8b8"); r(5, 12, 6, 2, "#f0d0a0"); }),
    I: tile((r) => { caveFloor(r); r(5, 4, 6, 2, "#f0d0a0"); r(4, 6, 8, 3, "#ffe8b8"); r(3, 9, 10, 7, "#fff1e8"); }),
    X: tile((r) => { r(0, 0, 16, 16, "#e8d8b8"); for (let x = 1; x < 16; x += 4) r(x, 2, 1, 11, "#d8c4a0"); r(0, 0, 16, 2, "#b89878"); r(0, 13, 16, 3, "#a07850"); }),
    o: tile(floorBase),
    m: tile((r) => { floorBase(r); r(1, 3, 14, 12, "#a02840"); r(2, 4, 12, 10, "#d84860"); r(3, 6, 10, 1, "#f08090"); r(3, 11, 10, 1, "#f08090"); }),
    k: tile((r) => { r(0, 0, 16, 16, "#f4e2bc"); r(0, 1, 16, 6, "#fff1e8"); r(0, 7, 16, 1, K); r(0, 8, 16, 7, "#e86a5a"); r(0, 11, 16, 1, "#c84a3a"); r(0, 15, 16, 1, K); r(0, 0, 16, 1, K); }),
    B: tile((r) => {
      r(0, 0, 16, 16, "#8a5a2a"); r(0, 0, 16, 1, K); r(1, 1, 14, 6, "#5a3a1a"); r(1, 9, 14, 6, "#5a3a1a"); r(0, 15, 16, 1, K);
      const cols = ["#ff004d", "#29adff", "#ffec27", "#00e436", "#ff77a8", "#ffa300"];
      for (let i = 0; i < 6; i++) { r(2 + i * 2, 2, 2, 5, cols[i]); r(2 + i * 2, 10, 2, 5, cols[(i + 3) % 6]); }
    }),
    Y: tile((r) => { floorBase(r); r(0, 3, 16, 9, K); r(1, 4, 14, 6, "#c8925a"); r(1, 10, 14, 1, "#8a5a2a"); r(2, 12, 2, 3, "#8a5a2a"); r(12, 12, 2, 3, "#8a5a2a"); }),
    P: tile((r) => { floorBase(r); r(2, 1, 12, 11, K); r(3, 2, 10, 8, "#29adff"); r(4, 3, 4, 2, "#a8e0ff"); r(6, 12, 4, 2, K); r(3, 14, 10, 2, "#c2c3c7"); }),
    G: tile((r) => { r(0, 0, 16, 16, "#bfe0f8"); r(0, 0, 16, 1, "#90c0e8"); r(0, 8, 16, 1, "#90c0e8"); r(0, 0, 1, 16, "#90c0e8"); r(8, 0, 1, 16, "#90c0e8"); }),
    " ": tile((r) => r(0, 0, 16, 16, "#000")),
  };
  TILES.b = tile((r) => { floorBase(r); r(1, 0, 14, 16, K); r(2, 1, 12, 15, "#fff1e8"); r(2, 7, 12, 9, "#29adff"); r(2, 7, 12, 1, "#1d6fd0"); });
  TILES.bTop = tile((r) => { floorBase(r); r(1, 1, 14, 15, K); r(2, 2, 12, 14, "#fff1e8"); r(4, 3, 8, 5, "#e8e0f0"); r(2, 11, 12, 5, "#29adff"); r(2, 11, 12, 1, "#1d6fd0"); });
  const water = (f) => tile((r) => {
    r(0, 0, 16, 16, "#3d8ee0");
    r((2 + f * 3) % 16, 4, 5, 1, "#8fd0ff"); r((10 + f * 3) % 16, 11, 4, 1, "#8fd0ff"); r((6 + f * 3) % 16, 8, 2, 1, "#c8e8ff");
  });
  const WATER = [water(0), water(1), water(2), water(3)];
  const flower = (f) => tile((r) => {
    grassBase(r);
    const fl = (x, y, c) => { r(x, y - 1, 1, 1, c); r(x - 1, y, 1, 1, c); r(x + 1, y, 1, 1, c); r(x, y + 1, 1, 1, c); r(x, y, 1, 1, "#ffec27"); r(x, y + 2, 1, 1, TP.j); };
    const o = f ? 1 : 0;
    fl(4 + o, 3, "#fff1e8"); fl(11 - o, 10, "#ff77a8"); fl(3, 12 - o, "#ff004d"); fl(12, 4 + o, "#fff1e8");
  });
  const FLOWER = [flower(0), flower(1)];

  const SOLID = new Set(["T", "g", "F", "S", "R", "U", "V", "W", "N", "M", "c", "X", "k", "B", "b", "Y", "P", "w", " "]);
  const ROOF = new Set(["R", "U", "V"]), WALL = new Set(["W", "N", "D"]), MTN = new Set(["M", "E"]), CFLOOR = new Set(["C", "O", "I"]);

  // ═════════════════════ 地圖 ═════════════════════
  const T_UNA = { starter: { sprout: "coal", coal: "oyster", oyster: "sprout" } };
  const MAPS = {
    village: {
      name: "芭樂村", border: "T",
      rows: [
        "TTTTTTTTpppTTTTTTT",
        "T.f.....ppp.....fT",
        "T.RRRR..ppp.RRRR.T",
        "T.RRRR..ppp.RRRR.T",
        "T.WNDW..ppp.WDNW.T",
        "T...p...ppp..p...T",
        "T...pppppppppppp.T",
        "T.f....S.....p...T",
        "T......VVVVVVp...T",
        "T.g....VVVVVVp.g.T",
        "T......WNWDNWp...T",
        "T.........pppp...T",
        "Tg.ff.....p...ffgT",
        "Twwww..........ggT",
        "TwwwwF.FFFFFFF.ggT",
        "TTTTTTTTTTTTTTTTTT",
      ],
      warps: [
        { x: 4, y: 4, to: "home", tx: 3, ty: 5, dir: "up" },
        { x: 13, y: 4, to: "unahome", tx: 3, ty: 5, dir: "up" },
        { x: 10, y: 10, to: "lab", tx: 4, ty: 7, dir: "up" },
        { x: 8, y: 0, to: "route1", tx: 5, ty: 17, dir: "up" },
        { x: 9, y: 0, to: "route1", tx: 6, ty: 17, dir: "up" },
        { x: 10, y: 0, to: "route1", tx: 7, ty: 17, dir: "up" },
      ],
      signs: { "7,7": "芭樂村\n種滿芭樂樹的寧靜小村子。" },
      npcs: [
        { id: "kid", x: 14, y: 11, dir: "down", look: "kid", text: "草叢裡常常會跳出野生的怪獸！沒有自己的怪獸，千萬不要走進去喔。" },
        { id: "granny", x: 3, y: 9, dir: "right", look: "granny", text: "那棵是芭樂樹喔。每年都結滿芭樂，大家都說是傳說中的芭樂王在保佑我們。" },
        { id: "fisher", x: 5, y: 13, dir: "left", look: "fisher", text: "這個池塘好像沒有怪獸……也許北邊港口鎮的海裡會有吧？" },
      ],
      triggers: [8, 9, 10].map((x) => ({
        x, y: 1, when: () => !G.flags.starter,
        run: async () => {
          await say("阿公：等一下！Max！");
          await say("阿公：草叢裡有野生怪獸，沒有夥伴陪你太危險了！先到研究所來找我吧！");
          await playerStep("down");
        },
      })),
    },
    home: {
      name: "Max 的家", border: " ",
      rows: ["XXXXXXXX", "BBoooobo", "oooooobo", "ooYYoooo", "oooooooo", "oooooooo", "   mm   "],
      warps: [{ x: 3, y: 6, to: "village", tx: 4, ty: 5, dir: "down" }, { x: 4, y: 6, to: "village", tx: 4, ty: 5, dir: "down" }],
      tileText: { B: "書架上擺滿了漫畫，還有一本《怪獸觀察日記》。", b: "暖呼呼的床。今天可不能再賴床了！", Y: "桌上放著媽媽做的芭樂果醬。" },
      npcs: [{ id: "mom", x: 1, y: 4, dir: "right", look: "mom", talk: momTalk }],
    },
    unahome: {
      name: "Una 的家", border: " ",
      rows: ["XXXXXXXX", "BBoooobo", "oooooobo", "ooYYoooo", "oooooooo", "oooooooo", "   mm   "],
      warps: [{ x: 3, y: 6, to: "village", tx: 13, ty: 5, dir: "down" }, { x: 4, y: 6, to: "village", tx: 13, ty: 5, dir: "down" }],
      tileText: { B: "書架上排滿了閃亮亮的獎盃。", b: "床上放著好幾隻怪獸玩偶。", Y: "桌上有一張寫著「打敗 Max！」的紙條。" },
      npcs: [{
        id: "unamom", x: 1, y: 4, dir: "right", look: "auntie",
        talk: async () => {
          if (!G.flags.lab_done) await say("Una 的媽媽：Una 一大早就跑去阿公的研究所了，說今天要拿到自己的怪獸呢。");
          else if (!G.flags.una2) await say("Una 的媽媽：Una 說要去港口鎮挑戰道館。你們兩個都要加油喔！");
          else await say("Una 的媽媽：聽說 Una 輸給你了？她回來一定又要吵著特訓了，呵呵。");
        },
      }],
    },
    lab: {
      name: "阿公的研究所", border: " ",
      rows: ["XXXXXXXXXX", "BBBBooBBBB", "oooooooooo", "oooYYYoooo", "oooooooooo", "BBooooooBB", "oooooooooo", "oooooooooo", "    mm    "],
      warps: [{ x: 4, y: 8, to: "village", tx: 10, ty: 11, dir: "down" }, { x: 5, y: 8, to: "village", tx: 10, ty: 11, dir: "down" }],
      tileText: {
        B: "書架上擺滿了怪獸的研究資料。",
        Y: () => (G.flags.starter ? "桌上擺著阿公的研究筆記，寫得密密麻麻的。" : "桌上放著三個封印瓶，裡面好像有怪獸！"),
      },
      npcs: [
        { id: "grandpa", x: 4, y: 2, dir: "down", look: "grandpa", talk: grandpaTalk },
        { id: "una", x: 7, y: 4, dir: "left", look: "una", show: () => !G.flags.lab_done,
          talk: async () => { await say(G.flags.starter ? "Una：嘿嘿，我的怪獸很強喔！" : "Una：Max 你好慢喔！我早就到了。快去跟阿公說話啦！"); } },
        { id: "aide", x: 1, y: 6, dir: "right", look: "aide", text: "我是阿公的助手。阿公一直在研究芭樂島上的怪獸，夢想是完成一本完整的圖鑑。" },
      ],
    },
    route1: {
      name: "1號道路", border: "T", edge: (x, y) => (y < 2 ? "M" : "T"),
      rows: [
        "MMMMMMMMMMMMMM",
        "MMMMMMEMMMMMMM",
        "T,,...p..,,,.T",
        "T,,,..p..,,,.T",
        "T.....p......T",
        "T..TT.pppp...T",
        "T..TT....p.f.T",
        "T,,,,,...p...T",
        "T,,,,,..Sp...T",
        "T.......pp...T",
        "TTTTT...p..TTT",
        "T.......p....T",
        "T.ff....p,,,,T",
        "T.......p,,,,T",
        "T..,,,,.p,,,,T",
        "T..,,,,.p....T",
        "T.......p..f.T",
        "TTTT..ppp..TTT",
        "TTTTTpppTTTTTT",
      ],
      warps: [
        { x: 6, y: 1, to: "cave", tx: 7, ty: 16, dir: "up" },
        { x: 5, y: 18, to: "village", tx: 8, ty: 1, dir: "down" },
        { x: 6, y: 18, to: "village", tx: 9, ty: 1, dir: "down" },
        { x: 7, y: 18, to: "village", tx: 10, ty: 1, dir: "down" },
      ],
      signs: { "8,8": "1號道路\n北：神秘山洞　南：芭樂村" },
      enc: [["boba", 2, 4, 40], ["chick", 2, 4, 35], ["worm", 2, 3, 25]],
      npcs: [
        { id: "aunt", x: 1, y: 4, dir: "right", look: "aunt", sight: 5,
          tr: { name: "夜市阿姨", team: [["boba", 5], ["chick", 5]], prize: 20, flag: "t_aunt", before: "我的怪獸都是在夜市長大的，很有活力喔！", after: "哎呀，輸了！改天請你喝珍奶。", lose: "小朋友，要多練習喔！" } },
        { id: "bugboy", x: 12, y: 11, dir: "left", look: "bugboy", sight: 4,
          tr: { name: "捕蟲少年 阿明", team: [["worm", 3], ["worm", 4]], prize: 15, flag: "t_bug", before: "我在芭樂樹下抓到好多芭樂蟲！來比比看！", after: "我的芭樂蟲……下次要讓牠們進化成芭蛾！", lose: "芭樂蟲最棒了！" } },
        { id: "girl", x: 1, y: 16, dir: "right", look: "girl", sight: 7,
          tr: { name: "小學生 小美", team: [["chick", 4]], prize: 15, flag: "t_girl", before: "眼睛對到了！就要對戰！", after: "嗚嗚，雞排雀加油……", lose: "耶！雞排雀最酷了！" } },
        { id: "it_r1", x: 12, y: 6, look: "jar", item: "juice", flag: "it_r1" },
      ],
    },
    cave: {
      name: "神秘山洞", border: "c", cave: true,
      rows: [
        "cccccccccccccOcc",
        "cCCCcccccccccCcc",
        "cCCCcccCCCCCCCCc",
        "cCCCcccCccCccccc",
        "cCCcccCCCCCCCccc",
        "ccCCCCCcccccCccc",
        "ccccccCcccccCCCc",
        "cCCCCCCCCcccccCc",
        "cCcccccCCCCCCCCc",
        "cCcCCCCccccCcccc",
        "cCCCCcCCCCcCCCCc",
        "ccccCcCccCcccCcc",
        "cCCCCcCCCCCCcCcc",
        "cCcccccccccCCCCc",
        "cCCCCCCCcccCcccc",
        "cccccccCCCCCcccc",
        "cccccccCcccccccc",
        "cccccccIcccccccc",
      ],
      warps: [
        { x: 7, y: 17, to: "route1", tx: 6, ty: 2, dir: "down" },
        { x: 13, y: 0, to: "harbor", tx: 4, ty: 1, dir: "down" },
      ],
      enc: [["lion", 6, 8, 35], ["bat", 6, 8, 40], ["firefly", 7, 8, 25]],
      npcs: [
        { id: "guard", x: 2, y: 4, dir: "down", look: "guard", place: (n) => { if (G.flags.guard) { n.x = 1; n.y = 4; n.dir = "right"; } }, talk: guardTalk },
        { id: "king", x: 2, y: 2, dir: "down", look: "king", show: () => !G.flags.king_done, talk: kingTalk },
        { id: "explorer", x: 10, y: 3, dir: "down", look: "explorer", sight: 1,
          tr: { name: "探險家 阿傑", team: [["bat", 7], ["firefly", 8]], prize: 25, flag: "t_exp", before: "這個山洞我已經探險一百次了！讓我看看你的實力！", after: "原來山洞外面也有這麼強的人……", lose: "山洞是我的地盤！" } },
        { id: "hiker", x: 11, y: 12, dir: "down", look: "hiker", sight: 3,
          tr: { name: "登山客 阿山", team: [["lion", 9]], prize: 25, flag: "t_hiker", before: "爬山最需要的就是體力！我的石獅仔超硬的喔！", after: "哈哈哈！輸得好痛快！", lose: "再鍛鍊一下體力吧！" } },
        { id: "it_c1", x: 1, y: 13, look: "jar", item: "ball", flag: "it_c1" },
        { id: "it_c2", x: 14, y: 10, look: "jar", item: "big", flag: "it_c2" },
      ],
    },
    harbor: {
      name: "港口鎮", border: "T", edge: (x, y) => (y < 1 ? "M" : y >= 11 ? "w" : "T"),
      rows: [
        "MMMMEMMMMMMMMMMMMM",
        "T...p...,,,,,,,..T",
        "T...p...,,,,,,,..T",
        "T...pppp.........T",
        "T.RRRR.p...UUUUU.T",
        "T.RRRR.p...UUUUU.T",
        "T.WNDW.p...UUUUU.T",
        "T...p..p...WNDNW.T",
        "T...pppppppppp...T",
        "T.f....S........fT",
        "T..g.........g...T",
        "TddddddddddddddddT",
        "wwwwwwwwdddwwwwwww",
        "wwwwwwwwdddwwwwwww",
        "wwwwwwwwwwwwwwwwww",
        "wwwwwwwwwwwwwwwwww",
      ],
      warps: [
        { x: 4, y: 0, to: "cave", tx: 13, ty: 1, dir: "down" },
        { x: 4, y: 6, to: "center", tx: 4, ty: 6, dir: "up" },
        { x: 13, y: 7, to: "gym", tx: 4, ty: 10, dir: "up" },
      ],
      signs: { "7,9": "港口鎮\n海風吹拂的熱鬧港口。右邊是港口鎮道館。" },
      enc: [["crab", 9, 11, 45], ["chick", 9, 11, 35], ["firefly", 9, 10, 20]],
      tileText: { w: "海水藍藍的，一直延伸到天邊。" },
      npcs: [
        { id: "una2", x: 14, y: 8, dir: "left", look: "una", talk: async () => { await say(G.flags.una2 ? "Una：我才不會就這樣認輸呢！下次一定贏你！" : "Una：Max！"); } },
        { id: "sailor", x: 16, y: 5, dir: "left", look: "sailor", text: "道館館主海風姐是潮屬性的高手。帶苔屬性或雷屬性的怪獸去挑戰，會比較有利喔！" },
        { id: "kid2", x: 3, y: 9, dir: "down", look: "kid", text: "山洞裡的火金姑尾巴會發光，好漂亮！我也好想抓一隻。" },
        { id: "fisher2", x: 9, y: 13, dir: "down", look: "fisher", text: "這片海很深。聽說海底住著很大的怪獸，可是我從來沒釣到過……" },
      ],
      triggers: [{ x: 13, y: 8, when: () => !G.flags.una2, run: una2Battle }],
    },
    center: {
      name: "補給站", border: " ",
      rows: ["XXXXXXXXXX", "oooooooBBB", "kkkkkkkooP", "oooooooooo", "oooooooooo", "YYooooooYY", "oooooooooo", "    mm    "],
      warps: [{ x: 4, y: 7, to: "harbor", tx: 4, ty: 7, dir: "down" }, { x: 5, y: 7, to: "harbor", tx: 4, ty: 7, dir: "down" }],
      tileText: { B: "架子上排滿了芭樂汁。", Y: "軟綿綿的沙發。", P: pcFlow },
      npcs: [
        { id: "nurse", x: 2, y: 1, dir: "down", look: "nurse", talk: nurseTalk },
        { id: "clerk", x: 5, y: 1, dir: "down", look: "clerk", talk: shop },
        { id: "visitor", x: 7, y: 4, dir: "left", look: "visitor", text: "右邊的電腦可以存放多抓到的怪獸。隊伍最多只能帶六隻喔。" },
      ],
    },
    gym: {
      name: "港口鎮道館", border: " ",
      rows: ["XXXXXXXXXX", "GGGGGGGGGG", "GGGGGGGGGG", "wwwGGGGwww", "wwwGGGGGGG", "wwwGGGGwww", "GGGGGGGwww", "GGGGGGGGGG", "wwwGGGGwww", "wwwGGGGwww", "GGGGGGGGGG", "    mm    "],
      warps: [{ x: 4, y: 11, to: "harbor", tx: 13, ty: 8, dir: "down" }, { x: 5, y: 11, to: "harbor", tx: 13, ty: 8, dir: "down" }],
      tileText: { w: "清澈的水池，水面上映著燈光。" },
      npcs: [
        { id: "leader", x: 4, y: 1, dir: "down", look: "leader", talk: leaderTalk },
        { id: "fisher3", x: 8, y: 4, dir: "left", look: "fisher", sight: 4,
          tr: { name: "釣客 老張", team: [["oyster", 12]], prize: 30, flag: "t_fish", before: "我的蚵寶可是在港口釣上來的！", after: "這次是你釣到大魚了！", lose: "大海的力量很厲害吧！" } },
        { id: "sailor2", x: 0, y: 7, dir: "right", look: "sailor", sight: 5,
          tr: { name: "水手 阿海", team: [["crab", 11], ["crab", 12]], prize: 30, flag: "t_sailor", before: "想挑戰海風姐，先過我這關！", after: "浪花也有退潮的時候啊……", lose: "回去再多跑幾趟海吧！" } },
      ],
    },
  };
  const LEADER = { name: "館主 海風姐", team: [["crab", 12], ["general", 14]], prize: 80, flag: "badge", look: "leader" };

  for (const id in MAPS) {
    const m = MAPS[id];
    m.id = id;
    m.w = m.rows[0].length; m.h = m.rows.length;
    m.rows.forEach((r, i) => { if (r.length !== m.w) console.error(`[guava-island] 地圖 ${id} 第 ${i} 列寬度不對`); });
    m.warpAt = {};
    for (const w of m.warps) m.warpAt[w.x + "," + w.y] = w;
    m.npcs = m.npcs || [];
    m.npcs.forEach((n) => { n.home = { x: n.x, y: n.y, dir: n.dir || "down" }; });
  }

  // ═════════════════════ 遊戲狀態 ═════════════════════
  const newSave = () => ({
    party: [], box: [], bag: {}, money: 300, flags: {}, seen: {}, caught: {}, time: 0,
    respawn: { map: "home", x: 2, y: 4, dir: "left" },
  });
  let G = newSave();
  const S = { scene: "title", map: "home", x: 5, y: 2, dir: "left", mv: null, step: 0, turnT: 0, fade: 0, flash: 0, wipe: 0, alert: null, bumpT: 0, t: 0, evo: null, menuIdx: 0 };
  let BT = null;
  const MAP = () => MAPS[S.map];

  function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, G, P: { map: S.map, x: S.x, y: S.y, dir: S.dir } })); return true; } catch (e) { return false; }
  }
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!d || !d.G || !MAPS[d.P.map]) return false;
      G = { ...newSave(), ...d.G };
      for (const m of [...G.party, ...G.box]) { if (!SP[m.id]) return false; calc(m); m.hp = clamp(m.hp, 0, m.max); }
      Object.assign(S, { map: d.P.map, x: d.P.x, y: d.P.y, dir: d.P.dir || "down" });
      return true;
    } catch (e) { return false; }
  }
  const healAll = () => G.party.forEach((m) => { m.hp = m.max; });
  const see = (id) => { G.seen[id] = 1; };
  const catchReg = (id) => { const isNew = !G.caught[id]; G.seen[id] = 1; G.caught[id] = 1; return isNew; };
  const count = (o) => Object.keys(o).length;

  // ═════════════════════ 輸入（鍵盤＋畫面上的掌機按鍵） ═════════════════════
  const KEYMAP = {
    up: ["ArrowUp", "w", "W"], down: ["ArrowDown", "s", "S"], left: ["ArrowLeft", "a", "A"], right: ["ArrowRight", "d", "D"],
    a: ["z", "Z", " ", "Enter"], b: ["x", "X", "Escape", "Backspace"], start: ["c", "C", "Shift", "m", "M"],
  };
  const BTNS = Object.keys(KEYMAP);
  const inp = { held: {}, press: {}, rep: {}, holdT: {}, touch: null };
  const PAD = { x: 36, y: 198 }, BTN_A = { x: 135, y: 186 }, BTN_B = { x: 109, y: 207 }, BTN_ST = { x: 64, y: 230, w: 32, h: 10 };
  function padAt(x, y) {
    if (y < SH) return "a";
    const dx = x - PAD.x, dy = y - PAD.y;
    if (Math.abs(dx) <= 30 && Math.abs(dy) <= 30 && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
      return Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down";
    }
    if (Math.hypot(x - BTN_A.x, y - BTN_A.y) < 18) return "a";
    if (Math.hypot(x - BTN_B.x, y - BTN_B.y) < 18) return "b";
    if (x >= BTN_ST.x - 6 && x <= BTN_ST.x + BTN_ST.w + 6 && y >= BTN_ST.y - 8 && y <= BTN_ST.y + BTN_ST.h + 14) return "start";
    return null;
  }
  function readInput(api) {
    const p = api.input.pointer;
    const touch = p.down ? padAt(p.x, p.y) : null;
    const tap = p.tapped ? padAt(p.x, p.y) : null;
    inp.touch = touch;
    for (const b of BTNS) {
      const h = api.key(...KEYMAP[b]) || touch === b;
      const pr = api.hit(...KEYMAP[b]) || tap === b || (h && !inp.held[b]);
      inp.press[b] = pr;
      inp.holdT[b] = h ? (inp.holdT[b] || 0) + 1 : 0;
      inp.held[b] = h;
      inp.rep[b] = pr || (h && inp.holdT[b] > 18 && inp.holdT[b] % 5 === 0);
    }
  }

  // ═════════════════════ 腳本工具：等待、對話框、選單 ═════════════════════
  const timers = [];
  const wait = (n) => new Promise((r) => timers.push({ n, r }));
  let busy = 0;
  function run(fn) {
    busy++;
    Promise.resolve().then(fn).catch((e) => console.error(e)).finally(() => { busy--; });
  }
  function runW(fn) { run(async () => { await fn(); box.visible = false; }); }

  const box = { visible: false, pages: [], page: 0, shown: 0, active: false, resolve: null, auto: 0, autoT: 0, noWait: false };
  const mctx = document.createElement("canvas").getContext("2d");
  const NO_START = "，。！？、…」』）：；";
  function wrap(text, maxW) {
    mctx.font = `12px ${FONT}`;
    const lines = [];
    for (const para of String(text).split("\n")) {
      let line = "";
      for (const ch of para) {
        if (line && mctx.measureText(line + ch).width > maxW && !NO_START.includes(ch)) { lines.push(line); line = ch; }
        else line += ch;
      }
      lines.push(line);
    }
    return lines;
  }
  function say(text, o = {}) {
    const lines = wrap(text, o.maxW || 140);
    const pages = [];
    for (let i = 0; i < lines.length; i += 2) pages.push(lines.slice(i, i + 2));
    if (box.resolve) { const r = box.resolve; box.resolve = null; r(); }
    Object.assign(box, { visible: true, pages, page: 0, shown: 0, active: true, auto: o.auto || 0, autoT: 0, noWait: !!o.noWait });
    return new Promise((r) => { box.resolve = r; });
  }
  function finishBox() {
    box.active = false;
    const r = box.resolve; box.resolve = null;
    if (r) r();
  }
  function updateBox() {
    const pg = box.pages[box.page] || [];
    const total = pg.join("").length;
    const last = box.page >= box.pages.length - 1;
    if (box.shown < total) {
      box.shown += 1;
      if (inp.press.a || inp.press.b) box.shown = total;
      return;
    }
    if (last && box.noWait) { finishBox(); return; }
    if (box.auto && (++box.autoT >= box.auto || inp.press.a || inp.press.b)) {
      if (last) finishBox(); else { box.page++; box.shown = 0; box.autoT = 0; }
      return;
    }
    if (!box.auto && (inp.press.a || inp.press.b)) {
      sfx.blip();
      if (last) finishBox(); else { box.page++; box.shown = 0; }
    }
  }

  const ui = [];
  function pushLayer(L) {
    return new Promise((r) => {
      L.close = (v) => { const i = ui.indexOf(L); if (i >= 0) ui.splice(i, 1); r(v); };
      ui.push(L);
    });
  }
  // 選單：items 可以是字串或 { t, r }（r 會靠右顯示）
  function menu(items, o = {}) {
    const cols = o.cols || 1;
    const n = items.length;
    const vis = o.rows || Math.ceil(n / cols);
    const w = o.w || 80, h = o.h || vis * 16 + 14;
    let x = o.x ?? SW - w, y = o.y ?? 0;
    const L = { idx: clamp(o.index || 0, 0, n - 1), top: 0 };
    const fix = () => {
      if (L.idx < L.top) L.top = L.idx;
      if (L.idx >= L.top + vis) L.top = L.idx - vis + 1;
    };
    fix();
    L.update = () => {
      const before = L.idx;
      if (cols === 1) {
        if (inp.rep.up) L.idx = (L.idx + n - 1) % n;
        if (inp.rep.down) L.idx = (L.idx + 1) % n;
      } else {
        if (inp.rep.up && L.idx - cols >= 0) L.idx -= cols;
        if (inp.rep.down && L.idx + cols < n) L.idx += cols;
        if (inp.rep.left && L.idx % cols > 0) L.idx -= 1;
        if (inp.rep.right && L.idx % cols < cols - 1 && L.idx + 1 < n) L.idx += 1;
      }
      if (L.idx !== before) { sfx.blip(); fix(); }
      if (inp.press.a) { sfx.blip(); L.close(L.idx); }
      else if (inp.press.b && o.cancel !== false) L.close(-1);
    };
    L.draw = (g) => {
      if (o.extra) o.extra(g, L.idx);
      frame(g, x, y, w, h);
      const colW = (w - 16) / cols;
      for (let i = 0; i < vis * cols; i++) {
        const k = cols === 1 ? L.top + i : i;
        if (k >= n) break;
        const it = typeof items[k] === "string" ? { t: items[k] } : items[k];
        const ix = x + 14 + (cols === 1 ? 0 : (k % cols) * colW), iy = y + 7 + Math.floor(cols === 1 ? i : k / cols) * 16;
        g.text(it.t, ix, iy, it.dim ? "#9a8f9f" : K);
        if (it.r) g.text(it.r, x + w - 8, iy, K, { align: "right" });
        if (k === L.idx) cursor(g, ix - 9, iy + 2);
      }
      if (cols === 1 && n > vis) {
        if (L.top > 0) arrow(g, x + w - 10, y + 3, true);
        if (L.top + vis < n) arrow(g, x + w - 10, y + h - 7, false);
      }
    };
    return pushLayer(L);
  }
  const yesno = () => menu(["是", "否"], { x: 112, y: 52, w: 46 });

  // ═════════════════════ 地圖與移動 ═════════════════════
  const DV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const OPP = { up: "down", down: "up", left: "right", right: "left" };
  const tileAt = (x, y, m = MAP()) => (x < 0 || y < 0 || x >= m.w || y >= m.h ? (m.edge ? m.edge(x, y) : m.border) : m.rows[y][x]);
  const shown = (n) => !(n.flag && G.flags[n.flag]) && (!n.show || n.show());
  const npcsHere = () => MAP().npcs.filter(shown);
  const npcAt = (x, y) => npcsHere().find((n) => n.x === x && n.y === y);
  const blocked = (x, y) => SOLID.has(tileAt(x, y)) || !!npcAt(x, y) || (x === S.x && y === S.y);

  function enterMap(id) {
    S.map = id;
    for (const n of MAPS[id].npcs) { Object.assign(n, n.home); n.mv = null; if (n.place) n.place(n); }
  }
  async function fade(out) {
    for (let i = 0; i <= 3; i++) { S.fade = out ? i : 3 - i; await wait(4); }
  }
  async function warp(w) {
    sfx.door();
    await fade(true);
    enterMap(w.to);
    S.x = w.tx; S.y = w.ty; S.dir = w.dir || S.dir; S.mv = null;
    save();
    await wait(4);
    await fade(false);
  }
  async function playerStep(dir) {
    S.dir = dir;
    const [dx, dy] = DV[dir];
    S.x += dx; S.y += dy;
    S.mv = { dx, dy, t: 0, scripted: true };
    S.step++;
    await wait(9);
  }
  async function npcStep(n, dir) {
    n.dir = dir;
    const [dx, dy] = DV[dir];
    n.x += dx; n.y += dy;
    n.mv = { dx, dy, t: 0 };
    n.steps = (n.steps || 0) + 1;
    await wait(9);
  }
  function advanceMoves() {
    for (const n of MAP().npcs) if (n.mv && ++n.mv.t >= 8) n.mv = null;
    if (S.mv && ++S.mv.t >= 8) {
      const scripted = S.mv.scripted;
      S.mv = null;
      if (!scripted) onStep();
    }
  }
  function onStep() {
    const m = MAP();
    const w = m.warpAt[S.x + "," + S.y];
    if (w) { runW(() => warp(w)); return; }
    const tg = (m.triggers || []).find((t) => t.x === S.x && t.y === S.y && (!t.when || t.when()));
    if (tg) { runW(tg.run); return; }
    const tr = sightCheck();
    if (tr) { runW(() => trainerSpotted(tr)); return; }
    const t = tileAt(S.x, S.y);
    if (m.enc && (t === "," || (m.cave && t === "C")) && G.party.some((p) => p.hp > 0) && Math.random() < (t === "," ? 0.12 : 0.07)) {
      runW(() => wildEncounter(m.enc));
    }
  }
  function sightCheck() {
    for (const n of npcsHere()) {
      if (!n.tr || G.flags[n.tr.flag]) continue;
      const [dx, dy] = DV[n.dir];
      for (let i = 1; i <= n.sight; i++) {
        const tx = n.x + dx * i, ty = n.y + dy * i;
        if (tx === S.x && ty === S.y) return n;
        if (SOLID.has(tileAt(tx, ty)) || npcAt(tx, ty)) break;
      }
    }
    return null;
  }
  function updateWorld() {
    if (busy || S.mv || ui.length || box.active) return;
    if (inp.press.start) { sfx.blip(); runW(startMenu); return; }
    if (inp.press.a) { interact(); return; }
    const d = ["up", "down", "left", "right"].find((k) => inp.held[k]);
    if (!d) { S.turnT = 0; return; }
    if (d !== S.dir) { S.dir = d; S.turnT = 6; return; }
    if (S.turnT > 0) { S.turnT--; return; }
    const [dx, dy] = DV[d];
    const nx = S.x + dx, ny = S.y + dy;
    if (blocked(nx, ny)) {
      if (S.bumpT <= 0) { sfx.bump(); S.bumpT = 24; }
      return;
    }
    S.x = nx; S.y = ny;
    S.mv = { dx, dy, t: 0 };
    S.step++;
  }
  function interact() {
    const [dx, dy] = DV[S.dir];
    let ax = S.x + dx, ay = S.y + dy;
    let n = npcAt(ax, ay);
    if (!n && tileAt(ax, ay) === "k") n = npcAt(ax + dx, ay + dy);
    if (n) { runW(() => talkTo(n)); return; }
    const key = ax + "," + ay, m = MAP();
    if (m.signs && m.signs[key]) { runW(() => say(m.signs[key])); return; }
    const t = tileAt(ax, ay);
    const tt = m.tileText && m.tileText[t];
    if (tt) {
      if (tt === pcFlow) runW(pcFlow);
      else runW(() => say(typeof tt === "function" ? tt() : tt));
    }
  }
  async function talkTo(n) {
    if (n.item) {
      G.flags[n.flag] = 1;
      G.bag[n.item] = (G.bag[n.item] || 0) + 1;
      jingle(J.get);
      await say(`${PN}撿到了${ITEMS[n.item].name}！`);
      return;
    }
    if (n.look !== "king") n.dir = OPP[S.dir];
    if (n.tr && !G.flags[n.tr.flag]) { await trainerBattle(n); return; }
    if (n.tr) { await say(`${n.tr.name}：${n.tr.after}`); return; }
    if (n.talk) { await n.talk(n); return; }
    if (n.text) await say(n.text);
  }
  async function trainerSpotted(n) {
    sfx.alert();
    S.alert = n;
    await wait(36);
    S.alert = null;
    let guard = 0;
    while (Math.abs(n.x - S.x) + Math.abs(n.y - S.y) > 1 && guard++ < 10) await npcStep(n, n.dir);
    S.dir = OPP[n.dir];
    await trainerBattle(n);
  }
  async function trainerBattle(n) {
    const tr = n.tr;
    await say(`${tr.name}：${tr.before}`);
    const r = await battle({ trainer: { ...tr, look: n.look } });
    box.visible = false;
    if (r === "lose") { await blackout(); return; }
    G.flags[tr.flag] = 1;
  }
  async function wildEncounter(enc) {
    const total = enc.reduce((s, e) => s + e[3], 0);
    let r = Math.random() * total, pick = enc[0];
    for (const e of enc) { if ((r -= e[3]) < 0) { pick = e; break; } }
    const res = await battle({ wild: makeMon(pick[0], rnd(pick[1], pick[2])) });
    if (res === "lose") await blackout();
  }
  async function blackout() {
    S.fade = 3;
    const lost = Math.floor(G.money / 2);
    G.money -= lost;
    healAll();
    const rp = G.respawn;
    enterMap(rp.map);
    S.x = rp.x; S.y = rp.y; S.dir = rp.dir; S.mv = null; S.scene = "world";
    await say(`${PN}慌慌張張地跑回休息的地方，付出了 $${lost} 的醫藥費……`);
    box.visible = false;
    save();
    await fade(false);
  }

  // ═════════════════════ 劇情腳本 ═════════════════════
  async function momTalk() {
    if (!G.flags.starter) { await say("媽媽：Max，早安！阿公在找你喔。他的研究所在村子的南邊。"); return; }
    await say("媽媽：Max，你回來啦！要休息一下嗎？", { noWait: true });
    if ((await yesno()) !== 0) { await say("媽媽：在外面要小心喔！"); return; }
    await healScene();
    G.respawn = { map: S.map, x: S.x, y: S.y, dir: S.dir };
    await say("媽媽：你的怪獸都恢復精神了！要加油喔！");
  }
  async function healScene() {
    box.visible = false;
    await fade(true);
    jingle(J.heal);
    healAll();
    await wait(80);
    await fade(false);
  }
  async function nurseTalk() {
    await say("護士：歡迎來到補給站！");
    await say("要讓你的怪獸休息一下嗎？", { noWait: true });
    if ((await yesno()) !== 0) { await say("護士：歡迎再來！"); return; }
    await say("護士：好的，請把怪獸交給我。", { auto: 30 });
    jingle(J.heal);
    healAll();
    await wait(90);
    G.respawn = { map: S.map, x: S.x, y: S.y, dir: S.dir };
    await say("護士：讓你久等了！你的怪獸都恢復精神了。歡迎再來！");
  }
  async function grandpaTalk(n) {
    if (G.flags.lab_done) {
      if (G.flags.badge) await say(`阿公：你拿到芭樂徽章了？太了不起了！圖鑑已經登錄 ${count(G.caught)} 種怪獸了呢。`);
      else await say("阿公：港口鎮的館主海風姐用潮屬性的怪獸。苔屬性和雷屬性的招式對她很有效喔！");
      return;
    }
    await say("阿公：Max，你來啦！");
    await say("阿公：今天是你成為馴獸師的日子。桌上這三隻怪獸，選一隻當你的夥伴吧！");
    const opts = ["sprout", "coal", "oyster"];
    let pick = null;
    while (!pick) {
      await say("要選哪一隻？", { noWait: true });
      const i = await menu(opts.map((id) => `${SP[id].name}（${SP[id].type}）`), {
        x: 60, y: 4, w: 98,
        extra: (g, idx) => {
          const sp = SP[opts[idx]];
          frame(g, 2, 4, 56, 72);
          g.draw(sp.img, 6, 8, false, 3);
          g.text(`${sp.type}屬性`, 30, 58, TYPE_COLOR[sp.type], { align: "center" });
        },
      });
      if (i < 0) continue;
      await say(`${SP[opts[i]].desc}`);
      await say(`就選${SP[opts[i]].name}嗎？`, { noWait: true });
      if ((await yesno()) === 0) pick = opts[i];
    }
    const mine = makeMon(pick, 5);
    G.party = [mine];
    G.flags.starter = pick;
    catchReg(pick);
    jingle(J.get);
    await say(`${PN}得到了${SP[pick].name}！`);
    const rival = T_UNA.starter[pick];
    const una = MAPS.lab.npcs.find((x) => x.id === "una");
    una.dir = "left";
    await say(`Una：那我就選${SP[rival].name}！`);
    see(rival);
    await say(`Una 得到了${SP[rival].name}！`);
    await say("Una：Max，我們馬上來比賽，看看誰的怪獸比較強！");
    const r = await battle({ trainer: { name: "Una", team: [[rival, 5]], prize: 30, look: "una", after: "好啦好啦，算你厲害！", lose: "耶！我贏了！" }, canLose: true });
    healAll();
    await say("阿公：兩個人都很有精神呢！來，這些給你們。");
    jingle(J.get);
    G.bag.ball = (G.bag.ball || 0) + 5;
    G.bag.juice = (G.bag.juice || 0) + 3;
    await say(`${PN}得到了怪獸圖鑑、5 個封印瓶和 3 瓶芭樂汁！`);
    await say("阿公：遇到野生怪獸的時候，先把牠打到體力很低，再丟出封印瓶，就比較容易抓到。");
    await say("阿公：往北走是1號道路，穿過神秘山洞就是港口鎮。那裡的道館館主很強喔！");
    await say(r === "lose" ? "Una：我先走囉！港口鎮見，下次我也會贏！" : "Una：哼，下次我一定會贏！港口鎮見！");
    box.visible = false;
    for (const d of ["down", "down", "down"]) await npcStep(una, d);
    G.flags.lab_done = 1;
  }
  async function una2Battle() {
    const una = MAPS.harbor.npcs.find((x) => x.id === "una2");
    sfx.alert();
    S.alert = una;
    await wait(36);
    S.alert = null;
    S.dir = "right";
    una.dir = "left";
    await say("Una：Max！你也到港口鎮啦！");
    await say("Una：要挑戰道館之前，先讓我看看你變得多強！");
    const rival = T_UNA.starter[G.flags.starter];
    const r = await battle({ trainer: { name: "Una", team: [["chick", 11], ["milktea", 12], [rival, 14]], prize: 40, look: "una", after: "可惡……你變好強喔。海風姐很厲害，你要加油！", lose: "嘿嘿，看來是我比較強！" } });
    box.visible = false;
    if (r === "lose") { await blackout(); return; }
    G.flags.una2 = 1;
  }
  async function leaderTalk() {
    if (G.flags.badge) { await say("海風姐：芭樂王就在神秘山洞的深處。祝你好運！"); return; }
    await say("海風姐：歡迎來到港口鎮道館！我是館主海風姐。");
    await say("海風姐：我的怪獸就跟大海一樣，又溫柔、又兇猛。準備好了嗎？來吧！");
    const r = await battle({ trainer: { ...LEADER, after: "好厲害……你和怪獸之間，真的很有默契呢。", lose: "還差一點喔。好好休息，再來挑戰吧！" } });
    box.visible = false;
    if (r === "lose") { await blackout(); return; }
    G.flags.badge = 1;
    await say("海風姐：這是芭樂徽章，是你打敗我的證明！");
    jingle(J.badge);
    await say(`${PN}得到了芭樂徽章！`);
    await say("海風姐：對了，聽說神秘山洞的最深處，住著傳說中的芭樂王……");
    await say("海風姐：有了徽章，守在那裡的老伯應該就會讓你過去了。");
    box.visible = false;
    if (!G.flags.credits) { G.flags.credits = 1; await credits(); }
    save();
  }
  async function guardTalk(n) {
    if (G.flags.guard) { await say("老伯：芭樂王就在裡面。小心喔！"); return; }
    if (!G.flags.badge) {
      await say("老伯：前面有一股非常強大的氣息……");
      await say("老伯：沒有道館徽章的人，我不能讓你過去。");
      return;
    }
    await say("老伯：喔？那是港口鎮的芭樂徽章！");
    await say("老伯：好吧，你可以過去了。傳說中的芭樂王就在裡面……");
    G.flags.guard = 1;
    box.visible = false;
    await npcStep(n, "left");
    n.dir = "right";
  }
  async function kingTalk() {
    await say("芭樂王：嘎啊啊啊——！");
    const r = await battle({ wild: makeMon("king", 25), legend: true });
    box.visible = false;
    if (r === "lose") { await blackout(); return; }
    if (r === "run") return;
    G.flags.king_done = 1;
    if (r === "win") await say("芭樂王化成一陣甜甜的香氣，消失在山洞深處了……");
  }

  async function credits() {
    await fade(true);
    S.scene = "credits";
    S.credT = 0;
    await fade(false);
    const sec = Math.floor(G.time);
    const tm = `${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}`;
    await say("恭喜你打敗了港口鎮道館！");
    await say("芭樂島怪獸冒險　第一章　完");
    await say(`遊戲時間 ${tm}\n抓到的怪獸 ${count(G.caught)} / ${DEX.length} 種`);
    await say("可是，傳說中的芭樂王還在神秘山洞的深處等著你……");
    await say("謝謝你的遊玩！冒險還可以繼續喔！");
    box.visible = false;
    await fade(true);
    S.scene = "world";
    await fade(false);
  }

  // ═════════════════════ 選單：開始選單、隊伍、背包、圖鑑 ═════════════════════
  async function startMenu() {
    while (true) {
      const opts = G.flags.starter ? ["圖鑑", "怪獸", "背包", PN, "存檔", "關閉"] : ["背包", PN, "存檔", "關閉"];
      const i = await menu(opts, { x: 94, y: 0, w: 66, index: S.menuIdx });
      if (i < 0 || opts[i] === "關閉") return;
      S.menuIdx = i;
      const o = opts[i];
      if (o === "圖鑑") await dexScreen();
      else if (o === "怪獸") await fieldParty();
      else if (o === "背包") await bagField();
      else if (o === PN) await trainerCard();
      else if (o === "存檔") {
        await say("要記錄目前的進度嗎？", { noWait: true });
        if ((await yesno()) === 0) {
          if (save()) { jingle(J.get); await say(`${PN}把進度記錄下來了！`); }
          else await say("這個瀏覽器沒辦法存檔……（可能是無痕模式）");
        }
        box.visible = false;
      }
    }
  }
  function partyMenu(o = {}) {
    const L = { idx: o.index || 0 };
    L.update = () => {
      const n = G.party.length;
      const b = L.idx;
      if (inp.rep.up) L.idx = (L.idx + n - 1) % n;
      if (inp.rep.down) L.idx = (L.idx + 1) % n;
      if (b !== L.idx) sfx.blip();
      if (inp.press.a) { sfx.blip(); L.close(L.idx); }
      else if (inp.press.b && o.cancel !== false) L.close(-1);
    };
    L.draw = (g) => {
      g.rect(0, 0, SW, SH, PAPER);
      G.party.forEach((m, i) => {
        const y = 1 + i * 20, sel = i === L.idx;
        if (sel) g.rect(1, y, 158, 19, "#ffe6a8");
        if (o.swap === i) g.rect(1, y, 3, 19, "#ff77a8");
        const bob = sel && Math.floor(S.t / 10) % 2 ? -1 : 0;
        g.draw(SP[m.id].img, 4, y + 2 + bob);
        g.text(nm(m), 24, y + 1, m.hp > 0 ? K : "#9a8f9f");
        g.text(`Lv${m.lv}`, 72, y + 1, K);
        g.text(`${m.hp}/${m.max}`, 156, y + 1, K, { align: "right" });
        hpBar(g, 24, y + 14, 130, m.hp, m.max);
      });
      frame(g, 0, 120, 160, 24);
      g.text(o.prompt || "要選哪一隻？", 8, 126, K);
    };
    return pushLayer(L);
  }
  function summary(m) {
    const L = {};
    L.update = () => { if (inp.press.a || inp.press.b) { sfx.blip(); L.close(); } };
    L.draw = (g) => {
      const sp = SP[m.id];
      g.rect(0, 0, SW, SH, PAPER);
      frame(g, 2, 2, 56, 56);
      g.draw(sp.img, 6, 6, false, 3);
      g.text(`No.${String(sp.no).padStart(2, "0")}`, 64, 4, "#9a8f9f");
      g.text(sp.name, 64, 18, K);
      g.text(`Lv${m.lv}`, 156, 18, K, { align: "right" });
      g.text(`${sp.type}屬性`, 64, 32, TYPE_COLOR[sp.type]);
      g.text(`HP ${m.hp}/${m.max}`, 64, 46, K);
      g.text(`攻擊 ${m.atk}`, 6, 62, K); g.text(`防禦 ${m.def}`, 58, 62, K); g.text(`速度 ${m.spd}`, 110, 62, K);
      const need = m.lv >= 50 ? 0 : expFor(m.lv + 1) - m.exp;
      g.text(`下一級還差 ${need} 經驗值`, 6, 78, K);
      g.rect(4, 94, 152, 1, K);
      m.moves.forEach((mv, i) => {
        const x = 6 + (i % 2) * 76, y = 100 + Math.floor(i / 2) * 20;
        g.rect(x, y + 2, 3, 9, TYPE_COLOR[MOVES[mv].t]);
        g.text(mv, x + 6, y, K);
      });
    };
    return pushLayer(L);
  }
  async function fieldParty() {
    let idx = 0;
    while (true) {
      idx = await partyMenu({ prompt: "要選哪一隻？", index: idx });
      if (idx < 0) return;
      const c = await menu(["查看", "換位置", "取消"], { x: 94, y: 58, w: 64 });
      if (c === 0) await summary(G.party[idx]);
      if (c === 1 && G.party.length > 1) {
        const j = await partyMenu({ prompt: "要和哪一隻交換位置？", index: idx, swap: idx });
        if (j >= 0 && j !== idx) { [G.party[idx], G.party[j]] = [G.party[j], G.party[idx]]; idx = j; }
      }
    }
  }
  function bagItems() {
    return ITEM_ORDER.filter((k) => G.bag[k] > 0);
  }
  function bagMenu(index) {
    const keys = bagItems();
    return menu(keys.map((k) => ({ t: ITEMS[k].name, r: `×${G.bag[k]}` })), {
      x: 34, y: 0, w: 126, index,
      extra: (g, idx) => { frame(g, 0, 96, 160, 48); wrap(ITEMS[keys[idx]].desc, 140).slice(0, 2).forEach((ln, i) => g.text(ln, 8, 103 + i * 18, K)); },
    }).then((i) => (i < 0 ? null : keys[i]));
  }
  async function bagField() {
    while (true) {
      if (!bagItems().length) { await say("背包裡什麼都沒有。"); box.visible = false; return; }
      box.visible = false;
      const k = await bagMenu(0);
      if (!k) return;
      if (k === "ball") { await say("這個要在和野生怪獸對戰的時候使用。"); box.visible = false; continue; }
      if (!G.party.length) { await say("現在不能使用。"); box.visible = false; continue; }
      const t = await partyMenu({ prompt: `要給哪一隻喝${ITEMS[k].name}？` });
      if (t < 0) continue;
      const m = G.party[t];
      if (m.hp <= 0 || m.hp >= m.max) { await say("喝了也沒有效果。"); box.visible = false; continue; }
      const before = m.hp;
      m.hp = Math.min(m.max, m.hp + ITEMS[k].heal);
      G.bag[k]--;
      sfx.heal();
      await say(`${nm(m)}回復了 ${m.hp - before} 點體力！`);
      box.visible = false;
    }
  }
  function trainerCard() {
    const L = {};
    L.update = () => { if (inp.press.a || inp.press.b) L.close(); };
    L.draw = (g) => {
      g.rect(0, 0, SW, SH, PAPER);
      frame(g, 2, 2, 156, 140);
      g.draw(CHARS.max.down[0], 112, 12, false, 2);
      g.text("馴獸師卡", 12, 12, "#9a8f9f");
      g.text(`名字　${PN}`, 12, 32, K);
      g.text(`金錢　$${G.money}`, 12, 50, K);
      g.text(`圖鑑　${count(G.caught)} / ${DEX.length}`, 12, 68, K);
      const sec = Math.floor(G.time);
      g.text(`時間　${Math.floor(sec / 3600)}:${String(Math.floor(sec / 60) % 60).padStart(2, "0")}`, 12, 86, K);
      g.text("徽章", 12, 108, K);
      if (G.flags.badge) { disc(g, 56, 114, 7, K); disc(g, 56, 114, 6, "#8be04a"); disc(g, 56, 114, 2, "#ff77a8"); } else g.text("—", 48, 108, "#9a8f9f");
    };
    return pushLayer(L);
  }
  function dexScreen() {
    const L = { idx: 0, top: 0, detail: false };
    const VIS = 6;
    L.update = () => {
      if (L.detail) { if (inp.press.a || inp.press.b) { L.detail = false; sfx.blip(); } return; }
      const b = L.idx;
      if (inp.rep.up) L.idx = Math.max(0, L.idx - 1);
      if (inp.rep.down) L.idx = Math.min(DEX.length - 1, L.idx + 1);
      if (inp.rep.left) L.idx = Math.max(0, L.idx - VIS);
      if (inp.rep.right) L.idx = Math.min(DEX.length - 1, L.idx + VIS);
      if (b !== L.idx) sfx.blip();
      if (L.idx < L.top) L.top = L.idx;
      if (L.idx >= L.top + VIS) L.top = L.idx - VIS + 1;
      if (inp.press.a && G.seen[DEX[L.idx].id]) { L.detail = true; sfx.blip(); }
      else if (inp.press.b) L.close();
    };
    L.draw = (g) => {
      g.rect(0, 0, SW, SH, PAPER);
      if (L.detail) {
        const sp = DEX[L.idx], got = G.caught[sp.id];
        frame(g, 2, 2, 56, 56);
        g.draw(sp.img, 6, 6, false, 3);
        g.text(`No.${String(sp.no).padStart(2, "0")}`, 64, 6, "#9a8f9f");
        g.text(sp.name, 64, 22, K);
        g.text(`${sp.type}屬性`, 64, 38, TYPE_COLOR[sp.type]);
        frame(g, 0, 62, 160, 82);
        wrap(got ? sp.desc : "還沒有抓到，看不到詳細的資料。", 142).slice(0, 4).forEach((ln, i) => g.text(ln, 9, 70 + i * 17, K));
        return;
      }
      g.rect(0, 0, SW, 18, "#00a050");
      g.text(`圖鑑　看過 ${count(G.seen)}　抓到 ${count(G.caught)}`, 6, 3, "#fff1e8");
      for (let i = 0; i < VIS; i++) {
        const k = L.top + i;
        if (k >= DEX.length) break;
        const sp = DEX[k], y = 22 + i * 20;
        if (k === L.idx) g.rect(0, y - 2, 160, 20, "#ffe6a8");
        g.text(String(sp.no).padStart(2, "0"), 6, y + 1, "#9a8f9f");
        if (G.seen[sp.id]) { g.draw(sp.img, 26, y); g.text(sp.name, 46, y + 1, K); }
        else g.text("？？？", 46, y + 1, "#9a8f9f");
        if (G.caught[sp.id]) g.draw(JAR, 138, y - 1);
      }
      if (L.top > 0) arrow(g, 150, 21, true);
      if (L.top + VIS < DEX.length) arrow(g, 150, 140, false);
    };
    return pushLayer(L);
  }
  async function shop() {
    await say("店員：歡迎光臨！需要什麼呢？", { noWait: true });
    const keys = ["ball", "juice", "big"];
    let idx = 0;
    while (true) {
      const list = keys.map((k) => ({ t: ITEMS[k].name, r: `$${ITEMS[k].price}` })).concat([{ t: "離開" }]);
      const i = await menu(list, { x: 50, y: 0, w: 110, index: idx, extra: (g) => { frame(g, 0, 0, 50, 28); g.text(`$${G.money}`, 25, 8, K, { align: "center" }); } });
      if (i < 0 || i === keys.length) break;
      idx = i;
      const it = ITEMS[keys[i]];
      if (G.money < it.price) { await say("店員：錢好像不太夠喔……", { noWait: true }); continue; }
      G.money -= it.price;
      G.bag[keys[i]] = (G.bag[keys[i]] || 0) + 1;
      jingle([[880, 0.06], [1175, 0.1]]);
      await say(`買了一個${it.name}！還需要什麼嗎？`, { noWait: true });
    }
    await say("店員：謝謝光臨！");
  }
  async function pcFlow() {
    await say(`${PN}打開了補給站的電腦。`, { noWait: true });
    while (true) {
      const i = await menu(["領出怪獸", "存放怪獸", "離開"], { x: 70, y: 0, w: 90 });
      if (i < 0 || i === 2) return;
      if (i === 0) {
        if (!G.box.length) { await say("電腦裡沒有存放的怪獸。", { noWait: true }); continue; }
        if (G.party.length >= 6) { await say("隊伍已經滿了！先存放一隻吧。", { noWait: true }); continue; }
        await say("要領出哪一隻？", { noWait: true });
        const j = await menu(G.box.map((m) => ({ t: nm(m), r: `Lv${m.lv}` })), { x: 40, y: 0, w: 120, rows: 5 });
        if (j < 0) { await say(`${PN}打開了補給站的電腦。`, { noWait: true }); continue; }
        const m = G.box.splice(j, 1)[0];
        G.party.push(m);
        await say(`領出了${nm(m)}！`, { noWait: true });
      } else {
        if (G.party.length <= 1) { await say("隊伍裡至少要留一隻怪獸！", { noWait: true }); continue; }
        const j = await partyMenu({ prompt: "要存放哪一隻？" });
        if (j < 0) continue;
        const m = G.party.splice(j, 1)[0];
        m.hp = m.max;
        G.box.push(m);
        await say(`把${nm(m)}存放到電腦裡了。`, { noWait: true });
      }
    }
  }

  // ═════════════════════ 戰鬥 ═════════════════════
  const ally = () => G.party[BT.ai];
  const monOf = (side) => (side === "a" ? ally() : BT.enemy);
  const who = (side) => (side === "a" ? nm(ally()) : (BT.wild ? "野生的" : "對手的") + nm(BT.enemy));
  const mult = (s = 0) => (s >= 0 ? (2 + s) / 2 : 2 / (2 - s));
  const effSpd = (side) => monOf(side).spd * mult(BT.st[side].spd);

  async function battleTransition(wild) {
    for (let i = 0; i < 6; i++) { S.flash = i % 2 ? 0 : 1; await wait(5); }
    S.flash = 0;
    for (let i = 0; i <= 18; i++) { S.wipe = i / 18; await wait(1); }
  }
  async function battle(o) {
    const team = o.wild ? [o.wild] : o.trainer.team.map(([id, lv]) => makeMon(id, lv));
    box.visible = false;
    jingle(o.wild ? J.wild : J.trainer);
    await battleTransition(!!o.wild);
    BT = {
      o, wild: !!o.wild, tr: o.trainer, team, ei: 0, enemy: team[0], ai: Math.max(0, G.party.findIndex((p) => p.hp > 0)),
      st: { a: {}, e: {} }, ed: { hp: team[0].hp }, ad: { hp: 0, exp: 0 },
      eShow: !!o.wild, aShow: false, trShow: !o.wild, meShow: true, slide: 1, eScale: 1, aScale: 1,
      eBlink: false, aBlink: false, eDrop: 0, aDrop: 0, lungeA: 0, lungeE: 0, ball: null, runs: 0,
      leveled: new Set(), result: null, lastAct: 0, lastMove: 0, meOut: 0, trOut: 0,
    };
    S.scene = "battle";
    S.wipe = 0;
    while (BT.slide > 0) { BT.slide = Math.max(0, BT.slide - 1 / 28); await wait(1); }
    if (BT.wild) {
      see(BT.enemy.id);
      await say(o.legend ? `傳說中的${nm(BT.enemy)}出現了！` : `野生的${nm(BT.enemy)}跳出來了！`);
    } else {
      await say(`${BT.tr.name}想要對戰！`);
      await sendEnemy(0, true);
    }
    await sendAlly(BT.ai, true);
    while (!BT.result) {
      const act = await chooseAction();
      await runTurn(act);
    }
    const res = BT.result;
    if (res === "win" && !BT.wild) {
      BT.trOut = 0; BT.trShow = true;
      jingle(J.win);
      await say(`打敗了${BT.tr.name}！`);
      await say(`${BT.tr.name}：${BT.tr.after}`);
      const prize = BT.tr.prize * Math.max(...BT.tr.team.map((t) => t[1]));
      G.money += prize;
      await say(`${PN}得到了 $${prize}！`);
    } else if (res === "lose") {
      if (!BT.wild) { BT.trShow = true; BT.trOut = 0; await say(`${BT.tr.name}：${BT.tr.lose || "我贏了！"}`); }
      if (!o.canLose) { await say(`${PN}已經沒有能戰鬥的怪獸了……`); await say(`${PN}眼前一片黑……`); }
    }
    box.visible = false;
    await fade(true);
    const leveled = [...BT.leveled];
    BT = null;
    S.scene = "world";
    if (res !== "lose" || o.canLose) {
      for (const m of leveled) if (SP[m.id].evo && m.lv >= SP[m.id].evo[0] && m.hp > 0) await evolveFlow(m);
      await fade(false);
    }
    return res;
  }
  async function sendEnemy(i, first) {
    BT.ei = i; BT.enemy = BT.team[i]; BT.st.e = {}; BT.ed.hp = BT.enemy.hp;
    see(BT.enemy.id);
    if (BT.trShow) { for (let k = 0; k <= 12; k++) { BT.trOut = k / 12; await wait(1); } BT.trShow = false; }
    await say(`${BT.tr.name}派出了${nm(BT.enemy)}！`, { auto: 24 });
    BT.eShow = true;
    for (let k = 1; k <= 8; k++) { BT.eScale = k / 8; await wait(1); }
    BT.eScale = 1;
    if (!first) await wait(6);
  }
  async function sendAlly(i, first) {
    BT.ai = i; BT.st.a = {};
    const m = ally();
    BT.ad.hp = m.hp; BT.ad.exp = m.exp;
    if (BT.meShow) { for (let k = 0; k <= 12; k++) { BT.meOut = k / 12; await wait(1); } BT.meShow = false; }
    await say(`去吧！${nm(m)}！`, { auto: 20 });
    BT.aShow = true;
    for (let k = 1; k <= 8; k++) { BT.aScale = k / 8; await wait(1); }
    BT.aScale = 1;
    await wait(first ? 10 : 4);
  }
  async function chooseAction() {
    while (true) {
      const a = ally();
      await say(`${nm(a)}要做什麼？`, { noWait: true, maxW: 64 });
      const i = await menu(["戰鬥", "背包", "怪獸", "逃跑"], { x: 72, y: 96, w: 88, h: 48, cols: 2, cancel: false, index: BT.lastAct });
      BT.lastAct = i;
      if (i === 0) {
        const mi = await menu(a.moves, {
          x: 0, y: 96, w: 160, h: 48, cols: 2, index: Math.min(BT.lastMove, a.moves.length - 1),
          extra: (g, idx) => {
            const mv = MOVES[a.moves[idx]];
            frame(g, 68, 70, 92, 28);
            g.rect(76, 79, 3, 10, TYPE_COLOR[mv.t]);
            g.text(`${mv.t}　威力${mv.p || "—"}`, 82, 77, K);
          },
        });
        if (mi >= 0) { BT.lastMove = mi; return { kind: "move", move: a.moves[mi] }; }
      } else if (i === 1) {
        if (!bagItems().length) { await say("背包裡什麼都沒有！", { auto: 50 }); continue; }
        const k = await bagMenu(0);
        if (!k) continue;
        if (k === "ball") {
          if (!BT.wild) { await say("不能把別人的怪獸抓走！", { auto: 60 }); continue; }
          return { kind: "item", item: "ball" };
        }
        const t = await partyMenu({ prompt: `要給哪一隻喝${ITEMS[k].name}？` });
        if (t < 0) continue;
        const m = G.party[t];
        if (m.hp <= 0 || m.hp >= m.max) { await say("喝了也沒有效果。", { auto: 50 }); continue; }
        return { kind: "item", item: k, target: t };
      } else if (i === 2) {
        const t = await partyMenu({ prompt: "要換哪一隻上場？", index: BT.ai });
        if (t < 0) continue;
        const c = await menu(["換上場", "查看", "取消"], { x: 94, y: 58, w: 64 });
        if (c === 1) { await summary(G.party[t]); continue; }
        if (c !== 0) continue;
        if (G.party[t].hp <= 0) { await say(`${nm(G.party[t])}已經沒有力氣戰鬥了！`, { auto: 50 }); continue; }
        if (t === BT.ai) { await say(`${nm(G.party[t])}已經在場上了！`, { auto: 50 }); continue; }
        return { kind: "switch", idx: t };
      } else return { kind: "run" };
    }
  }
  async function runTurn(act) {
    if (act.kind === "run") {
      if (!BT.wild) { await say("不能從訓練師的對戰中逃走！", { auto: 50 }); return; }
      BT.runs++;
      const f = (ally().spd * 128) / Math.max(1, BT.enemy.spd) + 30 * (BT.runs - 1);
      if (f >= 255 || Math.random() * 256 < f) { sfx.door(); await say("順利逃走了！", { auto: 40 }); BT.result = "run"; return; }
      await say("逃不掉！", { auto: 40 });
      await attack("e", enemyPick());
      return;
    }
    if (act.kind === "switch") {
      await say(`回來吧！${nm(ally())}！`, { auto: 20 });
      for (let k = 7; k >= 0; k--) { BT.aScale = k / 8; await wait(1); }
      BT.aShow = false;
      await sendAlly(act.idx);
      await attack("e", enemyPick());
      return;
    }
    if (act.kind === "item") {
      if (act.item === "ball") { await throwBall(); if (BT.result) return; }
      else {
        const m = G.party[act.target], before = m.hp;
        G.bag[act.item]--;
        m.hp = Math.min(m.max, m.hp + ITEMS[act.item].heal);
        sfx.heal();
        if (act.target === BT.ai) await animHP("a");
        await say(`${nm(m)}喝了${ITEMS[act.item].name}，回復了 ${m.hp - before} 點體力！`, { auto: 50 });
      }
      await attack("e", enemyPick());
      return;
    }
    const em = enemyPick();
    const ap = MOVES[act.move].pri || 0, ep = MOVES[em].pri || 0;
    const as = effSpd("a"), es = effSpd("e");
    const allyFirst = ap !== ep ? ap > ep : as !== es ? as > es : Math.random() < 0.5;
    if (allyFirst) { if (await attack("a", act.move)) return; await attack("e", em); }
    else { if (await attack("e", em)) return; await attack("a", act.move); }
  }
  function enemyPick() {
    const e = BT.enemy, a = ally(), mv = e.moves;
    if (BT.wild) return mv[rnd(0, mv.length - 1)];
    const scores = mv.map((n) => {
      const m = MOVES[n];
      if (!m.p) {
        if (m.heal) return e.hp < e.max / 2 ? 60 : 1;
        const [st, d] = m.self || m.foe;
        const cur = (m.self ? BT.st.e : BT.st.a)[st] || 0;
        return Math.abs(cur) >= 2 ? 1 : 18;
      }
      return m.p * eff(m.t, SP[a.id].type) * (m.t === SP[e.id].type ? 1.5 : 1) * (m.a || 100) / 100;
    });
    if (Math.random() < 0.65) return mv[scores.indexOf(Math.max(...scores))];
    let r = Math.random() * scores.reduce((s, v) => s + v, 0);
    for (let i = 0; i < mv.length; i++) if ((r -= scores[i]) < 0) return mv[i];
    return mv[0];
  }
  async function attack(side, name) {
    const user = monOf(side), tSide = side === "a" ? "e" : "a", tgt = monOf(tSide);
    if (!user || user.hp <= 0 || !tgt || tgt.hp <= 0) return false;
    const mv = MOVES[name];
    await say(`${who(side)}使出了${name}！`, { auto: 22 });
    if (mv.a && Math.random() * 100 >= mv.a) { await say("可是沒有打中！", { auto: 40 }); return false; }
    if (!mv.p) { await statusMove(side, tSide, mv); return false; }
    for (let k = 0; k < 8; k++) { BT[side === "a" ? "lungeA" : "lungeE"] = k < 4 ? k * 2 : (8 - k) * 2; await wait(1); }
    const e = eff(mv.t, SP[tgt.id].type);
    const crit = Math.random() < 1 / 16;
    const A = user.atk * mult(BT.st[side].atk), D = tgt.def * mult(BT.st[tSide].def);
    let dmg = Math.floor(((2 * user.lv / 5 + 2) * mv.p * A / D) / 50) + 2;
    if (mv.t === SP[user.id].type) dmg *= 1.5;
    dmg = Math.max(1, Math.floor(dmg * e * (crit ? 1.5 : 1) * (0.85 + Math.random() * 0.15)));
    (e > 1 ? sfx.big : e < 1 ? sfx.weak : sfx.hit)();
    await blink(tSide);
    tgt.hp = Math.max(0, tgt.hp - dmg);
    await animHP(tSide);
    if (crit) await say("會心一擊！", { auto: 36 });
    if (e > 1) await say("效果絕佳！", { auto: 36 });
    else if (e < 1) await say("效果不太好……", { auto: 36 });
    if (mv.drain && user.hp < user.max) {
      user.hp = Math.min(user.max, user.hp + Math.max(1, Math.floor(dmg / 2)));
      await animHP(side);
      await say(`${who(side)}吸取了對手的體力！`, { auto: 36 });
    }
    if (tgt.hp <= 0) { await fainted(tSide); return true; }
    return false;
  }
  async function statusMove(side, tSide, mv) {
    const user = monOf(side);
    if (mv.heal) {
      if (user.hp >= user.max) { await say("可是什麼事都沒有發生。", { auto: 40 }); return; }
      sfx.heal();
      user.hp = Math.min(user.max, user.hp + Math.ceil(user.max * mv.heal));
      await animHP(side);
      await say(`${who(side)}回復了體力！`, { auto: 40 });
      return;
    }
    const [stat, d] = mv.self || mv.foe;
    const s = mv.self ? side : tSide;
    const cur = BT.st[s][stat] || 0, nv = clamp(cur + d, -6, 6);
    if (nv === cur) { await say(`${who(s)}的${STAT_NAME[stat]}已經不會再${d > 0 ? "提升" : "下降"}了！`, { auto: 44 }); return; }
    BT.st[s][stat] = nv;
    sfx.stat(d > 0);
    if (!mv.self) await blink(s, 2);
    await say(`${who(s)}的${STAT_NAME[stat]}${Math.abs(d) > 1 ? "大幅" : ""}${d > 0 ? "提升" : "下降"}了！`, { auto: 44 });
  }
  async function blink(side, times = 4) {
    const k = side === "a" ? "aBlink" : "eBlink";
    for (let i = 0; i < times * 2; i++) { BT[k] = i % 2 === 0; await wait(4); }
    BT[k] = false;
  }
  async function animHP(side) {
    const m = monOf(side), d = side === "a" ? BT.ad : BT.ed;
    const step = Math.max(0.35, m.max / 48);
    while (Math.abs(d.hp - m.hp) > 0.01) {
      d.hp = d.hp < m.hp ? Math.min(m.hp, d.hp + step) : Math.max(m.hp, d.hp - step);
      await wait(1);
    }
  }
  async function fainted(side) {
    sfx.faint();
    const k = side === "e" ? "eDrop" : "aDrop";
    for (let i = 1; i <= 12; i++) { BT[k] = i * 4; await wait(1); }
    if (side === "e") BT.eShow = false; else BT.aShow = false;
    BT[k] = 0;
    await say(`${who(side)}倒下了！`, { auto: 44 });
    if (side === "e") {
      const a = ally();
      if (a && a.hp > 0) {
        const xp = Math.max(1, Math.floor((SP[BT.enemy.id].xp * BT.enemy.lv) / 5 * (BT.wild ? 1 : 1.5)));
        await gainExp(a, xp);
      }
      const next = BT.team.findIndex((m) => m.hp > 0);
      if (next < 0) { BT.result = "win"; return; }
      BT.trShow = true; BT.trOut = 0;
      await sendEnemy(next);
      return;
    }
    if (!G.party.some((m) => m.hp > 0)) { BT.result = "lose"; return; }
    let idx = -1;
    while (idx < 0 || G.party[idx].hp <= 0) {
      idx = await partyMenu({ prompt: "要派哪一隻上場？", cancel: false, index: Math.max(0, G.party.findIndex((m) => m.hp > 0)) });
      if (G.party[idx].hp <= 0) await say(`${nm(G.party[idx])}已經沒有力氣戰鬥了！`, { auto: 40 });
    }
    box.visible = false;
    await sendAlly(idx);
  }
  async function gainExp(m, xp) {
    await say(`${nm(m)}得到了 ${xp} 點經驗值！`, { auto: 34 });
    let left = xp;
    while (left > 0 && m.lv < 50) {
      const need = expFor(m.lv + 1) - m.exp;
      const add = Math.min(left, need);
      const target = m.exp + add;
      const step = Math.max(1, (expFor(m.lv + 1) - expFor(m.lv)) / 40);
      while (BT.ad.exp < target) { BT.ad.exp = Math.min(target, BT.ad.exp + step); await wait(1); }
      m.exp = target; left -= add;
      if (m.exp >= expFor(m.lv + 1)) await levelUp(m);
    }
  }
  async function levelUp(m) {
    const oldMax = m.max;
    m.lv++;
    calc(m);
    m.hp = Math.min(m.max, m.hp + (m.max - oldMax));
    if (BT) { BT.ad.hp = m.hp; BT.ad.exp = m.exp; BT.leveled.add(m); }
    jingle(J.level);
    await say(`${nm(m)}升到了 Lv${m.lv}！`);
    for (const [l, mv] of SP[m.id].learn) if (l === m.lv && !m.moves.includes(mv)) await learnMove(m, mv);
  }
  async function learnMove(m, mv) {
    if (m.moves.length < 4) { m.moves.push(mv); jingle(J.get); await say(`${nm(m)}學會了${mv}！`); return; }
    await say(`${nm(m)}想要學${mv}，可是牠已經會四個招式了。`);
    while (true) {
      await say(`要忘記一個招式，改學${mv}嗎？`, { noWait: true });
      if ((await yesno()) === 0) {
        await say("要忘記哪一個招式？", { noWait: true });
        const i = await menu(m.moves, { x: 70, y: 18, w: 90 });
        if (i >= 0) {
          const old = m.moves[i];
          m.moves[i] = mv;
          await say("1、2、3……砰！");
          jingle(J.get);
          await say(`${nm(m)}忘記了${old}，學會了${mv}！`);
          return;
        }
      } else {
        await say(`真的不學${mv}嗎？`, { noWait: true });
        if ((await yesno()) === 0) { await say(`${nm(m)}沒有學會${mv}。`); return; }
      }
    }
  }
  async function throwBall() {
    G.bag.ball--;
    await say(`${PN}丟出了封印瓶！`, { auto: 16 });
    sfx.toss();
    BT.ball = { x: 30, y: 84, dx: 0 };
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      BT.ball.x = 30 + (128 - 30) * t;
      BT.ball.y = 84 + (36 - 84) * t - 46 * Math.sin(Math.PI * t);
      await wait(1);
    }
    for (let i = 7; i >= 0; i--) { BT.eScale = i / 8; await wait(1); }
    BT.eShow = false; BT.eScale = 1;
    for (let i = 0; i <= 8; i++) { BT.ball.y = 36 + i; await wait(1); }
    const e = BT.enemy, sp = SP[e.id];
    const p = clamp((((3 * e.max - 2 * e.hp) * sp.cr * 1.5) / (3 * e.max)) / 255, 0, 1);
    const q = Math.pow(p, 1 / 4);
    let n = 0;
    while (n < 4 && Math.random() < q) n++;
    const shakes = Math.min(3, n);
    for (let s = 0; s < shakes; s++) {
      await wait(18);
      sfx.shake();
      for (let k = 0; k < 16; k++) { BT.ball.dx = Math.round(Math.sin((k / 16) * Math.PI * 2) * 3); await wait(1); }
      BT.ball.dx = 0;
    }
    await wait(18);
    if (n === 4) {
      BT.ball.done = true;
      jingle(J.caught);
      await say(`太好了！抓到了${sp.name}！`);
      const isNew = catchReg(e.id);
      if (isNew) await say(`${sp.name}的資料登錄到圖鑑了！`);
      if (G.party.length < 6) G.party.push(e);
      else { e.hp = e.max; G.box.push(e); await say(`隊伍已經滿了，${sp.name}被送到補給站的電腦裡了。`); }
      BT.result = "caught";
      return;
    }
    BT.ball = null;
    BT.eShow = true;
    sfx.hit();
    await say(["噢！牠一下子就跑出來了！", "可惜！好像快抓到了！", "哎呀！只差一點點！", "哎呀！只差一點點！"][shakes], { auto: 50 });
  }
  async function evolveFlow(m) {
    const from = m.id, to = SP[m.id].evo[1];
    S.scene = "evolve";
    S.evo = { show: from };
    await fade(false);
    await say(`咦？${SP[from].name}的樣子有點奇怪……`);
    box.visible = false;
    for (let k = 0; k < 26; k++) {
      S.evo.show = k % 2 ? to : from;
      sfx.blip();
      await wait(Math.max(2, 14 - Math.floor(k / 2)));
    }
    S.evo.show = to;
    const oldMax = m.max;
    m.id = to;
    calc(m);
    m.hp = Math.min(m.max, m.hp + (m.max - oldMax));
    catchReg(to);
    jingle(J.evolve);
    await say(`恭喜！${SP[from].name}進化成了${SP[to].name}！`);
    box.visible = false;
    await fade(true);
    S.scene = "world";
    S.evo = null;
  }

  // ═════════════════════ 標題與開場 ═════════════════════
  async function titleFlow() {
    let newGame = true;
    if (hasSave()) {
      const i = await menu(["繼續遊戲", "新遊戲"], { x: 40, y: 92, w: 80, cancel: false });
      newGame = i === 1;
      if (newGame) {
        await say("要刪除之前的紀錄，重新開始嗎？", { noWait: true });
        if ((await yesno()) !== 0) { box.visible = false; return; }
        box.visible = false;
      }
    }
    await fade(true);
    if (!newGame && load()) {
      enterMap(S.map);
      S.scene = "world";
      await fade(false);
      return;
    }
    G = newSave();
    S.scene = "intro";
    await fade(false);
    await say("歡迎來到芭樂島！");
    await say("我是果園的阿公，平常除了種芭樂，也在研究島上的怪獸。");
    await say("這座島上住著各式各樣的怪獸。有的躲在草叢裡，有的住在山洞深處。");
    await say("人們和怪獸一起生活、一起冒險，一起變得更強。");
    await say("Max，今天你也要開始屬於你的冒險了！");
    box.visible = false;
    await fade(true);
    enterMap("home");
    Object.assign(S, { x: 5, y: 2, dir: "left", scene: "world" });
    await fade(false);
    await say("（按 START 可以打開選單。存檔、查看怪獸都在裡面。）");
    box.visible = false;
  }

  // ═════════════════════ 繪圖 ═════════════════════
  function frame(g, x, y, w, h) {
    g.rect(x, y, w, h, K);
    g.rect(x + 1, y + 1, w - 2, h - 2, PAPER);
    g.rect(x + 2, y + 2, w - 4, h - 4, K);
    g.rect(x + 3, y + 3, w - 6, h - 6, PAPER);
  }
  function cursor(g, x, y) {
    for (let i = 0; i < 4; i++) g.rect(x + i, y + i, 1, 9 - i * 2, K);
  }
  function arrow(g, x, y, up) {
    for (let i = 0; i < 4; i++) g.rect(x + (up ? 3 - i : i), y + i, (up ? i : 3 - i) * 2 + 1, 1, K);
  }
  function hpBar(g, x, y, w, hp, max) {
    const f = max ? hp / max : 0;
    g.rect(x, y, w, 4, K);
    g.rect(x + 1, y + 1, w - 2, 2, "#fff1e8");
    g.rect(x + 1, y + 1, Math.ceil((w - 2) * f), 2, f > 0.5 ? "#00c040" : f > 0.2 ? "#f0b000" : "#ff004d");
  }
  function disc(g, cx, cy, r, col) {
    for (let dy = -r; dy <= r; dy++) {
      const w = Math.floor(Math.sqrt(r * r - dy * dy + r * 0.6));
      g.rect(cx - w, cy + dy, w * 2 + 1, 1, col);
    }
  }
  function ellipse(g, cx, cy, rx, ry, col) {
    for (let dy = -ry; dy <= ry; dy++) {
      const w = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
      g.rect(cx - w, cy + dy, w * 2, 1, col);
    }
  }
  function drawBox(g) {
    frame(g, 0, 96, 160, 48);
    const pg = box.pages[box.page] || [];
    let left = box.shown;
    pg.forEach((line, i) => {
      g.text(line.slice(0, Math.max(0, left)), 8, 103 + i * 18, K);
      left -= line.length;
    });
    const total = pg.join("").length;
    if (box.active && !box.auto && !box.noWait && box.shown >= total && Math.floor(S.t / 16) % 2 === 0) arrow(g, 147, 134, false);
  }

  // 每張地圖預先畫好靜態圖塊，水和花另外每幀畫
  const mapCache = {};
  function mapCanvas(m) {
    if (mapCache[m.id]) return mapCache[m.id];
    const c = document.createElement("canvas");
    c.width = m.w * 16; c.height = m.h * 16;
    const x = c.getContext("2d");
    const anim = [];
    const r = (a, b, w, h, col) => { x.fillStyle = col; x.fillRect(a, b, w, h); };
    for (let ty = 0; ty < m.h; ty++) for (let tx = 0; tx < m.w; tx++) {
      const t = m.rows[ty][tx], px = tx * 16, py = ty * 16;
      const at = (dx, dy) => tileAt(tx + dx, ty + dy, m);
      if (t === "w" || t === "f") { anim.push([tx, ty, t]); continue; }
      let img = TILES[t] || TILES["."];
      if (t === "b" && at(0, -1) !== "b") img = TILES.bTop;
      x.drawImage(img, px, py);
      if (ROOF.has(t)) {
        if (!ROOF.has(at(0, -1))) r(px, py, 16, 1, K);
        if (!ROOF.has(at(-1, 0))) r(px, py, 1, 16, K);
        if (!ROOF.has(at(1, 0))) r(px + 15, py, 1, 16, K);
        if (WALL.has(at(0, 1))) { r(px, py + 14, 16, 2, "rgba(36,26,58,.45)"); r(px, py + 15, 16, 1, K); }
      }
      if (WALL.has(t)) {
        if (!WALL.has(at(-1, 0))) r(px, py, 1, 16, K);
        if (!WALL.has(at(1, 0))) r(px + 15, py, 1, 16, K);
        r(px, py + 15, 16, 1, K);
      }
      if (MTN.has(t)) {
        if (!MTN.has(at(0, 1))) { r(px, py + 14, 16, 1, "#7a5a40"); r(px, py + 15, 16, 1, K); }
      }
      if (t === "c") {
        if (CFLOOR.has(at(0, 1))) { r(px, py + 13, 16, 2, "#4a3428"); r(px, py + 15, 16, 1, K); }
        if (CFLOOR.has(at(0, -1))) r(px, py, 16, 1, K);
        if (CFLOOR.has(at(-1, 0))) r(px, py, 1, 16, K);
        if (CFLOOR.has(at(1, 0))) r(px + 15, py, 1, 16, K);
      }
    }
    mapCache[m.id] = { c, anim };
    return mapCache[m.id];
  }
  function charImg(n, moving, stepOdd) {
    if (n.look === "jar") return JAR;
    if (n.look === "king") return SP.king.img;
    const ch = CHARS[n.look];
    const frames = ch[n.dir];
    return moving ? frames[stepOdd ? 2 : 1] : frames[0];
  }
  function drawWorld(g) {
    const m = MAP(), mc = mapCanvas(m);
    const off = (mv) => (mv ? (1 - mv.t / 8) * 16 : 0);
    const pox = S.x * 16 - (S.mv ? S.mv.dx * off(S.mv) : 0), poy = S.y * 16 - (S.mv ? S.mv.dy * off(S.mv) : 0);
    const camX = Math.round(pox - 64), camY = Math.round(poy - 64);
    g.clear("#000");
    const tx0 = Math.floor(camX / 16), ty0 = Math.floor(camY / 16);
    for (let ty = ty0; ty <= ty0 + 10; ty++) for (let tx = tx0; tx <= tx0 + 10; tx++) {
      if (tx >= 0 && ty >= 0 && tx < m.w && ty < m.h) continue;
      const b = tileAt(tx, ty, m);
      g.ctx.drawImage(b === "w" ? WATER[0] : TILES[b], tx * 16 - camX, ty * 16 - camY);
    }
    g.ctx.drawImage(mc.c, -camX, -camY);
    const wf = Math.floor(S.t / 20) % 4, ff = Math.floor(S.t / 30) % 2;
    for (const [tx, ty, t] of mc.anim) {
      const sx = tx * 16 - camX, sy = ty * 16 - camY;
      if (sx < -16 || sy < -16 || sx > SW || sy > SH) continue;
      if (t === "w") {
        g.ctx.drawImage(WATER[wf], sx, sy);
        const above = tileAt(tx, ty - 1, m);
        if (above !== "w" && above !== " ") g.rect(sx, sy, 16, 2, "#c8e8ff");
      } else g.ctx.drawImage(FLOWER[ff], sx, sy);
    }
    const ents = npcsHere().map((n) => ({
      n, img: charImg(n, !!n.mv && n.mv.t < 5, (n.steps || 0) % 2),
      x: n.x * 16 - (n.mv ? n.mv.dx * off(n.mv) : 0), y: n.y * 16 - (n.mv ? n.mv.dy * off(n.mv) : 0),
    }));
    ents.push({ me: true, img: charImg({ look: "max", dir: S.dir }, !!S.mv && S.mv.t < 5, S.step % 2), x: pox, y: poy });
    ents.sort((a, b) => a.y - b.y);
    for (const e of ents) {
      const sx = Math.round(e.x - camX), sy = Math.round(e.y - camY);
      const bob = e.n && e.n.look === "king" ? Math.round(Math.sin(S.t / 12)) : 0;
      g.draw(e.img, sx, sy - 4 + bob);
      const tx = Math.round(e.x / 16), ty = Math.round(e.y / 16);
      if (tileAt(tx, ty, m) === "," && !(e.me && S.mv && S.mv.t < 4)) g.ctx.drawImage(TILES[","], 0, 9, 16, 7, sx, sy + 9, 16, 7);
      if (e.n && S.alert === e.n) {
        g.rect(sx + 3, sy - 20, 10, 14, K); g.rect(sx + 4, sy - 19, 8, 12, "#fff1e8");
        g.rect(sx + 7, sy - 17, 2, 6, "#ff004d"); g.rect(sx + 7, sy - 10, 2, 2, "#ff004d");
      }
    }
    if (S.locT > 0) {
      const a = S.locT > 100 ? 1 : S.locT / 100;
      g.ctx.globalAlpha = a;
      frame(g, 2, 2, 88, 24);
      g.text(m.name, 46, 8, K, { align: "center" });
      g.ctx.globalAlpha = 1;
    }
  }
  function drawBattle(g) {
    g.clear("#f8f4e8");
    const sl = BT.slide;
    // 地面
    ellipse(g, 128 - sl * 160, 50, 30, 6, "#d8e8b8");
    ellipse(g, 36 + sl * 160, 92, 34, 6, "#d8e8b8");
    // 敵方
    const eImg = SP[BT.enemy.id].img;
    if (BT.trShow && BT.tr) {
      const ti = CHARS[BT.tr.look || "una"].down[0];
      g.draw(ti, 104 - sl * 160 + BT.trOut * 70, 2, false, 3);
    }
    if (BT.eShow && !BT.eBlink) {
      const s = 3 * BT.eScale, x = 128 - (16 * s) / 2 - sl * 160 - BT.lungeE, y = 50 - 16 * s + 2 + BT.eDrop;
      g.ctx.save(); g.ctx.beginPath(); g.ctx.rect(0, 0, SW, 52); g.ctx.clip();
      g.ctx.drawImage(eImg, Math.round(x), Math.round(y), 16 * s, 16 * s);
      g.ctx.restore();
    }
    // 我方
    if (BT.meShow) g.draw(CHARS.max.up[0], 12 + sl * 160 - BT.meOut * 70, 44, false, 3);
    if (BT.aShow && !BT.aBlink) {
      const m = ally(), s = 3 * BT.aScale, x = 36 - (16 * s) / 2 + BT.lungeA, y = 94 - 16 * s + BT.aDrop;
      g.ctx.save(); g.ctx.beginPath(); g.ctx.rect(0, 0, SW, 96); g.ctx.clip();
      g.ctx.drawImage(SP[m.id].imgF, Math.round(x), Math.round(y), 16 * s, 16 * s);
      g.ctx.restore();
    }
    // 封印瓶
    if (BT.ball) g.draw(JAR, BT.ball.x - 8 + BT.ball.dx, BT.ball.y - 8);
    // 資訊框
    if (BT.eShow && sl === 0) {
      const e = BT.enemy;
      g.rect(2, 4, 92, 30, K); g.rect(3, 5, 90, 28, PAPER);
      g.text(nm(e), 7, 6, K);
      g.text(`Lv${e.lv}`, 90, 6, K, { align: "right" });
      hpBar(g, 7, 24, 82, Math.ceil(BT.ed.hp), e.max);
    }
    if (BT.aShow) {
      const a = ally();
      g.rect(70, 56, 88, 38, K); g.rect(71, 57, 86, 36, PAPER);
      g.text(nm(a), 75, 58, K);
      g.text(`Lv${a.lv}`, 154, 58, K, { align: "right" });
      hpBar(g, 75, 73, 78, Math.ceil(BT.ad.hp), a.max);
      g.text(`${Math.ceil(BT.ad.hp)}/${a.max}`, 154, 78, K, { align: "right" });
      const lo = expFor(a.lv), hi = expFor(a.lv + 1);
      g.rect(75, 91, 78, 1, "#d8d0c0");
      g.rect(75, 91, Math.floor(78 * clamp((BT.ad.exp - lo) / (hi - lo), 0, 1)), 1, "#29adff");
    }
  }
  function drawTitle(g) {
    const t = S.t;
    g.clear("#8fd0ff");
    g.rect(0, 70, SW, 74, "#a8dc78");
    g.rect(0, 70, SW, 2, "#78c050");
    for (const [x, y] of [[20, 14], [110, 24], [70, 8]]) {
      const cx = (x + t / 8) % 200 - 20;
      g.rect(cx, y, 24, 6, "#fff1e8"); g.rect(cx + 4, y - 3, 14, 4, "#fff1e8");
    }
    for (let i = 0; i < 6; i++) g.ctx.drawImage(TILES.g, i * 30 - 6, 56);
    const title = "芭樂島";
    g.ctx.font = `28px ${FONT}`;
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) g.text(title, 80 + dx, 10 + dy, K, { size: 28, align: "center" });
    g.text(title, 80, 10, "#8be04a", { size: 28, align: "center" });
    g.text("怪獸冒險", 80, 44, "#fff1e8", { align: "center", shadow: K });
    const bob = Math.round(Math.sin(t / 15) * 2);
    g.draw(SP.king.img, 56, 74 + bob, false, 3);
    if (S.scene === "title" && !ui.length && Math.floor(t / 30) % 2 === 0) g.text("按 A 開始", 80, 126, K, { align: "center" });
  }
  function drawIntro(g) {
    g.clear("#10131f");
    g.draw(CHARS.grandpa.down[0], 56, 18, false, 3);
    g.draw(SP.sprout.img, 112, 46 + Math.round(Math.sin(S.t / 10)), false, 2);
  }
  function drawEvolve(g) {
    g.clear("#10131f");
    const sp = SP[S.evo.show];
    for (let i = 0; i < 12; i++) {
      const a = (S.t / 40 + i / 12) * Math.PI * 2, r = 50 + Math.sin(S.t / 9 + i) * 8;
      g.rect(80 + Math.cos(a) * r, 50 + Math.sin(a) * r * 0.6, 2, 2, i % 2 ? "#ffec27" : "#8be04a");
    }
    g.draw(sp.img, 56, 22, false, 3);
  }
  function drawCredits(g) {
    g.clear("#1d2b53");
    for (let i = 0; i < 30; i++) g.rect((i * 53) % 160, (i * 37 + S.t / 4) % 96, 1, 1, "#fff1e8");
    const got = DEX.filter((d) => G.caught[d.id]);
    got.forEach((d, i) => {
      const x = 8 + (i % 8) * 19, y = 8 + Math.floor(i / 8) * 22 + Math.round(Math.sin(S.t / 10 + i) * 2);
      g.draw(d.img, x, y);
    });
    g.text("THE END?", 80, 66, "#ffec27", { align: "center", shadow: K });
  }
  function drawPanel(g) {
    const body = "#2f9a52", dark = "#1f6e3a", lite = "#5cc06e";
    g.rect(0, 144, W, 112, body);
    g.rect(0, 144, W, 3, K);
    g.rect(0, 147, W, 2, lite);
    g.text("GUAVA BOY", 80, 152, "#c8f0b0", { align: "center" });
    // 十字鍵
    const pressed = (b) => inp.held[b];
    disc(g, PAD.x, PAD.y, 27, dark);
    g.rect(PAD.x - 8, PAD.y - 24, 16, 48, K);
    g.rect(PAD.x - 24, PAD.y - 8, 48, 16, K);
    g.rect(PAD.x - 7, PAD.y - 23, 14, 46, "#3a3a4a");
    g.rect(PAD.x - 23, PAD.y - 7, 46, 14, "#3a3a4a");
    const hl = "#6a6a80";
    if (pressed("up")) g.rect(PAD.x - 7, PAD.y - 23, 14, 15, hl);
    if (pressed("down")) g.rect(PAD.x - 7, PAD.y + 8, 14, 15, hl);
    if (pressed("left")) g.rect(PAD.x - 23, PAD.y - 7, 15, 14, hl);
    if (pressed("right")) g.rect(PAD.x + 8, PAD.y - 7, 15, 14, hl);
    disc(g, PAD.x, PAD.y, 4, "#2a2a38");
    // A／B
    for (const [b, p, lb] of [["a", BTN_A, "A"], ["b", BTN_B, "B"]]) {
      disc(g, p.x, p.y + 2, 13, dark);
      disc(g, p.x, p.y, 13, K);
      disc(g, p.x, p.y, 12, pressed(b) ? "#c8205a" : "#ff3a7a");
      if (!pressed(b)) g.rect(p.x - 6, p.y - 8, 5, 2, "#ff9ac0");
      g.text(lb, p.x, p.y - 6, "#fff1e8", { align: "center" });
    }
    // START
    g.rect(BTN_ST.x, BTN_ST.y, BTN_ST.w, BTN_ST.h, K);
    g.rect(BTN_ST.x + 1, BTN_ST.y + 1, BTN_ST.w - 2, BTN_ST.h - 2, pressed("start") ? "#5f574f" : "#8a8a9a");
    g.text("START", BTN_ST.x + BTN_ST.w / 2, BTN_ST.y + 12, "#c8f0b0", { align: "center" });
    // 喇叭孔
    for (let i = 0; i < 5; i++) for (let k = 0; k < 4; k++) g.rect(126 + i * 6 - k * 2, 230 + k * 5, 2, 2, dark);
  }

  // ═════════════════════ 主迴圈 ═════════════════════
  const canvas = document.getElementById("game");
  PX.run(canvas, {
    width: W, height: H,
    init() {},
    update(dt, api) {
      readInput(api);
      S.t++;
      if (S.bumpT > 0) S.bumpT--;
      if (S.locT > 0) S.locT--;
      for (let i = timers.length - 1; i >= 0; i--) {
        if (--timers[i].n <= 0) { const t = timers[i]; timers.splice(i, 1); t.r(); }
      }
      if (S.scene === "world" || S.scene === "battle") G.time += dt;
      if (S.scene === "world") advanceMoves();
      if (ui.length) ui[ui.length - 1].update();
      else if (box.active) updateBox();
      else if (S.scene === "world") updateWorld();
      else if (S.scene === "title" && !busy && (inp.press.a || inp.press.start)) { sfx.blip(); run(titleFlow); }
      if (S.scene === "world" && S.lastMap !== S.map) { S.lastMap = S.map; S.locT = MAP().w > 10 ? 150 : 0; }
    },
    draw(g) {
      const ctx = g.ctx;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, SW, SH); ctx.clip();
      if (S.scene === "world") drawWorld(g);
      else if (S.scene === "battle" && BT) drawBattle(g);
      else if (S.scene === "intro") drawIntro(g);
      else if (S.scene === "evolve") drawEvolve(g);
      else if (S.scene === "credits") drawCredits(g);
      else drawTitle(g);
      if (S.flash) g.rect(0, 0, SW, SH, "rgba(16,19,31,.85)");
      if (S.wipe) {
        const n = Math.ceil(S.wipe * 9);
        for (let i = 0; i < 9; i++) { const w = Math.min(160, n * 20 - i * 6); if (w > 0) g.rect(i % 2 ? SW - w : 0, i * 16, w, 16, K); }
      }
      if (S.fade) g.rect(0, 0, SW, SH, `rgba(16,19,31,${[0, 0.4, 0.75, 1][S.fade]})`);
      if (box.visible) drawBox(g);
      for (const L of ui) L.draw(g);
      ctx.restore();
      drawPanel(g);
    },
  });

  // 給開發測試用（在 console 檢查資料）
  window.GuavaIsland = { MAPS, DEX, MOVES, G: () => G, S, makeMon, calc, expFor, eff, state: () => ({ box: box.active, boxText: box.pages.flat().join(""), ui: ui.length, busy, battle: !!BT }) };
})();

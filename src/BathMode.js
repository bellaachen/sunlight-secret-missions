/* =========================================================
 * BathMode — 浴室・夜晚：主人睡前坐在馬桶上滑手機
 *
 * 使用：選關選「浴室・夜晚」後呼叫 ssmApplyBath()（在 Phaser 開始之前），BedroomScene 看到 this.bath 就走這裡。
 * 需要先載入 src/DayMode.js（共用 DayAlert 警戒值、DayMission 點兩下睡覺、DayHUD 介面）。
 *
 * 圖：assets/bathroom/
 *   bath_full.webp        房間（references/bathroom/bathroom_night_base.png，縮成 1672×941）
 *   owner_<動作>.png       主人＋馬桶那一塊（tools/build_bath_owner.py），房間座標 (20, 280)
 *   sprite_／patch_<道具>  會被撥動的道具和「沒有它」的補丁（tools/build_bath_props.py，座標在 props.json → BATH_PROPS）
 *
 * 主人的節奏（PRD）：滑手機（安全）→ 有時看到好笑影片笑出來（最安全，走路、搗蛋都不加警戒）
 *                     → 停下來（預告）→ 抬頭看浴室（看過來）→ 回去滑手機
 * 水龍頭打開的那幾秒，水聲蓋住腳步聲：跟主人在笑一樣
 * ========================================================= */

const BATH_PROPS = {        // tools/build_bath_props.py → assets/bathroom/props.json
  tp: { sprite: [197, 453, 55, 70], patch: [184, 440] },
  cup: { sprite: [491, 304, 30, 78], patch: [480, 293] },          // tools/fix_bath_cup.py（只留杯子和牙刷，不帶到鏡框、窗框）
  duck: { sprite: [1507, 470, 76, 79], patch: [1486, 455] },
  towel: { pos: [1437, 404], size: [162, 313], bar: [[1452, 414], [1588, 451]], mounts: [1430, 394] },   // 米色浴巾（GPT：references/bathroom/gpt_towel_beige.png）
  litterFront: [636, 516],
};
const BATH_OWNER = { x: 20, y: 280 };
const BATH_DAY_CUP = { sprite: [491, 302, 28, 80], patch: [477, 288] };   // 白天的漱口杯（tools/build_bath_day.py）
const BATH_MAT = [[1035, 706], [1190, 645], [1372, 750], [1215, 826]];   // 浴室踏墊（玻璃門外）
const BATH_TOWEL = { x: 1518, y: 590 };   // 浴巾中間（點這裡扯；範圍蓋住整條浴巾再大一圈）
const BATH_DUCK = { x: 1218, y: 450, scale: 0.9 };      // 小鴨子漂在浴缸左邊的水上（背景圖裡的鴨子用補丁蓋掉，改畫在這裡）                     // 浴巾桿的中心（掛在淋浴間玻璃外側）
// 洗手盆裡的水（水滿的時候）：四個角（左上、右上、右下、左下；洗手盆是梯形，前面比較寬）＋圓角半徑 r；開發版可以按 V 調
const SINK_BASIN = { pts: [[284, 411], [404, 398], [433, 412], [310, 426]], r: 14 };   // Bella 在開發版調好的（2026-12-08）
function sinkShape(k, dx = 0, dy = 0, B = SINK_BASIN) {          // 圓角四邊形；k＝往中心縮放（1＝水滿）
  const Q = B.pts, cx = Q.reduce((a, p) => a + p[0], 0) / 4, cy = Q.reduce((a, p) => a + p[1], 0) / 4;
  const P = Q.map(([x, y]) => ({ x: cx + (x - cx) * k + dx, y: cy + (y - cy) * k + dy })), out = [];
  for (let i = 0; i < 4; i++) {
    const c = P[i], a = P[(i + 3) % 4], b = P[(i + 1) % 4];
    const la = Math.hypot(a.x - c.x, a.y - c.y), lb = Math.hypot(b.x - c.x, b.y - c.y), r = Math.min(B.r * k, la / 2, lb / 2);
    const p0 = { x: c.x + (a.x - c.x) / la * r, y: c.y + (a.y - c.y) / la * r }, p1 = { x: c.x + (b.x - c.x) / lb * r, y: c.y + (b.y - c.y) / lb * r };
    for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; out.push({ x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y, corner: i }); }
  }
  return out;
}
const BATH_LAP = { x: 196, y: 600 };                    // 主人大腿上（阿光坐的地方）
const BATH_LAP_PER_SEC = 18;                             // 待在主人腿上：警戒值每秒 +18（PRD 沒有，Bella 2026-12-08：要漲很快）
const BATH_TP_END = { x: 251, y: 497 };                 // 捲筒衛生紙的下緣（主人圖裡的紙捲位置；從這裡被拉出來）
const BATH_TP_W = { roll: 36, twist: 18, floor: 15 };   // 拉出來的衛生紙寬度：剛出紙捲（跟紙捲一樣寬）／被拉扭的地方／平躺在地上
const BATH_TP_COLOR = { paper: 0xfdeee4, shade: 0xe2c3b0, edge: 0xd9b7a3, perf: 0xead3c4 };   // 跟底圖的紙捲同色（暖暖的白）
const SINK_DEFAULT = JSON.parse(JSON.stringify(SINK_BASIN));
const BATH_WATER_MS = 6000;                                               // 水龍頭開著幾毫秒

const BATH_MISSION = {
  id: 'bath_nap', title: '浴室的秘密任務', cardTitle: '🐾 睡前的秘密任務', finalText: '在浴室踏墊上睡著',
  successText: '在踏墊上睡著了 💤', failText: '被主人發現了！任務失敗', failBar: '被主人發現了…',
  steps: [{ id: 'findSun', text: '走到踏墊上' }, { id: 'nap', text: '在踏墊上睡著' }],
  napSeconds: 8, taskGoal: 5,
  sunZones: [], cozyLevels: [],
  rewards: { base: 100, quiet: 50, calm: 20 },
  titles: { base: '浴室小搗蛋', quiet: '木頭人大師', all: '浴室破壞王' },
  bonus: [
    { id: 'tp', text: '把捲筒衛生紙撥下來', points: 40 },
    { id: 'faucet', text: '打開洗手台的水龍頭', points: 30 },
    { id: 'brush', text: '把牙刷撥進洗手台', points: 40 },
    { id: 'duck', text: '把小鴨子撈出來', points: 40 },
    { id: 'towel', text: '把浴巾扯下來', points: 40 },
    { id: 'litter', text: '用超大貓砂盆上廁所', points: 50 },
  ],
  feetZone: { x: -999, y: -999, rx: 1, ry: 1 },
};

/* ---------- 浴室・白天：主人站在洗手台前刷牙（背對鏡頭，透過起霧的鏡子看得到後面）---------- */
const BATH_DAY_OWNER = { x: 188, y: 100 };          // owner_day_<動作>.png 的房間座標（tools/build_bath_day.py）
// 鏡子照得到的地板（主人腳邊往畫面前方展開的梯形）：主人照鏡子時，阿光在這裡面動會被看到
const BATH_MIRROR_ZONE = [[250, 726], [474, 704], [720, 941], [30, 941]];
const BATH_HEEL = { x: 388, y: 712 };               // 主人的腳跟（撲這裡）
const BATH_HEEL_BUMP = 15;                           // 撲腳跟：警戒值一次 +15（夜晚跳到腿上是 +10）
const BATH_HEEL_MS = 1400;                           // 主人被咬、低頭看腳的時間
// 浴缸裡（白天）：腳踩的地方在浴缸前緣後面一點 → 下半身被浴缸擋住
// 浴缸邊緣（白天，Bella 2026-12-08 畫的紅線）：後緣＋前緣，兩端接起來是一圈；中間（浴缸裡）不能走
const BATH_TUB_RIM = [[1110, 366], [1200, 358], [1300, 374], [1400, 403], [1515, 432], [1600, 462], [1650, 500], [1640, 560], [1560, 590], [1450, 578], [1350, 536], [1250, 500], [1160, 470], [1110, 446]];
const BATH_TUB_HOLE = [[1160, 398], [1300, 400], [1420, 430], [1560, 470], [1600, 520], [1540, 556], [1450, 546], [1350, 506], [1250, 474], [1160, 446]];
// 浴缸裡（綠圈）：阿光的位置在浴缸中間；畫的時候整隻往下沉到浴缸前緣後面（下半身被擋住，有深度）
const BATH_TUB_IN = [[1180, 410], [1300, 412], [1420, 440], [1550, 480], [1570, 520], [1500, 535], [1400, 505], [1300, 475], [1200, 448]];
const BATH_TUB_LIP = [[1100, 425], [1170, 446], [1250, 476], [1350, 506], [1450, 548], [1550, 560], [1620, 540], [1680, 520]];   // 浴缸前緣的上沿
const bathTubLip = x => { const L = BATH_TUB_LIP; for (let i = 1; i < L.length; i++) if (x <= L[i][0]) { const [x0, y0] = L[i - 1], [x1, y1] = L[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); } return L[L.length - 1][1]; };
const BATH_TUB_FRONT = { x: 1135, y: 434 };        // 浴缸前面（tub_front_day.png）：阿光在浴缸裡時蓋在他前面
const BATH_PLANT = { sprite: [54, 128, 114, 241], patch: [42, 116] };   // 架子上的盆栽（tools/build_bath_day.py）
const BATH_DAY_FEET = [[300, 694], [452, 676], [458, 718], [304, 732]];   // 主人站的地方（地板上不能走）
// 主人每張圖裡要放大到右上角大頭圓的位置（房間座標）：背對時看鏡子裡的倒影，轉過來時看她本人
const BATH_DAY_FACE = {
  brush: { x: 280, y: 268, r: 78 }, mirror: { x: 282, y: 254, r: 78 }, rinse: { x: 270, y: 266, r: 78 },
  ouch: { x: 394, y: 354, r: 84 }, caught: { x: 442, y: 370, r: 84 },
};
const BATH_DAY_MISSION = {
  id: 'bath_day_nap', title: '浴室的秘密任務', cardTitle: '🐾 早晨的秘密任務', finalText: '在浴室踏墊上睡著',
  successText: '在踏墊上睡著了 💤', failText: '被主人發現了！任務失敗', failBar: '被主人發現了…',
  steps: [{ id: 'findSun', text: '走到踏墊上' }, { id: 'nap', text: '在踏墊上睡著' }],
  napSeconds: 8, taskGoal: 5,
  sunZones: [], cozyLevels: [],
  rewards: { base: 100, quiet: 50, calm: 20 },
  titles: { base: '浴室小搗蛋', quiet: '木頭人大師', all: '浴室破壞王' },
  bonus: [
    { id: 'tp', text: '把捲筒衛生紙撥下來', points: 40 },
    { id: 'brush', text: '把漱口杯撥到地上', points: 40 },
    { id: 'heel', text: '撲主人的腳跟', points: 50 },
    { id: 'tub', text: '在空浴缸裡打滾', points: 40 },
    { id: 'plant', text: '把盆栽撥下來', points: 50 },
    { id: 'towel', text: '把浴巾扯下來', points: 40 },
    { id: 'litter', text: '用超大貓砂盆上廁所', points: 50 },
  ],
  feetZone: { x: -999, y: -999, rx: 1, ry: 1 },
};
const ssmBathDay = () => !!(window.SSM_LEVEL && window.SSM_LEVEL.room === 'bath' && window.SSM_LEVEL.time === 'day');

/** （備用：沒有 src/BathDayLayout.js 時才用）白天：主人站在洗手台左半邊 → 洗手台只剩右半邊能走、沒有水龍頭和主人腿上；浴缸是空的（可以跳進去打滾）；多一個撲腳跟 */
function ssmBathDayLayout(cfg) {
  cfg.zones = cfg.zones.filter(z => !['lap', 'bath_faucet', 'bath_duck'].includes(z.id));
  delete cfg.levels.lap; delete cfg.platforms.lap;
  cfg.platforms.floor.exits = cfg.platforms.floor.exits.filter(e => e !== 'lap');
  cfg.blockedFloorPolygons.push(BATH_DAY_FEET);
  const S = cfg.levels.sink;                          // 洗手台：主人擋住左半邊（她站在檯面前面，阿光走過去會畫在她身上）
  S.walk.polygon = [[505, 418], [613, 405], [546, 367], [505, 371]];
  S.tapArea = [[495, 363], [632, 345], [634, 640], [495, 656]];
  S.tapLine = [[510, 399], [612, 386]];
  const sz = cfg.zones.find(z => z.id === 'sink');
  if (sz) { sz.point = { x: 540, y: 400 }; sz.target = [{ x: 535, y: 397 }, { x: 570, y: 394 }]; sz.approach = sz.approach.filter(a => a.x > 470); }
  S.exitApproach = { sill: { x: 578, y: 398, radius: 40 } };
  const tp = cfg.zones.find(z => z.id === 'bath_tp');
  if (tp) { tp.requires = ['floor']; delete tp.approachFrom.sink; }
  // 浴缸分兩層（編輯模式各自一個圖層）：
  //   tub    浴缸邊緣：靠牆那一邊的後緣（站在上面看得到整隻）
  //   tub_in 浴缸裡：白天沒水，整隻跳進去，下半身被浴缸前面擋住（有深度）
  const T = cfg.levels.tub;
  T.label = '浴缸邊緣'; T.jumpLabel = '跳上浴缸邊緣'; T.land = { x: 1182, y: 765 };
  T.walk = { polygon: BATH_TUB_RIM, blocked: [BATH_TUB_HOLE], refOffset: 260 };
  T.tapArea = [[1100, 350], [1660, 480], [1660, 600], [1100, 480]];
  T.tapLine = [[1250, 490], [1450, 565]];
  T.exitTarget = { tub_in: { x: 1350, y: 465 } };
  const levels = {};                                  // 「浴缸裡」放在「浴缸邊緣」前面：點浴缸中間＝跳進去
  for (const [k, v] of Object.entries(cfg.levels)) {
    if (k === 'tub') levels.tub_in = { label: '浴缸裡', jumpLabel: '跳進浴缸裡', land: { x: 1182, y: 765 },
      walk: { polygon: BATH_TUB_IN, blocked: [], refOffset: 300 },
      tapArea: BATH_TUB_HOLE, tapLine: [[1250, 450], [1500, 515]] };
    levels[k] = v;
  }
  cfg.levels = levels;
  const tz = cfg.zones.find(z => z.id === 'tub');     // 從地板：直接跳進浴缸裡
  if (tz) { tz.label = '跳進空浴缸'; tz.level = 'tub_in'; tz.target = [{ x: 1300, y: 450 }, { x: 1400, y: 480 }]; }
  cfg.platforms.floor.exits = cfg.platforms.floor.exits.map(e => e === 'tub' ? 'tub_in' : e);
  cfg.platforms.tub = { exits: ['tub_in', 'floor'] };
  cfg.platforms.tub_in = { exits: ['floor'] };
  cfg.zones.push({ id: 'tub_rim', type: 'jump', label: '跳上浴缸邊緣', point: { x: 1300, y: 388 }, radius: 50, requires: ['tub_in'],
    approachFrom: { tub_in: { x: 1350, y: 465, radius: 220 } }, target: { x: 1300, y: 388 }, level: 'tub' });
  // 馬桶蓋、水箱、窗台：新的平台（主人沒坐在馬桶上）
  Object.assign(cfg.levels, {
    toilet: { label: '馬桶蓋上', jumpLabel: '跳回馬桶蓋', land: { x: 190, y: 782 },
      walk: { polygon: [[95, 560], [150, 535], [215, 550], [200, 578], [120, 585]], blocked: [], refOffset: 170 },
      tapArea: [[60, 500], [240, 500], [240, 640], [60, 640]], tapLine: [[110, 568], [205, 560]] },
    tank: { label: '馬桶水箱上', jumpLabel: '跳上水箱', land: { x: 190, y: 782 },
      walk: { polygon: [[45, 414], [160, 404], [166, 424], [50, 434]], blocked: [], refOffset: 276 },
      tapArea: [[25, 380], [185, 380], [185, 470], [25, 470]], tapLine: [[60, 422], [155, 414]],
      exitApproach: { toilet: { x: 120, y: 420, radius: 60 }, floor: { x: 140, y: 418, radius: 60 } },
      exitTarget: { toilet: { x: 150, y: 560 } } },
    shelf: { label: '植物架上', jumpLabel: '跳上植物架', land: { x: 190, y: 782 },
      walk: { polygon: [[40, 203], [186, 200], [188, 214], [42, 218]], blocked: [], refOffset: 488 },
      tapArea: [[25, 120], [195, 120], [195, 245], [25, 245]], tapLine: [[60, 210], [170, 207]],
      exitTarget: { tank: { x: 105, y: 420 } } },
    sill: { label: '窗台上', jumpLabel: '跳上窗台', land: { x: 985, y: 650 },
      walk: { polygon: [[545, 280], [938, 254], [940, 268], [547, 296]], blocked: [], refOffset: 320 },
      tapArea: [[525, 225], [955, 215], [955, 300], [525, 325]], tapLine: [[560, 288], [930, 262]],
      exitApproach: { sink: { x: 590, y: 287, radius: 50 }, floor: { x: 905, y: 262, radius: 60 } },
      exitTarget: { sink: { x: 570, y: 394 } } },
  });
  cfg.platforms.floor.exits.push('toilet', 'sill');
  Object.assign(cfg.platforms, { toilet: { exits: ['floor'] }, tank: { exits: ['toilet', 'floor'] }, shelf: { exits: ['tank', 'floor'] }, sill: { exits: ['sink', 'floor'] } });
  cfg.zones.push(
    { id: 'toilet', type: 'jump', label: '跳上馬桶蓋', point: { x: 150, y: 555 }, radius: 60, requires: ['floor'],
      approach: [{ x: 120, y: 790, radius: 60 }, { x: 215, y: 785, radius: 60 }, { x: 272, y: 740, radius: 45 }],
      target: [{ x: 150, y: 560 }], level: 'toilet' },
    { id: 'tank', type: 'jump', label: '跳上馬桶水箱', point: { x: 105, y: 420 }, radius: 50, requires: ['toilet'],
      approachFrom: { toilet: { x: 130, y: 560, radius: 60 } }, target: { x: 105, y: 420 }, level: 'tank' },
    { id: 'sill', type: 'jump', label: '跳上窗台', point: { x: 600, y: 285 }, radius: 50, requires: ['sink'],
      approachFrom: { sink: { x: 578, y: 398, radius: 40 } }, target: { x: 600, y: 285 }, level: 'sill' },
    { id: 'sill_floor', type: 'jump', label: '跳上窗台', point: { x: 905, y: 263 }, radius: 50, requires: ['floor'],
      approach: [{ x: 985, y: 640, radius: 55 }], target: [{ x: 905, y: 263 }], level: 'sill' },
    { id: 'shelf', type: 'jump', label: '跳上植物架', point: { x: 165, y: 208 }, radius: 50, requires: ['tank'],
      approachFrom: { tank: { x: 110, y: 420, radius: 80 } }, target: { x: 165, y: 208 }, level: 'shelf' },
    { id: 'bath_plant', type: 'interact', bonus: 'plant', label: '把盆栽撥下來', point: { x: 115, y: 175 }, radius: 50,
      requires: ['shelf'], approachFrom: { shelf: { x: 165, y: 208, radius: 70 } } });
  cfg.version = (cfg.version || '') + '|bath-day-3';
  // 浴缸照 Bella 2026-12-08 畫的重做（邊緣一圈、浴缸裡在中間）：編輯草稿裡舊的浴缸設定不套用，其他她調過的照樣留著
  cfg.draftSkip = { levels: ['tub', 'tub_in'], zones: ['tub', 'tub_rim', 'bath_tub'], before: Date.parse('2026-12-08T13:25:00Z') };
  cfg.zones.push(
    { id: 'bath_heel', type: 'interact', bonus: 'heel', label: '撲主人的腳跟', point: { x: BATH_HEEL.x, y: BATH_HEEL.y }, radius: 52,
      requires: ['floor'], approachFrom: { floor: { x: 392, y: 772, radius: 52 } } },
    { id: 'bath_tub', type: 'interact', bonus: 'tub', label: '在空浴缸裡打滾', point: { x: 1380, y: 475 }, radius: 45, tapPoly: BATH_TUB_HOLE,
      requires: ['tub_in'], approachFrom: { tub_in: { x: 1350, y: 465, radius: 260 } } });
}

/** 選了浴室：把房間圖、場景設定換成浴室（Phaser 建立之前呼叫） */
function ssmApplyBath() {
  const B = window.SUNLIGHT_BEDROOM_INLINE;
  if (!B) return false;
  const day = ssmBathDay();
  B.images.bedroom_full = day ? 'assets/bathroom/bath_full_day.webp' : 'assets/bathroom/bath_full.webp';
  const cfg = B.config = JSON.parse(JSON.stringify(B.config));
  // 碰撞、平台、觸發範圍、落點：src/BathLayout.js（Bella 在編輯模式調好的）
  // 白天：src/BathDayLayout.js（Bella 2026-12-09 匯出的）；沒有那個檔案才用夜晚的設定＋ssmBathDayLayout 改出來
  const dayLay = day && typeof BATH_DAY_LAYOUT !== 'undefined';
  const LAY = JSON.parse(JSON.stringify(dayLay ? BATH_DAY_LAYOUT : BATH_LAYOUT));
  cfg.player.spawn = LAY.spawn;
  ['walkArea', 'blockedFloorPolygons', 'levels', 'platforms', 'zones'].forEach(k => { cfg[k] = LAY[k]; });
  if (dayLay) cfg.version = (cfg.version || '') + '|bath-day-3';     // 跟 Bella 的編輯草稿同一個版本
  else if (day) ssmBathDayLayout(cfg);
  cfg.occluders = [];
  cfg.lockedHints = [];
  delete cfg.cup;
  cfg.missions = [JSON.parse(JSON.stringify(day ? BATH_DAY_MISSION : BATH_MISSION))];
  window.SUNLIGHT_INTERACT_INLINE = null;          // 臥室的玩具、地毯不放進浴室
  return true;
}

/* ---------- 馬桶上的主人：滑手機 →（笑）→ 停下來 → 抬頭看 → 回去滑 ---------- */
class BathOwner extends Phaser.Events.EventEmitter {
  constructor(scene) {
    super();
    this.s = scene;
    this.img = scene.add.image(BATH_OWNER.x, BATH_OWNER.y, 'bath_owner_scroll').setOrigin(0).setDepth(0.5);
    this.q = scene.add.text(BATH_OWNER.x + 175, BATH_OWNER.y + 40, '？', { fontFamily: UI_FONT, fontSize: '40px', color: '#e8a23a', fontStyle: '700' })
      .setStroke('#fffaf3', 6).setDepth(0.6).setVisible(false);
    this.state = 'scroll'; this.t = 0; this.watching = false;
    this.nextLook = this.gap(); this.laughAt = this.pickLaugh();
  }
  gap() { const Q = DAY_ALERT.prd; return Q.safeMin + Math.random() * (Q.safeMax - Q.safeMin) + 1500; }
  pickLaugh() { return Math.random() < 0.6 ? 600 + Math.random() * 1600 : Infinity; }   // 這段滑手機會不會笑、什麼時候笑
  get laughing() { return this.state === 'laugh'; }
  get masking() { return this.laughing; }            // 這時候搗蛋的聲音聽不到
  get maskText() { return '主人在笑，沒聽到'; }
  show(name) { this.img.setTexture('bath_owner_' + name); }
  lookNow() { if (this.state === 'scroll' || this.state === 'laugh' || this.state === 'pause') { this.state = 'look'; this.t = 0; this.emit('turn'); } }
  notice() { this.state = 'notice'; this.t = 0; this.watching = true; }
  update(dt) {
    this.t += dt;
    const T = this.t;
    this.q.setVisible(this.state === 'pause' || (this.state === 'notice' && !this.s.textures.exists('bath_owner_caught')));   // 嚇一跳那張自己有「!?」
    switch (this.state) {
      case 'scroll':
        this.show('scroll'); this.watching = false;
        if (T > this.laughAt) { this.state = 'laugh'; this.t = 0; this.laughFor = 2200 + Math.random() * 1200; this.emit('laugh'); }
        else if (T > this.nextLook) { this.state = 'pause'; this.t = 0; this.emit('pause'); }
        break;
      case 'laugh':                                   // 笑出來：最安全
        this.show('laugh'); this.watching = false;   // 不再上下抖：整塊主人圖一動，牆上的植物就會錯開
        if (T > this.laughFor) { this.state = 'scroll'; this.t = 0; this.laughAt = Infinity; this.nextLook = this.gap() * 0.5; }
        break;
      case 'pause':                                   // 預告：手指停下來，頭上一個「？」
        this.show('scroll'); this.watching = false;
        if (T > DAY_ALERT.prd.warn) { this.state = 'look'; this.t = 0; this.emit('turn'); }
        break;
      case 'look':                                    // 抬頭看浴室
        this.show('look'); this.watching = T > 150;
        if (T > DAY_ALERT.prd.look) { this.state = 'scroll'; this.t = 0; this.nextLook = this.gap(); this.laughAt = this.pickLaugh(); this.emit('back'); }
        break;
      case 'notice':
        this.show(this.s.textures.exists('bath_owner_caught') ? 'caught' : 'look'); this.q.setText('！').setColor('#d9534f');
        this.img.y = BATH_OWNER.y + (T < 400 ? -Math.sin(T / 400 * Math.PI) * 10 : 0);
        if (T > 1300 && !this.noticed) { this.noticed = true; this.emit('noticeComplete'); }
        break;
    }
  }
}

/* ---------- 白天：站在洗手台前刷牙的主人 ----------
 * 刷牙（背對，鏡子照得到的地方動會慢慢被發現）→ 有時彎腰漱口（頭在洗手盆裡，最安全，聲音也聽不到）
 * → 停下來（預告）→ 抬頭照鏡子（鏡子照得到的地方＝看得到）→ 回去刷牙
 * 被撲腳跟：抬腳、低頭看（不管在哪裡都看得到），然後抬頭照鏡子找阿光 */
class BathDayOwner extends Phaser.Events.EventEmitter {
  constructor(scene) {
    super();
    this.s = scene;
    this.img = scene.add.image(BATH_DAY_OWNER.x, BATH_DAY_OWNER.y, 'bath_owner_day_brush').setOrigin(0).setDepth(0.5);
    this.q = scene.add.text(BATH_DAY_OWNER.x + 240, BATH_DAY_OWNER.y + 150, '？', { fontFamily: UI_FONT, fontSize: '40px', color: '#e8a23a', fontStyle: '700' })
      .setStroke('#fffaf3', 6).setDepth(0.6).setVisible(false);
    this.state = 'brush'; this.t = 0;
    this.nextLook = this.gap(); this.rinseAt = this.pickRinse();
  }
  gap() { const Q = DAY_ALERT.prd; return Q.safeMin + Math.random() * (Q.safeMax - Q.safeMin) + 1500; }
  pickRinse() { return Math.random() < 0.6 ? 600 + Math.random() * 1600 : Infinity; }
  get laughing() { return false; }
  get masking() { return this.state === 'rinse'; }
  get maskText() { return '主人在漱口，沒聽到'; }
  get pose() { return this.img.texture.key.replace('bath_owner_day_', ''); }
  /** 阿光在不在鏡子照得到的地方（地板上的梯形，或洗手台上就在她旁邊） */
  get inMirror() { return !!this.s.inMirror; }
  /** 看得到阿光嗎：照鏡子時只看得到鏡子裡的；被咬時低頭直接看 */
  get watching() {
    if (this.state === 'ouch') return this.t > 150;
    return this.state === 'look' && this.t > 150 && this.inMirror;
  }
  /** 給警戒值（DayAlert）用：safe／warn／look */
  phase() {
    if (this.watching) return 'look';
    if (this.state === 'pause') return 'warn';
    if (this.state === 'brush' && this.inMirror) return 'warn';     // 一邊刷牙一邊瞄鏡子：在鏡子裡動，慢慢會被發現
    return 'safe';
  }
  show(name) { this.img.setTexture('bath_owner_day_' + name); }
  lookNow() { if (this.state === 'brush' || this.state === 'rinse' || this.state === 'pause') { this.state = 'look'; this.t = 0; this.emit('turn'); } }
  ouch() { if (this.state === 'notice') return; this.state = 'ouch'; this.t = 0; this.emit('ouch'); }
  notice() { this.state = 'notice'; this.t = 0; }
  update(dt) {
    this.t += dt;
    const T = this.t;
    this.q.setVisible(this.state === 'pause');
    switch (this.state) {
      case 'brush':
        this.show('brush');
        if (T > this.rinseAt) { this.state = 'rinse'; this.t = 0; this.rinseFor = 2200 + Math.random() * 1200; this.emit('rinse'); }
        else if (T > this.nextLook) { this.state = 'pause'; this.t = 0; this.emit('pause'); }
        break;
      case 'rinse':                                   // 彎腰漱口：最安全
        this.show('rinse');
        if (T > this.rinseFor) { this.state = 'brush'; this.t = 0; this.rinseAt = Infinity; this.nextLook = this.gap() * 0.5; }
        break;
      case 'pause':                                   // 預告：牙刷停下來，頭上一個「？」
        this.show('brush');
        if (T > DAY_ALERT.prd.warn) { this.state = 'look'; this.t = 0; this.emit('turn'); }
        break;
      case 'look':                                    // 抬頭照鏡子
        this.show('mirror');
        if (T > DAY_ALERT.prd.look) { this.state = 'brush'; this.t = 0; this.nextLook = this.gap(); this.rinseAt = this.pickRinse(); this.emit('back'); }
        break;
      case 'ouch':                                    // 被撲腳跟：抬腳低頭看，然後照鏡子找
        this.show('ouch');
        if (T > BATH_HEEL_MS) { this.state = 'look'; this.t = 0; this.emit('turn'); }
        break;
      case 'notice':
        this.show('caught');
        if (T > 1300 && !this.noticed) { this.noticed = true; this.emit('noticeComplete'); }
        break;
    }
  }
}

/* ---------- 浴室的介面：右上角主人的大頭圓（跟夜晚臥室一樣），看得到她在滑、在笑、還是抬頭了 ---------- */
const BATH_LENS_UI = {
  scroll: { color: 0x7fb48a, chip: '📱 滑手機中' },
  laugh:  { color: 0x7fb48a, chip: '😆 在笑！快趁現在' },
  pause:  { color: 0xe0a050, chip: '… 停下來了' },
  look:   { color: 0xe07a50, chip: '👀 在看！先別動' },
  notice: { color: 0xd2694f, chip: '!! 發現了' },
};
const BATH_FACE = { x: 150, y: 168, r: 92 };        // 主人圖（owner_<動作>.png）裡臉和手機的位置
const BATH_DAY_LENS_UI = {
  brush:  { color: 0x7fb48a, chip: '🪥 刷牙中' },
  rinse:  { color: 0x7fb48a, chip: '💦 在漱口！快趁現在' },
  pause:  { color: 0xe0a050, chip: '… 停下來了' },
  look:   { color: 0xe07a50, chip: '🪞 在照鏡子！' },
  ouch:   { color: 0xd2694f, chip: '😣 被咬了！' },
  notice: { color: 0xd2694f, chip: '!! 發現了' },
};
/** 白天的主人圖：大頭圓要放大的地方（房間座標 → 圖裡的座標） */
function bathDayFace(o) {
  const F = BATH_DAY_FACE[o.pose] || BATH_DAY_FACE.brush;
  return { x: F.x - BATH_DAY_OWNER.x, y: F.y - BATH_DAY_OWNER.y, r: F.r };
}
class BathHUD extends DayHUD {
  /** 被發現：主人抬頭的大特寫（跟夜晚臥室一樣），然後出失敗卡 */
  showWakeCloseup(onReady) {
    this.dim();
    this.lensParts.forEach(o => o.setVisible(false));
    const s = this.s, cx = this.W / 2, cy = this.H / 2 - 90, R = Math.min(190, this.W * 0.34);
    const bg = s.add.graphics().setDepth(9610).fillStyle(0xd2694f, 0.35).fillCircle(cx, cy, R + 22).fillStyle(0xf7e4d4, 1).fillCircle(cx, cy, R);
    const day = s.bathDay, F = day ? bathDayFace({ pose: 'caught' }) : BATH_FACE;
    const key = day ? 'bath_owner_day_caught' : s.textures.exists('bath_owner_caught') ? 'bath_owner_caught' : 'bath_owner_look';   // 嚇一跳的那張（GPT）
    const sc = R / (day ? F.r : 78);
    const img = s.add.image(cx - F.x * sc, cy - (F.y - 22) * sc, key).setOrigin(0).setScale(sc).setDepth(9611);
    const mg = s.make.graphics({ add: false }).fillStyle(0xffffff).fillCircle(cx, cy, R);
    img.setMask(mg.createGeometryMask());
    const ring = s.add.graphics().setDepth(9612).lineStyle(10, 0xfffaf3, 1).strokeCircle(cx, cy, R).lineStyle(3, 0xd2694f, 1).strokeCircle(cx, cy, R + 9);
    const tag = this.text(cx + R * 0.62, cy - R * 0.9, '!!', 52, '#d2694f', true, 9613).setStroke('#fffaf3', 9);
    const say = this.text(cx, cy + R + 34, '「咦？！你在做什麼！」', 28, '#fffaf3', true, 9613).setOrigin(0.5).setStroke('#5a3a2e', 6);
    [bg, img, ring, tag, say].forEach(o => { o.setAlpha(0); s.tweens.add({ targets: o, alpha: 1, duration: 260 }); });
    s.tweens.add({ targets: img, scale: sc * 1.06, x: img.x - F.x * sc * 0.06, y: img.y - (F.y - 22) * sc * 0.06, duration: 260, yoyo: true });
    s.tweens.add({ targets: tag, y: tag.y - 14, duration: 180, yoyo: true, repeat: 2 });
    s.time.delayedCall(2400, () => onReady && onReady({ y: cy + R + 60 }));   // 特寫停 2.4 秒再出失敗卡（失敗卡會蓋在上面）
  }

  buildLens() {
    const s = this.s;
    this.lensRim = s.add.graphics().setDepth(8400);
    this.lensImg = s.add.image(0, 0, s.owner ? s.owner.img.texture.key : 'bath_owner_scroll').setOrigin(0).setDepth(8401);
    this.lensMaskG = s.make.graphics({ add: false });
    this.lensImg.setMask(this.lensMaskG.createGeometryMask());
    this.lensRing = s.add.graphics().setDepth(8402);
    this.lensChip = this.text(0, 0, '', 19, '#4a3328', true, 8403).setOrigin(0.5).setPadding(12, 5, 12, 5).setBackgroundColor('#fffaf3ee');
    this.lensParts = [this.lensRim, this.lensImg, this.lensRing, this.lensChip];
  }
  drawLens(dt) {
    const o = this.s.owner; if (!o) return;
    const day = this.s.bathDay;
    const ui = day ? (BATH_DAY_LENS_UI[o.state] || BATH_DAY_LENS_UI.brush) : (BATH_LENS_UI[o.state] || BATH_LENS_UI.scroll);
    const R = 74 + (o.state === 'look' || o.state === 'notice' || o.state === 'ouch' ? 12 : o.state === 'pause' ? 6 : 0);
    this.lensR = Phaser.Math.Linear(this.lensR || R, R, Math.min(1, dt / 140));
    const cx = this.portrait ? this.W - 104 : this.W - 120, cy = this.portrait ? 300 : 168;
    const wob = o.state === 'pause' ? 2 : o.state === 'look' || o.state === 'ouch' ? 3.5 : 0;
    const F = day ? bathDayFace(o) : BATH_FACE, oy = day ? 0 : o.img.y - BATH_OWNER.y;
    const x = cx + Math.sin(this.t / 90) * wob, y = cy, r = this.lensR, sc = r / F.r;
    this.lensImg.setTexture(o.img.texture.key).setScale(sc).setPosition(x - F.x * sc, y - (F.y + oy) * sc);
    this.lensMaskG.clear().fillStyle(0xffffff).fillCircle(x, y, r);
    this.lensRim.clear().fillStyle(ui.color, 0.25).fillCircle(x, y, r + 14).fillStyle(0xf7e4d4, 1).fillCircle(x, y, r);
    this.lensRing.clear().lineStyle(6, 0xfffaf3, 1).strokeCircle(x, y, r).lineStyle(2, ui.color, 0.9).strokeCircle(x, y, r + 6);
    this.lensChip.setText(ui.chip).setPosition(x, y + r + 26);
  }
}

/* ---------- 浴室的任務：只有踏墊上睡得著 ---------- */
class BathMission extends DayMission {
  spotAt(level, x, y) { return level === 'floor' && pointInPoly(BATH_MAT.map(([px, py]) => ({ x: px, y: py })), x, y) ? { id: 'mat' } : null; }
}

/* ---------- 接到 BedroomScene 上 ---------- */
Object.assign(BedroomScene.prototype, {
  preloadBath() {
    const A = 'assets/bathroom/';
    this.bathDay = ssmBathDay();
    // 白天、夜晚的主人、漱口杯、貓砂盆前片不一樣 → 用同一個名字載入（場景重開時，換了關卡就先清掉舊的）
    const sfx = this.bathDay ? '_day' : '';
    if (this.bathLoaded === sfx && this.textures.exists('bath_cup')) return;
    ['bath_cup', 'bath_patch_cup', 'bath_litter_front'].forEach(k => { if (this.textures.exists(k)) this.textures.remove(k); });
    this.bathLoaded = sfx;
    if (this.bathDay) {
      ['brush', 'mirror', 'rinse', 'ouch', 'caught'].forEach(n => this.load.image('bath_owner_day_' + n, A + `owner_day_${n}.png`));
      this.load.image('bath_plant', A + 'sprite_plant_day.png'); this.load.image('bath_patch_plant', A + 'patch_plant_day.png');
      this.load.image('bath_tub_front', A + 'tub_front_day.png');
      // 在空浴缸裡打滾（GPT，每隻貓各一排 6 格；tools/build_roll_sheets.py）
      if (!this.textures.exists('sun_roll')) this.load.spritesheet('sun_roll', 'assets/cats/' + ((window.SSM_CAT && window.SSM_CAT.id) || 'sunlight') + '_roll.webp', { frameWidth: 256, frameHeight: 256 });
    }
    else ['scroll', 'look', 'laugh', 'caught'].forEach(n => this.load.image('bath_owner_' + n, A + `owner_${n}.png`));
    this.load.image('bath_cup', A + `sprite_cup${sfx}.png`); this.load.image('bath_patch_cup', A + `patch_cup${sfx}.png`);
    ['tp', 'duck', 'towel', 'towel_mounts'].forEach(n => this.load.image('bath_' + n, A + `sprite_${n}.png`));
    ['tp', 'duck'].forEach(n => this.load.image('bath_patch_' + n, A + `patch_${n}.png`));
    this.load.image('bath_litter_front', A + `litter_front${sfx}.png`);
  },

  setupBathMission() {
    const P = this.alertParams = JSON.parse(JSON.stringify(DAY_ALERT));
    P.gain.pencup = P.prd.bonus;
    ssmStripMinorLabels(this.cfg, null);
    this.ended = false; this.endReady = false;
    this.owner = this.bathDay ? new BathDayOwner(this) : new BathOwner(this);
    this.waterT = 0; this.inMirror = false;
    if (this.bathDay) {
      this.mirrorG = this.add.graphics().setDepth(0.6);
      this.tubFront = this.add.image(BATH_TUB_FRONT.x, BATH_TUB_FRONT.y, 'bath_tub_front').setOrigin(0).setDepth(0.57).setVisible(false);
      this.plant = this.add.image(BATH_PLANT.sprite[0] + BATH_PLANT.sprite[2] / 2, BATH_PLANT.sprite[1] + BATH_PLANT.sprite[3], 'bath_plant').setOrigin(0.5, 1).setDepth(0.58);
    }   // 鏡子照得到的地板（主人照鏡子時微微亮起來）
    // 會被撥動的道具（還沒撥之前就是背景圖的一部分；撥了才蓋補丁、變成會動的東西）
    const T = BATH_TOWEL;
    this.towelBar = this.add.graphics().setDepth(699);   // 玻璃在浴缸前面：浴巾要蓋在浴缸邊緣上的阿光前面
    // 玻璃上的毛巾掛鉤（貼在淋浴間玻璃外側，浴巾從一個點垂下來）
    // 毛巾桿（玻璃上，跟玻璃一樣斜）＋淡米色浴巾；浴巾扯掉後桿子還在
    const TW = BATH_PROPS.towel, [[bx0, by0], [bx1, by1]] = TW.bar;
    this.towelBar.lineStyle(8, 0xb98f86, 1).lineBetween(bx0, by0, bx1, by1).lineStyle(3, 0xf3dcd6, 1).lineBetween(bx0, by0 - 2, bx1, by1 - 2);   // 玫瑰金桿子
    this.add.image(TW.mounts[0], TW.mounts[1], 'bath_towel_mounts').setOrigin(0).setDepth(699.5);              // 兩端的座子（GPT 圖）
    this.towel = this.add.image(TW.pos[0], TW.pos[1], 'bath_towel').setOrigin(0).setDepth(700);   // 比浴缸邊緣上的阿光前面、比地板上（跳起來）的阿光後面
    // 小鴨子：蓋掉背景裡原本的位置，畫在左邊的水上，輕輕上下漂（白天浴缸沒水、沒有鴨子）
    if (!this.bathDay) {
      this.add.image(BATH_PROPS.duck.patch[0], BATH_PROPS.duck.patch[1], 'bath_patch_duck').setOrigin(0).setDepth(0.55);
      this.duck = this.add.image(BATH_DUCK.x, BATH_DUCK.y, 'bath_duck').setOrigin(0.5, 1).setScale(BATH_DUCK.scale).setDepth(BATH_DUCK.y - 40);
      this.tweens.add({ targets: this.duck, y: BATH_DUCK.y - 3, angle: 3, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    this.litterFront = this.add.image(BATH_PROPS.litterFront[0], BATH_PROPS.litterFront[1], 'bath_litter_front').setOrigin(0).setDepth(5200).setVisible(false);
    this.waterG = this.add.graphics().setDepth(0.7);
    if (!this.bathDay) this.setupSinkTune();           // 白天主人擋著洗手盆，不用調水
    this.setupNap();
    this.alertSys = new DayAlert(P, this.owner);
    this.missionMgr = new BathMission(this.cfg.missions[0]);
    this.missionMgr.on('needTasks', n => this.showToast(`還要再搗蛋 ${n} 件，才能安心睡覺`));
    this.hud = new BathHUD(this, { mission: this.missionMgr, alert: this.alertSys, params: { ...P, lens: { x: 0, y: 0, rCalm: 1, rAlert: 1 } }, W: this.VW, H: this.VH, portrait: this.portrait });
    this.hud.cardTitle.setText(this.cfg.missions[0].cardTitle);

    this.owner.on('pause', () => { if (!this.ended) this.showToast(this.bathDay ? '🪥 主人停下來了……' : '📱 主人停下來了……'); });
    this.owner.on('turn', () => { if (!this.ended) this.showToast('👀 主人抬頭了！別動'); });
    this.owner.on('laugh', () => { if (!this.ended) this.showToast('😆 主人在笑，快趁現在！'); });
    this.owner.on('rinse', () => { if (!this.ended) this.showToast('💦 主人在漱口，快趁現在！'); });
    if (this.bathDay) this.owner.removeAllListeners('turn').on('turn', () => { if (!this.ended) this.showToast(this.inMirror ? '🪞 主人在照鏡子！你在鏡子裡，別動' : '🪞 主人在照鏡子，躲在鏡子照不到的地方'); });
    this.alertSys.on('fail', () => {
      this.missionMgr.fail(this.alertSys);
      this.endMission();
      this.owner.once('noticeComplete', () => {
        if (window.SSMShell) { this.hud.dim(); this.hud.showFail(this.missionMgr.result(this.alertSys), this.VH / 2); this.endReady = true; }   // 統一的失敗卡（卡上有特寫）
        else this.hud.showWakeCloseup(({ y }) => { this.hud.showFail(this.missionMgr.result(this.alertSys), y); this.endReady = true; });
      });
    });
    this.missionMgr.on('napReset', () => this.hud.float(this.cat.sprite.x, this.cat.sprite.y - 110, '動了一下，重來', '#ffd9c2', 22));
    this.missionMgr.on('success', r => {
      this.endMission();
      this.time.delayedCall(500, () => { this.hud.showSuccess(r); this.endReady = true; });
    });
  },

  /** 被拉出來的衛生紙：從紙捲垂到地上，再沿著地板拖到阿光嘴邊（鬆口後整條躺在地上） */
  drawTpStrip() {
    const T = this.tpStrip; if (!T) return;
    const s = this.cat.sprite, A = BATH_TP_END;
    if (T.held || !T.pts) {
      const mx = s.x - s.displayWidth * 0.16, my = s.y - s.displayHeight * 0.3;   // 嘴巴（朝左）
      // 每個點帶寬度 w：剛從紙捲出來是整張紙的寬度，被拉著會扭成窄窄一條，平躺在地上看起來更扁
      const pts = [], curve = (p0, p1, p2, n, w0, w1) => { for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push({ x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y, w: w0 + (w1 - w0) * t }); } };
      const W = BATH_TP_W;
      if (T.onSink) {
        curve(A, { x: (A.x + mx) / 2, y: Math.max(A.y, my) + 40 }, { x: mx, y: my }, 18, W.roll, W.twist);   // 從紙捲彎上來到檯面上的嘴巴
      } else {
        const fy = Math.min(s.y - 2, 760), F = { x: 274, y: fy };                             // 從紙捲往右前方斜斜垂下來，落在櫃子左邊的地上
        curve(A, { x: 268, y: 536 }, { x: 268, y: 622 }, 9, W.roll, W.twist); pts.pop();
        curve({ x: 268, y: 622 }, { x: 268, y: fy - 26 }, F, 6, W.twist, W.floor);
        const G = { x: Math.max(F.x + 10, mx - 30), y: s.y - 3 };                             // 沿著地板
        for (let i = 1; i <= 10; i++) { const t = i / 10; pts.push({ x: F.x + (G.x - F.x) * t, y: F.y + (G.y - F.y) * t + Math.sin(t * Math.PI * 2) * 3, w: W.floor }); }
        if (T.held) curve(G, { x: G.x + 10, y: G.y }, { x: mx, y: my }, 6, W.floor, W.twist);   // 翹上來到嘴巴
      }
      if (!T.held) {                                                                           // 鬆口：尾巴落到地上／檯面上
        const last = pts[pts.length - 1];
        if (T.onSink) pts.push({ x: last.x + 18, y: last.y + 10, w: W.floor }); else pts[pts.length - 1] = { x: last.x, y: s.y - 3, w: W.floor };
        T.pts = pts;
      }
      T.cur = pts;
    }
    const pts = T.cur;
    if (!this.tpG) this.tpG = this.add.graphics();
    const g = this.tpG.clear().setDepth(T.onSink ? 700 : (T.held ? s.y - 1 : 760));
    // 每一點的法線 → 左右兩條邊，填成一條有寬度的紙帶
    const L = [], R = [], N = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / d, ny = (q.x - p.x) / d, h = pts[i].w / 2;
      N.push({ nx, ny }); L.push({ x: pts[i].x + nx * h, y: pts[i].y + ny * h }); R.push({ x: pts[i].x - nx * h, y: pts[i].y - ny * h });
    }
    const C = BATH_TP_COLOR;
    g.fillStyle(C.shade, 1).fillPoints(L.concat(R.slice().reverse()).map(p => ({ x: p.x + 1, y: p.y + 2 })), true);   // 底下的影子／厚度
    g.fillStyle(C.paper, 1).fillPoints(L.concat(R.slice().reverse()), true);
    g.lineStyle(1.5, C.edge, 0.9).strokePoints(R, false);                                         // 背光那一邊
    g.lineStyle(1, C.edge, 0.5).strokePoints(L, false);
    g.lineStyle(1.2, C.perf, 0.9);                                                               // 一格一格的撕線
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      acc += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (acc > 30) { acc = 0; const h = pts[i].w / 2 - 1, n = N[i]; g.lineBetween(pts[i].x + n.nx * h, pts[i].y + n.ny * h, pts[i].x - n.nx * h, pts[i].y - n.ny * h); }
    }
  },

  /* ---------- 開發版：調整水槽的水（V 鍵或左上角按鈕）----------
   * 水會一直是滿的；拖中間的點移動、右邊的點調寬、下面的點調高，面板可以打數字、調圓角
   * 調好按「複製數值」貼給 Claude，寫回 SINK_BASIN（調的結果也會先存在這個瀏覽器的開發版裡） */
  setupSinkTune() {
    if (this.play) return;                                      // 只有開發版（沒有設 SUNLIGHT_MODE = 'play'）
    try { const v = JSON.parse(localStorage.getItem('ssm_sink_tune') || 'null'); if (v && v.pts) Object.assign(SINK_BASIN, v); } catch (e) {}   // 舊格式（橢圓）不套用
    const btn = document.createElement('button');
    btn.textContent = '💧 調整水槽的水（V）';
    btn.style.cssText = 'position:fixed;left:8px;top:8px;z-index:200;font:700 13px system-ui,sans-serif;padding:6px 12px;border-radius:999px;border:1px solid #c9b9a8;background:#fffaf3;color:#4a3328;cursor:pointer';
    btn.onclick = () => this.toggleSinkTune();
    const bar = document.querySelector('.bar');                     // 開發頁上面那排工具按鈕；沒有就浮在左上角
    if (bar) { btn.style.cssText = ''; bar.insertBefore(btn, bar.firstChild); } else document.body.appendChild(btn);
    this.sinkBtn = btn;
    if (this.input.keyboard) this.input.keyboard.on('keydown-V', () => this.toggleSinkTune());
    this.events.once('shutdown', () => { btn.remove(); this.sinkPanel && this.sinkPanel.remove(); });
  },
  toggleSinkTune() {
    if (!this.sinkBtn) return;
    this.sinkTuning = !this.sinkTuning;
    const B = SINK_BASIN, cat = this.cat;
    this.sinkBtn.textContent = this.sinkTuning ? '✓ 調好了，回到遊戲（V）' : '💧 調整水槽的水（V）';
    if (!this.sinkTuning) {
      (this.sinkHandles || []).forEach(h => h.destroy()); this.sinkHandles = null;
      this.sinkPanel && this.sinkPanel.remove(); this.sinkPanel = null;
      this.sinkLine && this.sinkLine.clear(); cat.frozen = false; this.sinkLevel = 0;
      return;
    }
    cat.frozen = true;
    this.sinkLine = this.sinkLine || this.add.graphics().setDepth(9000);
    const mk = (color, onDrag) => {
      const h = this.add.circle(0, 0, 10, color, 1).setStrokeStyle(3, 0xffffff).setDepth(9001).setInteractive({ draggable: true, useHandCursor: true });
      h.on('drag', (p, x, y) => { onDrag(x, y); this.syncSinkPanel(); });
      return h;
    };
    const corner = i => (x, y) => { B.pts[i] = [Math.round(x), Math.round(y)]; };
    this.sinkHandles = [
      mk(0xd2694f, (x, y) => {                                                                          // 中心：整塊移動
        const cx = B.pts.reduce((a, p) => a + p[0], 0) / 4, cy = B.pts.reduce((a, p) => a + p[1], 0) / 4;
        B.pts = B.pts.map(([px, py]) => [Math.round(px + x - cx), Math.round(py + y - cy)]);
      }),
      mk(0x3d7fb3, corner(0)), mk(0x3d7fb3, corner(1)), mk(0x3d7fb3, corner(2)), mk(0x3d7fb3, corner(3)),   // 四個角
    ];
    const P = document.createElement('div');
    P.style.cssText = 'position:fixed;left:8px;top:48px;z-index:200;padding:10px 12px;border-radius:12px;background:#fffaf3;border:1px solid #c9b9a8;font:13px system-ui,sans-serif;color:#4a3328;display:grid;grid-template-columns:auto 70px;gap:4px 8px;align-items:center;box-shadow:0 6px 18px rgba(0,0,0,.15)';
    P.style.gridTemplateColumns = 'auto 58px 58px';
    const NAMES = ['左上角', '右上角', '右下角', '左下角'], inp = (k, st) => `<input data-k="${k}" type="number" step="${st}" style="width:58px;font:inherit;padding:2px 4px">`;
    P.innerHTML = '<span></span><b style="font-size:11px">左右 x</b><b style="font-size:11px">上下 y</b>' +
      NAMES.map((t, i) => `<label>${t}</label>${inp(i + 'x', 1)}${inp(i + 'y', 1)}`).join('') +
      `<label>圓角</label>${inp('r', 1)}<span></span>` +
      '<button id="sk-copy" style="grid-column:1/-1;margin-top:4px;font:inherit;font-weight:700;padding:5px;border-radius:8px;border:0;background:#6B4430;color:#fff;cursor:pointer">複製數值</button>' +
      '<button id="sk-reset" style="grid-column:1/-1;font:inherit;padding:4px;border-radius:8px;border:1px solid #c9b9a8;background:#fff;cursor:pointer">重設</button>' +
      '<span style="grid-column:1/-1;font-size:11px;color:#8a7a6e">紅點：整塊移動　藍點：四個角</span>';
    document.body.appendChild(P); this.sinkPanel = P;
    P.addEventListener('input', e => {
      const k = e.target.dataset.k, v = +e.target.value; if (!k || e.target.value === '') return;
      if (k === 'r') B.r = v; else B.pts[+k[0]][k[1] === 'x' ? 0 : 1] = v;
      this.syncSinkPanel(true);
    });
    P.querySelector('#sk-copy').onclick = () => {
      const t = 'SINK_BASIN = ' + JSON.stringify(B);
      (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => this.showToast('已複製：' + t), () => prompt('複製這行：', t));
    };
    P.querySelector('#sk-reset').onclick = () => { try { localStorage.removeItem('ssm_sink_tune'); } catch (e) {} Object.assign(B, JSON.parse(JSON.stringify(SINK_DEFAULT))); this.syncSinkPanel(); };
    this.syncSinkPanel();
  },
  syncSinkPanel(fromInput) {
    const B = SINK_BASIN;
    try { localStorage.setItem('ssm_sink_tune', JSON.stringify(B)); } catch (e) {}
    if (this.sinkPanel && !fromInput) this.sinkPanel.querySelectorAll('input').forEach(i => { const k = i.dataset.k; i.value = k === 'r' ? B.r : B.pts[+k[0]][k[1] === 'x' ? 0 : 1]; });
  },
  drawSinkTune() {
    const B = SINK_BASIN, H = this.sinkHandles;
    if (!H) return;
    const cx = B.pts.reduce((a, p) => a + p[0], 0) / 4, cy = B.pts.reduce((a, p) => a + p[1], 0) / 4;
    H[0].setPosition(cx, cy); B.pts.forEach(([x, y], i) => H[i + 1].setPosition(x, y));
    this.sinkLine.clear().lineStyle(1.5, 0xd2694f, 0.9).strokePoints(B.pts.map(([x, y]) => ({ x, y })), true);
  },

  /** 主人在笑、或水龍頭開著：聲音被蓋過去 */
  bathMasked() { return this.owner.masking || this.waterT > 0; },
  bathMaskText() { return this.owner.masking ? this.owner.maskText : '水聲蓋過去了'; },

  /** 搗蛋發出聲音：被蓋過去就沒事；不然警戒值上升、主人抬頭 */
  bathNoise(amount, x, y, word) {
    if (word) this.hud.float(x, y, word, '#fffaf3', 32);
    if (this.bathMasked()) { this.hud.float(x, y + 40, this.bathMaskText(), '#ffe6a8', 20); return; }
    this.alertSys.bump(amount, 'bath');
    this.owner.lookNow();
  },

  /** 浴室的互動；有處理就回傳 true */
  bathAct(act) {
    const id = act.zone && act.zone.id, m = this.missionMgr;
    if (!id || !id.startsWith('bath_')) return false;
    const bonus = act.zone.bonus;
    if (m.isDone(bonus) && id !== 'bath_faucet' && id !== 'bath_litter') { this.showToast('這個已經做過了'); return true; }
    const s = this.cat.sprite, P = this.alertParams.prd.bonus;
    const fly = (key, patch, box, to, spin, dur, after) => {
      if (patch) this.add.image(patch[0], patch[1], 'bath_patch_' + key).setOrigin(0).setDepth(0.55);
      const spr = this.add.image(box[0] + box[2] / 2, box[1] + box[3], 'bath_' + key).setOrigin(0.5, 1).setDepth(box[1] + box[3]);
      const x0 = spr.x, y0 = spr.y;
      this.tweens.addCounter({ from: 0, to: 1, duration: dur, ease: 'Linear',
        onUpdate: tw => { const t = tw.getValue(); spr.setPosition(x0 + (to.x - x0) * t, y0 + (to.y - y0) * t * t - (to.arc || 30) * Math.sin(Math.PI * t)).setAngle(spin * t).setDepth(spr.y + (to.depthBias || 0)); },
        onComplete: () => after && after(spr) });
      return spr;
    };
    this.cat.facingLeft = act.zone.point.x < s.x;
    switch (id) {
      case 'bath_tp': {
        // 阿光咬住衛生紙的尾巴，往後退，把衛生紙拉成一長條拖到地上（紙捲留在架子上）
        m.completeBonus('tp');
        const c = this.cat, onSink = this.level === 'sink';
        this.busy = true; c.frozen = true; c.facingLeft = true;
        const x0 = s.x, y0 = s.y;
        const x1 = onSink ? Math.min(x0 + 150, 560) : Math.min(x0 + 210, 560);
        const y1 = onSink ? y0 - (x1 - x0) * 0.125 : Math.min(y0 + 26, 900);
        this.tpStrip = { onSink, held: true };
        this.hud.float(BATH_TP_END.x, BATH_TP_END.y - 40, '咬～', '#fffaf3', 26);
        this.tweens.chain({ targets: s, tweens: [
          { angle: -8, duration: 120, yoyo: true },                                                   // 低頭咬住
          { x: x1, y: y1, duration: 1500, ease: 'Sine.InOut', onStart: () => {                       // 往後退，一邊拖
              window.SSMAudio && SSMAudio.sfx('tissue');
              this.tpShuffle = this.tweens.add({ targets: s, angle: { from: -3, to: 3 }, duration: 130, yoyo: true, repeat: -1 }); } },
          { duration: 120, onComplete: () => {
              if (this.tpShuffle) this.tpShuffle.stop(); s.setAngle(0);
              this.tpStrip.held = false;                                                             // 鬆口：紙掉在地上
              this.busy = false; c.frozen = false;
              this.bathNoise(P, (BATH_TP_END.x + s.x) / 2, s.y - 90, '唰啦啦～'); } },
        ] });
        return true;
      }
      case 'bath_faucet': {
        const first = m.completeBonus('faucet');
        this.waterT = BATH_WATER_MS;
        this.hud.float(334, 300, '嘩啦啦～', '#cfeaff', 30);
        if (typeof SSMSynth !== 'undefined') SSMSynth.water(BATH_WATER_MS / 1000);
        this.showToast('💧 水聲蓋住腳步聲，趁現在！');
        if (!first) return true;
        return true;
      }
      case 'bath_cup': {
        m.completeBonus('brush');
        const B = BATH_PROPS.cup.sprite;
        if (this.bathDay) {                            // 白天：洗手盆被主人擋著 → 杯子往右撥，掉到櫃子旁邊的地上
          fly('cup', BATH_DAY_CUP.patch, BATH_DAY_CUP.sprite, { x: 664, y: 702, arc: 70 }, 200, 620, spr => {
            this.tweens.add({ targets: spr, angle: 270, x: spr.x + 14, duration: 260, ease: 'Quad.Out' });
            this.bathNoise(P, 664, 640, '喀啦啦！'); window.SSMAudio && SSMAudio.sfx('cup');
          });
          return true;
        }
        fly('cup', BATH_PROPS.cup.patch, B, { x: 372, y: 412, arc: 26 }, -95, 480, () => {
          this.bathNoise(P, 380, 360, '喀啦！'); window.SSMAudio && SSMAudio.sfx('cup');
        });
        return true;
      }
      case 'bath_heel': {
        // 蹲低、屁股扭一扭，往主人的腳跟撲過去咬一口，再跳開
        m.completeBonus('heel');
        if (typeof SSMSynth !== 'undefined') this.time.delayedCall(560, () => SSMSynth.pounce());
        const c = this.cat, x0 = s.x, y0 = s.y, sx = s.scaleX, sy = s.scaleY;
        const hx = BATH_HEEL.x + (x0 < BATH_HEEL.x ? -18 : 18), hy = BATH_HEEL.y + 26;
        this.busy = true; c.frozen = true; c.facingLeft = BATH_HEEL.x < x0;
        this.tweens.chain({ targets: s, tweens: [
          { scaleY: sy * 0.82, duration: 160, ease: 'Quad.Out' },                                    // 蹲低
          { angle: 4, duration: 70, yoyo: true, repeat: 2 },                                         // 屁股扭一扭
          { x: hx, y: hy, scaleY: sy * 1.05, duration: 170, ease: 'Quad.In', onComplete: () => {     // 撲！
              this.hud.float(BATH_HEEL.x, BATH_HEEL.y - 120, '咬！', '#fffaf3', 32);
              this.owner.ouch();
              this.showToast('主人：「嗚哇！好痛！」');
              this.alertSys.bump(BATH_HEEL_BUMP, 'heel');
              window.SSMAudio && SSMAudio.sfx('land'); } },
          { scaleY: sy, duration: 90 },
          { x: x0, y: y0, duration: 260, ease: 'Quad.Out', onComplete: () => { s.setAngle(0).setScale(sx, sy); this.busy = false; c.frozen = false; } },   // 跳開
        ] });
        return true;
      }
      case 'bath_tub': {
        // 在空浴缸裡翻肚子打滾：換成打滾的圖（GPT 6 格：左歪、左歪閉眼、肚子朝上、右歪、右歪閉眼、開心），下半身一樣被浴缸擋住
        m.completeBonus('tub');
        const c = this.cat;
        this.busy = true; c.frozen = true;
        this.hud.float(s.x, s.y - 130, '咕嚕咕嚕～', '#fffaf3', 28);
        const done = () => { s.setVisible(true); this.busy = false; c.frozen = false; };
        if (!this.textures.exists('sun_roll')) { this.time.delayedCall(1200, done); return true; }
        if (!this.anims.exists('sun_roll'))
          this.anims.create({ key: 'sun_roll', frames: this.anims.generateFrameNumbers('sun_roll', { frames: [2, 0, 1, 0, 2, 3, 4, 3, 2, 0, 1, 0, 2, 3, 4, 3, 2, 5] }), frameRate: 7, repeat: 0 });
        const r = this.add.sprite(s.x, s.y + (this.tubSink || 0) + 4, 'sun_roll', 2).setOrigin(0.5, 241 / 256).setScale(s.scaleY * 0.79).setDepth(s.y);   // 照位置排：在浴巾後面
        s.setVisible(false);
        r.play('sun_roll');
        this.time.delayedCall(1300, () => { this.bathNoise(P, s.x, s.y - 90, '咚咚！'); window.SSMAudio && SSMAudio.sfx('land'); });
        r.on('animationcomplete', () => { this.time.delayedCall(500, () => { r.destroy(); done(); }); });
        return true;
      }
      case 'bath_plant': {
        // 站在植物架上，往左邊的盆栽伸手一撥：盆栽從架子上掉到地上
        m.completeBonus('plant');
        const c = this.cat, sy = s.scaleY, y0 = s.y;
        this.busy = true; c.frozen = true; c.facingLeft = true;
        this.tweens.chain({ targets: s, tweens: [
          { scaleY: sy * 1.18, y: y0 - 6, duration: 200, ease: 'Quad.Out' },                         // 站起來
          { angle: -10, duration: 90, yoyo: true, repeat: 1, onStart: () => this.hud.float(130, 150, '啪！', '#fffaf3', 30) },   // 撥
          { scaleY: sy, y: y0, angle: 0, duration: 180, onComplete: () => { this.busy = false; c.frozen = false; } },
        ] });
        this.time.delayedCall(330, () => {
          this.add.image(BATH_PLANT.patch[0], BATH_PLANT.patch[1], 'bath_patch_plant').setOrigin(0).setDepth(0.56);
          const pl = this.plant, x0 = pl.x, y1 = pl.y, to = { x: 96, y: 812 };
          this.tweens.addCounter({ from: 0, to: 1, duration: 620, ease: 'Linear',
            onUpdate: tw => { const t = tw.getValue(); pl.setPosition(x0 + (to.x - x0) * t, y1 + (to.y - y1) * t * t - 40 * Math.sin(Math.PI * t)).setAngle(70 * t).setDepth(pl.y); },
            onComplete: () => {
              pl.setAngle(78);
              for (let i = 0; i < 7; i++) {                                                        // 土撒出來
                const g = this.add.circle(to.x + Phaser.Math.Between(150, 230), to.y + Phaser.Math.Between(-30, -10), Phaser.Math.Between(3, 6), 0x7a5232).setDepth(to.y + 1);
                this.tweens.add({ targets: g, x: g.x + Phaser.Math.Between(-30, 50), y: g.y + Phaser.Math.Between(-4, 14), duration: 300 });
              }
              this.bathNoise(P, 120, 700, '哐啷！'); window.SSMAudio && SSMAudio.sfx('cup');
            } });
        });
        return true;
      }
      case 'bath_duck': {
        m.completeBonus('duck');
        const d = this.duck; this.tweens.killTweensOf(d); d.destroy();
        if (typeof SSMSynth !== 'undefined') SSMSynth.squeak();
        const sp = this.add.circle(BATH_DUCK.x, BATH_DUCK.y - 4, 10, 0xffffff, 0.85).setDepth(BATH_DUCK.y);   // 水花
        this.tweens.add({ targets: sp, scale: 2.6, alpha: 0, duration: 500, onComplete: () => sp.destroy() });
        fly('duck', null, [BATH_DUCK.x - 34, BATH_DUCK.y - 79, 68, 79], { x: 1090, y: 815, arc: 260, depthBias: 0 }, -380, 900, spr => {
          this.tweens.add({ targets: spr, y: spr.y - 18, duration: 140, yoyo: true, repeat: 1 });
          this.bathNoise(P, 1090, 730, '啾！'); window.SSMAudio && SSMAudio.sfx('fall');
        });
        return true;
      }
      case 'bath_towel': {
        // 阿光往上跳、前爪勾住浴巾下緣，掛著晃一下，跟浴巾一起掉下來
        m.completeBonus('towel');
        const t = this.towel, c = this.cat, y0 = s.y, x0 = s.x;
        this.busy = true; c.frozen = true; c.facingLeft = BATH_TOWEL.x < s.x;
        const sy = s.scaleY, up = 95, tx = Phaser.Math.Clamp(x0, BATH_TOWEL.x - 50, BATH_TOWEL.x + 50);
        this.tweens.chain({ targets: s, tweens: [
          { scaleY: sy * 0.86, duration: 110, ease: 'Quad.Out' },                                    // 蹲一下
          { scaleY: sy * 1.06, y: y0 - up, x: tx, duration: 230, ease: 'Quad.Out' },                 // 往上跳
          { scaleY: sy, duration: 60 },
          { angle: 6, duration: 90, yoyo: true, repeat: 1, onStart: () => {                         // 掛在浴巾上晃
            this.tweens.add({ targets: t, angle: 3, duration: 90, yoyo: true, repeat: 1 });
            this.hud.float(BATH_TOWEL.x, BATH_TOWEL.y - 60, '嘿咻！', '#fffaf3', 26); } },
          { y: y0, x: x0, duration: 300, ease: 'Quad.In', onStart: () => {                          // 一起掉下來
            this.tweens.add({ targets: t, y: 800, x: t.x - 30, scaleY: 0.3, angle: -6, duration: 320, ease: 'Quad.In',
              onComplete: () => { t.setDepth(880); } }); } },
          { scaleY: sy * 0.9, duration: 80, yoyo: true, onComplete: () => {
            s.setAngle(0); this.busy = false; c.frozen = false;
            this.bathNoise(Math.round(P * 0.6), 1480, 830, '唰！'); window.SSMAudio && SSMAudio.sfx('land'); } },
        ] });
        return true;
      }
      case 'bath_litter': {
        if (this.level !== 'litter') return true;
        this.busy = true; this.cat.frozen = true;
        this.hud.float(s.x, s.y - 120, '沙沙沙……', '#fffaf3', 28);
        window.SSMAudio && SSMAudio.sfx('litter');
        let n = 0;
        const ev = this.time.addEvent({ delay: 120, repeat: 18, callback: () => {
          n++; s.x += n % 2 ? 3 : -3;
          const g = this.add.circle(s.x + Phaser.Math.Between(-30, 30), s.y - 10, Phaser.Math.Between(3, 5), 0xd9a45c).setDepth(5300);
          this.tweens.add({ targets: g, y: g.y - Phaser.Math.Between(20, 50), x: g.x + Phaser.Math.Between(-30, 30), alpha: 0, duration: 520, onComplete: () => g.destroy() });
        } });
        // 挖沙聲很大：沒被蓋過去就加很多
        if (!this.bathMasked()) { this.alertSys.bump(Math.round(P * 2.5), 'litter'); this.owner.lookNow(); }
        else this.hud.float(s.x, s.y - 80, this.bathMaskText(), '#ffe6a8', 20);
        this.time.delayedCall(2400, () => { this.busy = false; this.cat.frozen = false; if (!this.ended) { m.completeBonus('litter'); this.hud.float(s.x, s.y - 120, '舒服～', '#ffe6a8', 24); } });
        return true;
      }
    }
    return false;
  },

  /** 阿光在不在這個容器（貓砂盆、浴缸裡）裡：跳出去的前半段、跳進來的後半段也算（前面的盆子要蓋在他前面） */
  bathInside(lv) {
    const J = this.jumpInfo;
    if (!J) return this.level === lv;
    return (J.from === lv && J.t < 0.45) || (J.to === lv && J.t > 0.55);
  },
  /** 跳出／跳進貓砂盆、浴缸：弧度要高到腳越過盆子邊緣 */
  jumpArcMin(fromLv, toLv, from, to) {
    const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
    let rim = null;
    if (fromLv === 'litter' || toLv === 'litter') rim = 470;
    if (fromLv === 'tub_in' || toLv === 'tub_in') rim = bathTubLip(mx) - 14;
    return rim == null ? 0 : my - rim + 30;
  },

  /** 白天：阿光在不在鏡子照得到的地方；主人照鏡子（或預告）時，那塊地板微微亮起來 */
  updateMirror() {
    const s = this.cat.sprite, o = this.owner;
    this.inMirror = this.level === 'sink' || (this.level === 'floor' && pointInPoly(BATH_MIRROR_ZONE.map(([x, y]) => ({ x, y })), s.x, s.y));
    const on = o.state === 'look' ? 1 : o.state === 'pause' ? 0.45 : this.registry.get('debug') ? 0.3 : 0;
    this.mirrorA = Phaser.Math.Linear(this.mirrorA || 0, on, 0.12);
    const g = this.mirrorG.clear();
    if (this.mirrorA < 0.02) return;
    const pts = BATH_MIRROR_ZONE.map(([x, y]) => ({ x, y })), hit = this.inMirror && o.state === 'look';
    g.fillStyle(hit ? 0xff8a66 : 0xfff0b8, (hit ? 0.42 : 0.32) * this.mirrorA).fillPoints(pts, true);
    g.lineStyle(4, hit ? 0xe0694f : 0xf2c75c, 0.85 * this.mirrorA).strokePoints(pts, true);
  },

  updateBathMission(dt) {
    const cat = this.cat, s = cat.sprite;
    this.waterT = Math.max(0, this.waterT - dt);
    // 水龍頭的水流＋洗手盆裡的積水（有深度：後面深、前面淺，水面有亮邊和漣漪；關水後慢慢退掉）
    const wg = this.waterG.clear(), on = this.waterT > 0, tt = this.time.now;
    this.sinkLevel = this.sinkTuning ? 1 : Phaser.Math.Clamp((this.sinkLevel || 0) + (on ? dt / 2600 : -dt / 7000), 0, 1);
    const L = this.sinkLevel;
    if (L > 0.01) {
      const lv = Phaser.Math.Easing.Sine.Out(L), up = 3 * lv;
      const B = SINK_BASIN, k0 = 0.35 + 0.65 * lv;
      const cx = B.pts.reduce((a, p) => a + p[0], 0) / 4, cy = B.pts.reduce((a, p) => a + p[1], 0) / 4 - up;
      // 由外往內一層一層畫：外圈（靠盆壁）比較深、中間淺一點，看起來有深度
      [[1, 0x3d7fb3, 0.24], [0.86, 0x5a9bcc, 0.2], [0.68, 0x7db6e0, 0.2], [0.48, 0xa9d5f2, 0.2], [0.28, 0xd2ecfb, 0.22]]
        .forEach(([k, col, al], i) => wg.fillStyle(col, al * Math.min(1, lv * 1.6)).fillPoints(sinkShape(k0 * k, 0, i * 1.2 * lv - up), true));
      const rim = sinkShape(k0, 0, -up);
      const back = rim.filter(p => p.corner === 0 || p.corner === 1);                               // 左上→右上：後壁映在水裡的影子
      wg.lineStyle(3, 0x2c5f8c, 0.28 * lv).strokePoints(back, false);
      const front = rim.filter(p => p.corner === 2 || p.corner === 3);                              // 右下→左下：水面前緣的反光
      wg.lineStyle(1.8, 0xffffff, 0.7 * lv).strokePoints(front, false);
      wg.fillStyle(0xffffff, 0.45 * lv).fillEllipse(cx + 30 * k0 + Math.sin(tt / 600) * 2, cy - 3 * k0, 26 * k0, 2.5);   // 水面的光
      if (on) for (let i = 0; i < 3; i++) {                                                        // 水柱打下來的漣漪（不超出水面）
        const k = ((tt / 900) + i / 3) % 1;
        wg.lineStyle(1.2, 0xffffff, 0.55 * (1 - k)).strokeEllipse(342, cy, (8 + 70 * k) * k0, (2.5 + 11 * k) * k0);
      }
    }
    if (on) {
      const a = Math.min(1, this.waterT / 600);
      const x0 = 347, y0 = 368, x1 = 342, y1 = 408 - 3 * Phaser.Math.Easing.Sine.Out(L), wob = Math.sin(tt / 70) * 0.8;
      wg.fillStyle(0xbfe3ff, 0.7 * a).fillPoints([{ x: x0 - 6 + wob, y: y0 }, { x: x0 + 6 + wob, y: y0 }, { x: x1 + 8, y: y1 }, { x: x1 - 8, y: y1 }], true);   // 水柱
      wg.fillStyle(0xf0f9ff, 0.95 * a).fillPoints([{ x: x0 - 2 + wob, y: y0 }, { x: x0 + 3 + wob, y: y0 }, { x: x1 + 3, y: y1 }, { x: x1 - 3, y: y1 }], true);
      for (let i = 0; i < 3; i++) { const k = ((tt / 300) + i / 3) % 1; wg.fillStyle(0xffffff, 0.9 * a).fillRect(x0 + (x1 - x0) * k - 1, y0 + (y1 - y0) * k, 3, 6); }
      wg.fillStyle(0xe2f3ff, 0.8 * a).fillEllipse(x1, y1, 26, 7).fillStyle(0xffffff, 0.85 * a).fillEllipse(x1, y1 - 1, 12, 3);   // 打在水面的水花
      for (let i = 0; i < 6; i++) { const ph = (tt / 240 + i / 6) % 1, ang = i * 1.05; wg.fillStyle(0xe8f6ff, 0.9 * a * (1 - ph)).fillCircle(x1 + Math.cos(ang) * 16 * ph, y1 - 2 - Math.sin(Math.PI * ph) * 9, 1.8); }
    }
    if (this.sinkTuning) { this.drawSinkTune(); return; }   // 調水槽的時候遊戲先停著
    this.drawTpStrip();
    if (this.bathDay) {
      this.updateMirror();
      // 在浴缸裡：浴缸前面那片蓋在阿光前面（下半身被擋住）；不在浴缸裡就不用
      const inTub = this.bathInside('tub_in'), cs = this.cat.sprite;
      if (inTub && !this.tubHinted && !this.missionMgr.isDone('tub')) { this.tubHinted = true; this.showToast('🛁 點兩下浴缸裡面：打滾'); }
      const J = this.jumpInfo;
      if (J) {                                         // 跳的時候：跳出浴缸時往上浮出來（前半段沉的量變 0）；跳進去的時候先不沉，落地後再慢慢沉下去
        if (this.tubSink0 == null) this.tubSink0 = J.from === 'tub_in' ? (this.tubSink || 0) : 0;
        this.tubSink = this.tubSink0 * Math.max(0, 1 - J.t / 0.45);
      } else {
        this.tubSink0 = null;
        const want = this.level === 'tub_in' && !this.busy ? Math.max(0, bathTubLip(cs.x) + 34 - cs.y) : 0;
        this.tubSink = Phaser.Math.Linear(this.tubSink || 0, want, 0.25);
        if (this.tubSink < 0.5 && !inTub) this.tubSink = 0;
      }
      cs.setOrigin(0.5, 1 - this.tubSink / Math.max(1, cs.displayHeight));
      if (inTub) { this.cat.shadow.setVisible(false); this.tubShadowOff = true; } else if (this.tubShadowOff) { this.cat.shadow.setVisible(true); this.tubShadowOff = false; }
      this.tubFront.setVisible(inTub);
      if (inTub) this.tubFront.setDepth(cs.depth + 0.5);
    }
    if (this.level === 'lap' && !this.ended && !this.busy) {     // 坐在主人腿上：警戒值一直快速往上漲，主人也一直看著
      if (!this.onLap) { this.onLap = true; this.alertSys.bump(10, 'lap'); this.owner.lookNow(); this.showToast('主人：「欸？！你怎麼跑上來了？」'); this.hud.float(s.x, s.y - 140, '咚！', '#fffaf3', 30); }
      this.alertSys.bump(BATH_LAP_PER_SEC * dt / 1000, 'lap');
      if (this.owner.state === 'scroll' || this.owner.state === 'laugh' || this.owner.state === 'pause') this.owner.lookNow();
    } else if (this.level !== 'lap') this.onLap = false;
    this.litterFront.setVisible(this.bathInside('litter'));
    this.missionMgr.update(dt, { level: this.level, x: s.x, y: s.y, moving: cat.moving, busy: this.busy, alert: this.alertSys });
    if (this.alertSys.failed) this.owner.update(dt);   // 被發現之後警戒值不再更新，主人的「嚇一跳」要自己跑完
    this.alertSys.update(dt, { moving: cat.moving, sneak: this.isSneaking(), onDesk: false, hidden: false, busy: this.busy, masked: this.bathMasked() });
    this.updateNap();
    this.hud.update(dt, cat, false, this.levelLabel(this.level));
  },
});

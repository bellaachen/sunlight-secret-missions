/* =========================================================
 * DayMode — 臥室・白天：主人坐在書桌前打字，偶爾回頭看房間（一二三木頭人）
 *
 *   主任務：找到一塊陽光 → 在陽光裡睡午覺 N 秒（地板窗前那塊、床上那塊）
 *   ★ 把主人的筆筒撥下去（只能從床跳上書桌右邊，就在主人旁邊）
 *   ★ 把玩具叼到床上玩（地毯上的魚、毛線球、逗貓棒，E 叼起來，跳上床就會放下來玩）
 *   ★ 踩主人的鍵盤 · ★ 躺在主人的鍵盤上 · ★ 把主人的電腦闔起來（書桌左半邊，從書櫃頂端下來）
 *   ★ 抽衛生紙（右邊床頭櫃，從床上伸手；點紙盒一下抽一張，抽 3 張抽光；連點太快主人會回頭）
 *
 *   警覺值：主人回頭時還在動 → 大漲；在書桌上被看到 → 一直漲；撥倒筆筒 → 一口氣漲＋主人馬上回頭
 *           主人打字時不會注意到你；警覺值越高，回頭越頻繁
 *   椅子被主人坐著：上書桌要從書櫃頂端（貓爬架三樓 → 書櫃頂端 → 書桌），或從床跳到書桌右邊
 *
 * 需要：assets/bedroom_day/day_inline.js（tools/build_day_inline.py）
 * 使用：選關卡選「臥室・白天」後呼叫 ssmApplyDay()（在 Phaser 開始之前），BedroomScene 看到 this.day 就走這裡
 * ========================================================= */

/** 白天的小貓檯燈（tools/build_day_lamp.py）：patch 蓋住原本的檯燈；檯燈底部中心在 (x, y) */
const DAY_LAMP = { patch: { x: 530, y: 266 }, x: 592.5, y: 380, land: { x: 560, y: 600 } };

const DAY_MISSION = {
  id: 'sun_nap', title: '偷偷曬太陽睡午覺', cardTitle: '🐾 午後的秘密任務', finalText: '找個舒服的地方睡午覺',
  successText: '舒服地睡著了 💤', failText: '被主人發現了！任務失敗', failBar: '被主人發現了…',
  steps: [{ id: 'findSun', text: '找到一塊陽光' }, { id: 'nap', text: '在陽光裡安靜睡午覺' }],
  napSeconds: 8,
  taskGoal: 5,           // dev 版：6 件搗蛋做滿 5 件，才能曬太陽睡午覺通關
  // 可以睡午覺的地方：地板上有陽光的地方（assets/bedroom_day/sun_mask.png）、床上的陽光、貓窩、貓跳台底下的洞
  // 不畫框、不寫字，讓玩家自己找；在那裡點兩下阿光（或點兩下貓窩、洞口）就會睡
  sunZones: [
    { id: 'bed', level: 'bed', x: 1215, y: 492, rx: 74, ry: 28, draw: true },
  ],
  cozyLevels: ['pet_bed', 'tower_1'],
  rewards: { base: 100, quiet: 50, calm: 20 },
  titles: { base: '午後曬太陽專家', quiet: '木頭人大師', pencup: '書桌搗蛋王', all: '白天破壞王' },
  bonus: [
    { id: 'pencup', text: '把主人的筆筒撥下去', points: 60 },
    { id: 'lamp', text: '把小貓檯燈撥下去', points: 40 },
    { id: 'wand', text: '把玩具叼到床上玩', points: 40 },
    { id: 'keyboard', text: '踩主人的鍵盤', points: 30 },
    { id: 'kbnap', text: '躺在主人的鍵盤上', points: 50 },
    { id: 'laptop', text: '把主人的電腦闔起來', points: 40 },
    { id: 'tissue', text: '把衛生紙全部抽出來', points: 40 },
  ],
  feetZone: { x: -999, y: -999, rx: 1, ry: 1 },
};

/** 衛生紙：盒子底部中心在床頭櫃桌面上；紙屑堆在床頭櫃前面的地板 */
const DAY_TISSUE = {
  frames: ['tissue_box_00', 'tissue_box_01', 'tissue_box_02', 'tissue_box_empty', 'tissue_sheet_00', 'tissue_sheet_01',
    'tissue_shreds_00', 'tissue_shreds_01', 'tissue_shreds_02'],
  box: { x: 1500, y: 526, scale: 0.8 },
  pile: { x: 1440, y: 760, scale: 0.5 },
  shreds: ['tissue_shreds_00', 'tissue_shreds_01', 'tissue_shreds_02'],
  pulls: 3,                // 抽 3 張就空了
  alertPerPull: 10 / 3,    // 加分任務總共 +10 警覺值
  fastMs: 1500,            // 上一張抽完不到 1.5 秒又抽 → 主人回頭
  busyMs: 650,
};

const DAY_ALERT = {
  warnAt: 25, restlessAt: 45, peekAt: 70, failAt: 100,
  gain: { seenMove: 70, onDeskSeen: 32, onDeskMove: 5, pencup: 38, land: 0, leave: 0, cup: 0 },
  sneakFactor: 0.55, decay: 6,
  // dev 版照 PRD v1.0：主人「安全 3–5 秒 → 預告 1.5 秒 → 看過來 2 秒」；每秒增減如下（毫秒的是時間）
  prd: { safeMin: 3000, safeMax: 5000, warn: 1500, look: 2000, moveSafe: 3, moveWarn: 10, moveLook: 35, still: 8, stillDelay: 1000, grace: 300, bonus: 10 },
  face: { x: -999, y: -999, radius: 1 }, nearOwnerRadius: 1, lens: { x: 0, y: 0, rCalm: 1, rAlert: 1 },
};

/** 選了白天：把 inline 素材、場景設定換成白天版（Phaser 建立之前呼叫） */
function ssmApplyDay() {
  const B = window.SUNLIGHT_BEDROOM_INLINE, D = window.SUNLIGHT_DAY_INLINE;
  if (!B || !D) return false;
  B.images.bedroom_full = D.images.bedroom_full;
  for (const k of Object.keys(B.images)) if (k.startsWith('overlay_') && D.images[k]) B.images[k] = D.images[k];
  const cfg = B.config;
  // 椅子被主人坐著：不能跳椅子、也不能從椅子上書桌；床頭櫃沒有水杯
  cfg.zones = cfg.zones.filter(z => !['chair', 'desk', 'water'].includes(z.id));
  cfg.platforms.floor.exits = cfg.platforms.floor.exits.filter(e => e !== 'chair');
  cfg.platforms.desk.exits = ['floor', 'bookshelf_top', 'bed'];
  cfg.platforms.bed.exits = ['floor', 'desk'];
  const L = cfg.levels.desk;
  L.jumpLabel = '跳上書桌';
  L.land = { x: 520, y: 640 };
  L.exitApproach = { floor: { x: 545, y: 392, radius: 40 }, bed: { x: 965, y: 322, radius: 44 } };
  L.exitTarget = Object.assign({}, L.exitTarget, { bed: { x: 990, y: 505 } });
  // 書桌：左半邊（鍵盤、筆電前面）從書櫃頂端下來，右半邊從床跳上來；主人坐的地方不能走（Bella 在編輯模式調整過）
  L.walk.polygon = [[574, 407], [705, 384], [1022, 318], [1000, 298], [805, 312], [704, 340], [487, 372]];
  L.walk.blocked = [
    [[574, 378], [619, 373], [622, 350], [565, 353]],                              // 檯燈
    [[724, 386], [741, 329], [704, 243], [784, 211], [845, 283], [858, 392]],      // 主人
    [[870, 285], [962, 282], [962, 306], [870, 310]],                              // 書（只擋桌子後半，前面留走道；之前走道太窄常過不去）
  ];
  cfg.blockedFloorPolygons[1] = [[480, 525], [584, 516], [745, 595], [756, 525], [901, 491], [656, 529], [595, 585], [480, 562]];   // 書桌＋坐著主人的椅子
  cfg.levels.bed.jumpLabel = '跳到床上';
  cfg.zones.push({ id: 'desk_from_bed', type: 'jump', label: '跳上書桌（主人旁邊！）', point: { x: 960, y: 330 }, radius: 40,
    requires: ['bed'], approachFrom: { bed: { x: 935, y: 505, radius: 60 } }, target: { x: 958, y: 324 }, level: 'desk' });
  cfg.zones.push({ id: 'pencup', type: 'interact', label: '撥倒主人的筆筒（★加分，超吵）', point: { x: 853, y: 330 }, radius: 40,
    requires: ['desk'], approachFrom: { desk: { x: 895, y: 330, radius: 42, hop: true } } });
  // 鍵盤、筆電（主人圖層裡的筆電在 (645–745, 285–372)）：書桌左半邊只要站在檯燈和主人中間就碰得到
  //   點鍵盤（筆電下半）一下 → 踩鍵盤（可以一直踩）；點兩下 → 躺在鍵盤上；點螢幕（筆電上半）→ 把電腦闔起來
  const kbReach = { desk: { x: 668, y: 372, radius: 46, hop: true } };   // hop：在書桌右半邊點鍵盤，會從主人身後跳過去
  cfg.zones.push({ id: 'kb_stomp', type: 'interact', bonus: 'keyboard', dbl: 'kb_nap', repeat: true, walkAct: true, label: '踩主人的鍵盤（點兩下躺上去）', point: { x: 706, y: 352 }, radius: 34,
    requires: ['desk'], approachFrom: kbReach });
  cfg.zones.push({ id: 'laptop_close', type: 'interact', bonus: 'laptop', label: '把電腦闔起來', point: { x: 672, y: 300 }, radius: 30,
    requires: ['desk'], approachFrom: kbReach });
  // 衛生紙：床頭櫃左半邊（夜晚放水杯的位置），從床上伸手抽
  cfg.zones.push({ id: 'tissue', type: 'interact', label: '抽衛生紙（★加分，點一下抽一張）', point: { x: 1500, y: 505 }, radius: 60,
    requires: ['bed'], approachFrom: { bed: { x: 1409, y: 512, radius: 70 } } });
  cfg.lockedHints = [];
  // 小貓檯燈：站在檯燈前面，點兩下撥下去
  cfg.zones.push({ id: 'day_lamp', type: 'interact', bonus: 'lamp', label: '把小貓檯燈撥下去', point: { x: 592, y: 330 }, radius: 45,
    requires: ['desk'], approachFrom: { desk: { x: 612, y: 394, radius: 36 } } });
  // 地板 → 書桌左邊（檯燈前面）：直接跳上去，不用繞書櫃
  cfg.zones.push({ id: 'desk_from_floor', type: 'jump', label: '跳上書桌（檯燈前面）', point: { x: 590, y: 380 }, radius: 70,
    requires: ['floor'], approach: { x: 540, y: 640, radius: 70 }, target: { x: 594, y: 396 }, level: 'desk' });
  delete cfg.cup;
  cfg.missions = [JSON.parse(JSON.stringify(DAY_MISSION))];
  // 房間互動：白天書桌主人在用，只留地上的玩具（逗貓棒可以叼）
  const I = window.SUNLIGHT_INTERACT_INLINE;
  if (I) {
    for (const k of Object.keys(D.images)) if (k.startsWith('ix_')) I.images[k.slice(3)] = D.images[k];
    I.config = JSON.parse(JSON.stringify(I.config));
    I.config.zones = []; I.config.bonus = [];
    const names = { fish: '魚', yarn: '毛線球', feather: '逗貓棒' };
    I.config.toys.forEach(t => { t.label = `撥${names[t.id] || '玩具'}（點兩下叼起來）`; t.reach = Math.max(t.reach, 86); });
  }
  return true;
}

/* ---------- 書桌前的主人：打字 → 停下 → 回頭 → 看房間 → 轉回去 ---------- */
class DeskOwner extends Phaser.Events.EventEmitter {
  constructor(scene, meta) {
    super();
    this.s = scene; this.M = meta;
    this.idx = Object.fromEntries(meta.frames.map((n, i) => [n, i]));
    this.img = scene.add.image(meta.x, meta.y, 'dayowner', this.idx.type_00).setOrigin(0).setDepth(0.5);
    this.patch = null;
    this.state = 'type'; this.t = 0; this.watching = false;
    this.nextLook = this.lookGap(0);
  }
  lookGap(v) {
    if (window.SSM_DEV) { const Q = DAY_ALERT.prd; return Q.safeMin + Math.random() * (Q.safeMax - Q.safeMin); }   // PRD：固定節奏
    return (4200 + Math.random() * 4200) * (1 - Math.min(0.55, v / 160));   // 警覺值越高越常回頭
  }
  show(name) {
    this.cur = name;
    this.img.setTexture(this.s.laptopClosed && this.s.textures.exists('dayowner_closed') ? 'dayowner_closed' : 'dayowner', this.idx[name]);
    // 筆筒的補丁：每一格各一張（回頭時頭髮那邊不蓋），沒有的話舊做法：只在打字的格子蓋
    if (this.patch && this.patch.perFrame) this.patch.setFrame(this.idx[name]).setVisible(true);
    else if (this.patch) this.patch.setVisible(name.startsWith('type') || name === 'look_00');
  }
  lookNow() { if (this.state === 'type' || this.state === 'pause') { this.state = 'turn'; this.t = 0; this.emit('turn'); } }
  notice() { this.state = 'notice'; this.t = 0; this.watching = true; }

  update(dt, v) {
    this.t += dt;
    const T = this.t;
    switch (this.state) {
      case 'type': {
        const seq = ['type_00', 'type_01', 'type_02', 'type_01'];
        this.show(seq[Math.floor(T / 280) % 4]);
        this.watching = false;
        if (T > this.nextLook) { this.state = 'pause'; this.t = 0; this.emit('pause'); }
        break;
      }
      case 'pause':                                  // 預兆：手停下來（0.9 秒）
        this.show('look_00');
        if (T > (window.SSM_DEV ? DAY_ALERT.prd.warn : 900)) { this.state = 'turn'; this.t = 0; this.emit('turn'); }
        break;
      case 'turn': {                                 // 轉頭 0.45 秒；轉到一半就算看得到了
        const seq = ['look_01', 'look_01b', 'look_02'];
        this.show(seq[Math.min(2, Math.floor(T / 150))]);
        this.watching = T > 150;
        if (T > 450) { this.state = 'look'; this.t = 0; this.lookFor = window.SSM_DEV ? DAY_ALERT.prd.look - 450 : 1700 + Math.random() * 900; this.emit('look'); }
        break;
      }
      case 'look':                                   // 盯著房間，偶爾瞇眼
        this.show(Math.floor(T / 600) % 2 ? 'look_03' : 'look_02');
        this.watching = true;
        if (T > this.lookFor) { this.state = 'back'; this.t = 0; }
        break;
      case 'back': {
        const seq = ['look_01b', 'look_01', 'look_00'];
        this.show(seq[Math.min(2, Math.floor(T / 150))]);
        this.watching = T < 150;
        if (T > 450) { this.state = 'type'; this.t = 0; this.nextLook = this.lookGap(v); this.emit('back'); }
        break;
      }
      case 'notice': {
        const seq = ['notice_00', 'notice_01', 'notice_02'];
        this.show(seq[Math.min(2, Math.floor(T / 380))]);
        if (T > 1300 && !this.noticed) { this.noticed = true; this.emit('noticeComplete'); }
        break;
      }
    }
  }
}

/* ---------- 白天的警覺值（介面和夜晚共用：value／stage／事件） ---------- */
class DayAlert extends Phaser.Events.EventEmitter {
  constructor(params, owner) {
    super();
    this.p = params; this.owner = owner;
    this.value = 0; this.max = 0; this.failed = false; this.everRestless = false; this.everPeek = false;
    this.stage = 'calm'; this.rate = 0; this.everSeenMoving = false;
  }
  get watching() { return this.owner.watching; }
  bump(amount, reason = '') {
    if (this.failed || !amount) return;
    this.value = Phaser.Math.Clamp(this.value + amount, 0, 100);
    this.max = Math.max(this.max, this.value);
    this.emit('bump', amount, reason);
    this.react();
  }
  /** ctx = { moving, sneak, onDesk, hidden, busy } */
  update(dt, ctx) {
    this.owner.update(dt, this.value);
    if (this.failed) return;
    const P = this.p, g = P.gain, sec = dt / 1000;
    let rate;
    if (window.SSM_DEV && P.prd) {
      // PRD v1.0：走動（或正在搗蛋）安全 +3／預告 +10／看過來 +35（看過來的前 0.3 秒不算）；停著 1 秒後每秒 −8，看過來時不降
      const Q = P.prd, o = this.owner, act = ctx.moving || ctx.busy;
      const phase = o.phase ? o.phase() : o.watching ? 'look' : o.state === 'pause' ? 'warn' : 'safe';   // 浴室・白天的主人自己算（鏡子）
      this.lookT = phase === 'look' ? (this.lookT || 0) + dt : 0;
      if (act) {
        this.stillT = 0;
        rate = phase === 'look' ? (this.lookT < Q.grace || ctx.hidden ? 0 : Q.moveLook) : phase === 'warn' ? Q.moveWarn : Q.moveSafe;
        if (ctx.masked && phase !== 'look') rate = 0;   // 浴室：主人在笑、水龍頭開著 → 腳步聲聽不到
        if (ctx.sneak && !ctx.busy) rate *= P.sneakFactor;
        if (phase === 'look' && rate > 0) this.everSeenMoving = true;
      } else {
        this.stillT = (this.stillT || 0) + dt;
        rate = phase === 'look' || this.stillT < Q.stillDelay ? 0 : -Q.still;
      }
    } else if (this.owner.watching) {
      if (ctx.onDesk) rate = g.onDeskSeen + (ctx.moving ? g.seenMove * 0.5 : 0);
      else if ((ctx.moving || ctx.busy) && !ctx.hidden) { rate = g.seenMove * (ctx.sneak ? P.sneakFactor : 1); this.everSeenMoving = true; }
      else rate = 0;
    } else if (ctx.onDesk && ctx.moving) rate = g.onDeskMove * (ctx.sneak ? P.sneakFactor : 1);
    else rate = -P.decay;
    this.value = Phaser.Math.Clamp(this.value + rate * sec, 0, 100);
    this.max = Math.max(this.max, this.value);
    this.rate = rate;
    this.react();
  }
  react() {
    const P = this.p, v = this.value;
    if (v >= P.failAt) { this.fail(); return; }
    if (v >= P.restlessAt) this.everRestless = true;
    if (v >= P.peekAt) this.everPeek = true;
    const st = v >= P.peekAt ? 'peek' : v >= P.restlessAt ? 'restless' : v >= P.warnAt ? 'stir' : 'calm';
    if (st !== this.stage) { const prev = this.stage; this.stage = st; this.emit('stage', st, prev); }
  }
  fail() {
    if (this.failed) return;
    this.failed = true; this.value = 100; this.max = 100; this.stage = 'awake';
    this.owner.notice();
    this.emit('stage', 'awake'); this.emit('fail');
  }
}

/* ---------- 白天的任務規則 ---------- */
class DayMission extends MissionManager {
  /** 這裡能不能睡午覺：有陽光的地板、床上的陽光、貓窩、貓跳台底下 */
  spotAt(level, x, y) {
    if ((this.def.cozyLevels || []).includes(level)) return { id: level };
    if (level === 'floor' && this.sunMask) {
      const M = this.sunMask, px = Math.floor(x / 4), py = Math.floor(y / 4);
      if (px >= 0 && py >= 0 && px < M.w && py < M.h && M.d[(py * M.w + px) * 4] > 127) return { id: 'floor_sun' };
    }
    return this.def.sunZones.find(z => z.level === level && ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 <= 1) || null;
  }
  sunAt(level, x, y) { return this.spotAt(level, x, y); }
  /** 點兩下想睡覺：不是能睡的地方 → false */
  requestNap(level, x, y) {
    if (this.state !== 'active') return 'no';
    if (!this.spotAt(level, x, y)) return 'spot';
    if (!this.canNap) { this._nagged = false; this.blockNap(true); return 'tasks'; }
    this.wantNap = true; this.wantAt = this.elapsed; return 'ok';
  }
  update(dt, ctx) {
    if (this.state !== 'active') return;
    this.elapsed += dt;
    const spot = !ctx.busy && this.spotAt(ctx.level, ctx.x, ctx.y);
    if (spot) this.complete('findSun');
    if (!this.wantNap) return;
    if (!spot || (ctx.moving && this.elapsed - this.wantAt > 400) || !this.canNap) { this.wantNap = false; if (this.napT > 0) { this.napT = 0; this.emit('napReset'); } return; }
    this.napT += dt;
    this.emit('napProgress', this.napT, this.def.napSeconds * 1000);
    if (this.napT >= this.def.napSeconds * 1000) { this.complete('nap'); this.finish('success', ctx.alert); }
  }
  get napping() { return this.state === 'active' && this.canNap && !!this.wantNap && !this.isDone('nap') && this.napT > 0; }
  result(alert) {
    const R = this.def.rewards, T = this.def.titles, lines = [];
    let total = 0, title = null;
    if (this.state === 'success') {
      lines.push(['完成任務', R.base]); total += R.base;
      if (alert && !alert.everSeenMoving && !alert.everRestless) { lines.push(['一次都沒被主人看到在動', R.quiet]); total += R.quiet; }
      else if (alert && !alert.everPeek) { lines.push(['主人沒有起疑', R.calm]); total += R.calm; }
      for (const b of this.bonus) if (b.done) { lines.push([b.text, b.points]); total += b.points; }
      title = this.bonus.every(b => b.done) ? T.all : this.isDone('pencup') ? T.pencup
        : alert && !alert.everSeenMoving && !alert.everRestless ? T.quiet : T.base;
    }
    return { state: this.state, lines, total, title, seconds: Math.round(this.elapsed / 1000) };
  }
}

/* ---------- 白天的介面：沒有近景圓；畫陽光範圍和睡覺進度 ---------- */
class DayHUD extends MissionHUD {
  buildLens() { this.lensParts = []; }
  drawLens() {}
  drawFeet(cat) {
    const m = this.m, g = this.feetG.clear(), ng = this.napG.clear();
    if (m.napT > 0 && m.state === 'active') {
      const s = cat.sprite, k = Math.min(1, m.napT / (m.def.napSeconds * 1000));
      const cx = s.x, cy = s.y - s.displayHeight * 0.5, r = 50;
      ng.lineStyle(7, 0x2a2238, 0.35).strokeCircle(cx, cy, r);
      ng.lineStyle(7, 0xfff3d6, 1).beginPath().arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k, false).strokePath();
      this.napZTimer -= 16;
      if (this.napZTimer <= 0) {
        this.napZTimer = 520;
        const zz = this.text(cx + 18, cy - 34, 'z', 20, '#fffaf3', true, 7002);
        this.s.tweens.add({ targets: zz, x: zz.x + 18, y: zz.y - 34, alpha: 0, duration: 1300, onComplete: () => zz.destroy() });
      }
    }
  }
  showWakeCloseup(onReady) {
    this.s.time.delayedCall(1400, () => { this.dim(); onReady && onReady({ y: this.H / 2 - 80 }); });
  }
}

/* ---------- 接到 BedroomScene 上 ---------- */
Object.assign(BedroomScene.prototype, {
  preloadDay() {
    const D = window.SUNLIGHT_DAY_INLINE, O = D.meta.owner;
    if (this.textures.exists('dayowner')) return;
    this.load.spritesheet('dayowner', D.images.owner, { frameWidth: O.w, frameHeight: O.h });
    this.load.image('day_cup_patch', D.images.cup_patch);
    if (D.images.cup_patches) this.load.spritesheet('day_cup_patches', D.images.cup_patches, { frameWidth: D.meta.cupPatch.w, frameHeight: D.meta.cupPatch.h });
    this.load.image('day_pencup', D.images.pencup);
    this.load.image('day_lamp', 'assets/bedroom_day/lamp_sprite.png');
    this.load.image('day_sunmask', 'assets/bedroom_day/sun_mask.png');   // tools/build_day_sunmask.py
    this.load.image('day_lamp_patch', 'assets/bedroom_day/lamp_patch.png');
    this.load.image('day_fgmask', 'assets/bedroom_day/fg_mask.png');   // 書桌、椅子、主人的輪廓（tools 產生，房間座標 470,180 起）
    const TI = window.SUNLIGHT_TISSUE_INLINE;
    for (const k of DAY_TISSUE.frames) this.load.image(k, TI ? TI.images[k] : `assets/tissue/${k}.png`);
    if (D.images.owner_closed) this.load.spritesheet('dayowner_closed', D.images.owner_closed, { frameWidth: O.w, frameHeight: O.h });
  },

  setupDayMission() {
    const D = window.SUNLIGHT_DAY_INLINE, P = this.alertParams = JSON.parse(JSON.stringify(DAY_ALERT));
    if (window.SSM_DEV) { P.gain.pencup = P.prd.bonus; ssmStripMinorLabels(this.cfg, null); }
    this.ended = false; this.endReady = false;
    this.owner = new DeskOwner(this, D.meta.owner);
    // 阿光在書桌、椅子後面（例：主人腳邊）：遮擋圖和主人圖層只蓋住真的有家具、主人的地方，桌子底下的空隙看得到阿光
    if (this.renderer.type === Phaser.WEBGL && this.textures.exists('day_fgmask'))
      this.dayFg = this.make.image({ x: 470, y: 180, key: 'day_fgmask', add: false }).setOrigin(0).createBitmapMask();
    // 筆筒：撥倒前畫在主人圖層裡；撥倒後蓋一塊「沒有筆筒」的補丁，筆筒變成會掉下去的物件
    this.penCupDone = false; this.lampDone = false; this.lampPatch = null;
    // 床上的陽光（背景沒有畫，程式畫一塊柔和的光）
    const bz = this.cfg.missions[0].sunZones.find(z => z.draw);
    if (bz) {
      if (!this.textures.exists('day_sun')) {
        const t = this.textures.createCanvas('day_sun', 256, 128), c = t.getContext();
        const gr = c.createRadialGradient(128, 64, 4, 128, 64, 128);
        gr.addColorStop(0, 'rgba(255,236,170,0.75)'); gr.addColorStop(0.6, 'rgba(255,226,150,0.35)'); gr.addColorStop(1, 'rgba(255,220,140,0)');
        c.save(); c.scale(1, 0.5); c.fillStyle = gr; c.fillRect(0, 0, 256, 256); c.restore(); t.refresh();
      }
      this.sunGlow = this.add.image(bz.x, bz.y, 'day_sun').setDisplaySize(bz.rx * 2.6, bz.ry * 2.6).setDepth(0.6).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: this.sunGlow, alpha: 0.7, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
    this.setupTissue();
    this.setupNap();
    this.alertSys = new DayAlert(P, this.owner);
    this.missionMgr = new DayMission(this.cfg.missions[0]);
    if (this.textures.exists('day_sunmask')) {           // 地板陽光範圍：讀進一張小表，每一幀查阿光腳下
      const img = this.textures.get('day_sunmask').getSourceImage(), cv = document.createElement('canvas');
      cv.width = img.width; cv.height = img.height;
      const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
      this.missionMgr.sunMask = { w: img.width, h: img.height, d: cx.getImageData(0, 0, img.width, img.height).data };
    }
    this.missionMgr.on('needTasks', n => this.showToast(`還要再搗蛋 ${n} 件，才能安心睡覺`));
    this.hud = new DayHUD(this, { mission: this.missionMgr, alert: this.alertSys, params: { ...P, lens: { x: 0, y: 0, rCalm: 1, rAlert: 1 } }, W: this.VW, H: this.VH, portrait: this.portrait });
    this.hud.cardTitle.setText(this.cfg.missions[0].cardTitle);

    this.owner.on('pause', () => { if (!this.ended) this.showToast('⌨️ 主人停下來了……'); });
    this.owner.on('turn', () => { if (!this.ended) this.showToast('👀 主人回頭了！別動'); });
    this.alertSys.on('fail', () => {
      this.missionMgr.fail(this.alertSys);
      this.endMission();
      this.owner.once('noticeComplete', () => {
        this.hud.dim();
        this.hud.showFail(this.missionMgr.result(this.alertSys), this.VH / 2 - 80);
        this.endReady = true;
      });
    });
    this.missionMgr.on('step', st => {
      const s = this.cat.sprite;
      if (st.id === 'findSun') this.hud.float(s.x, s.y - 110, '✓ 好溫暖，安靜睡一下');
    });
    this.missionMgr.on('napReset', () => this.hud.float(this.cat.sprite.x, this.cat.sprite.y - 110, '動了一下，重來', '#ffd9c2', 22));
    this.missionMgr.on('success', r => {
      this.endMission();
      this.time.delayedCall(500, () => { this.hud.showSuccess(r); this.endReady = true; });
    });
  },

  knockPenCup() {
    if (this.penCupDone || !this.missionMgr.completeBonus('pencup')) { this.showToast('筆筒已經掉下去了'); return; }
    this.penCupDone = true;
    const D = window.SUNLIGHT_DAY_INLINE.meta, c = D.pencup;
    this.cat.facingLeft = c.x < this.cat.sprite.x;
    if (this.textures.exists('day_cup_patches')) {
      this.owner.patch = this.add.sprite(D.cupPatch.x, D.cupPatch.y, 'day_cup_patches', this.owner.idx[this.owner.cur] || 0).setOrigin(0).setDepth(this.owner.img.depth + 0.001);
      this.owner.patch.perFrame = true;
    } else this.owner.patch = this.add.image(D.cupPatch.x, D.cupPatch.y, 'day_cup_patch').setOrigin(0).setDepth(this.owner.img.depth + 0.001);
    const cup = this.add.image(c.x, c.y, 'day_pencup').setOrigin(0.5, 1).setDepth(c.y);
    const x0 = c.x, y0 = c.y, x1 = c.x + 30, y1 = 505;
    this.tweens.addCounter({ from: 0, to: 1, duration: 560, ease: 'Linear',
      onUpdate: tw => { const t = tw.getValue(); cup.setPosition(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t * t - 26 * Math.sin(Math.PI * t)).setAngle(100 * t).setDepth(cup.y); },
      onComplete: () => {
        cup.setAngle(92).setDepth(y1);
        for (let i = 0; i < 4; i++) {                      // 散開的鉛筆
          const p = this.add.rectangle(x1 + Phaser.Math.Between(-30, 34), y1 + Phaser.Math.Between(-6, 10), 26, 4, 0xf0b23a).setAngle(Phaser.Math.Between(-60, 60)).setDepth(y1 + 1);
          p.setStrokeStyle(1, 0x8a5a20, 0.8);
        }
        this.alertSys.bump(this.alertParams.gain.pencup, 'pencup');
        this.owner.lookNow();
        this.hud.float(x1, y1 - 60, '喀啦啦！', '#fffaf3', 34); window.SSMAudio && SSMAudio.sfx('fall');
        this.cameras.main.shake(200, 0.005);
      } });
  },

  /* ---------- 小貓檯燈：撥下去掉到地上 ---------- */
  knockLampDay() {
    if (this.lampDone || !this.missionMgr.completeBonus('lamp')) return;
    this.lampDone = true;
    const L = DAY_LAMP;
    this.lampPatch = this.add.image(L.patch.x, L.patch.y, 'day_lamp_patch').setOrigin(0).setDepth(this.owner.img.depth + 0.002);
    const lamp = this.add.image(L.x, L.y, 'day_lamp').setOrigin(0.5, 1).setDepth(L.y);
    this.cat.facingLeft = true;
    // 書桌上原本被檯燈擋住的地方可以走了
    const W = this.cfg.levels.desk.walk;
    if (W.blockedPts) W.blockedPts = W.blockedPts.slice(1);   // 只改這一局的碰撞（重新開始會從設定重建）
    if (this.tapNav) this.tapNav.invalidate();
    const x0 = L.x, y0 = L.y, x1 = L.land.x, y1 = L.land.y;
    this.tweens.addCounter({ from: 0, to: 1, duration: 620, ease: 'Linear',
      onUpdate: tw => { const t = tw.getValue(); lamp.setPosition(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t * t - 30 * Math.sin(Math.PI * t)).setAngle(-95 * t).setDepth(lamp.y); },
      onComplete: () => {
        lamp.setAngle(-88).setDepth(y1).setTint(0xd9cfc4);    // 摔下來燈就熄了
        this.add.ellipse(x1 - 48, y1 + 42, 120, 18, 0x5a3420, 0.28).setDepth(y1 - 1);   // 躺在地上的影子
        this.alertSys.bump(this.alertParams.gain.pencup, 'lamp');
        this.owner.lookNow();
        this.hud.float(x1, y1 - 70, '匡啷！', '#fffaf3', 34); window.SSMAudio && SSMAudio.sfx('lamp');
        this.cameras.main.shake(220, 0.006);
      } });
  },

  /* ---------- 衛生紙：點一下抽一張，抽光算完成 ---------- */
  setupTissue() {
    const T = DAY_TISSUE;
    this.tissueN = 0; this.tissueLast = -9999;
    this.tissueBox = this.add.image(T.box.x, T.box.y, 'tissue_box_01').setOrigin(128 / 256, 181 / 192).setScale(T.box.scale).setDepth(T.box.y + 4);
    this.tissuePile = this.add.image(T.pile.x, T.pile.y, 'tissue_shreds_00').setOrigin(0.5, 150 / 192).setScale(T.pile.scale).setDepth(T.pile.y - 40).setVisible(false);
  },
  pullTissue() {
    const T = DAY_TISSUE;
    if (this.tissueN >= T.pulls || this.tissueBusy) return;
    const now = this.time.now, fast = now - this.tissueLast < T.fastMs;
    this.tissueLast = now; this.tissueBusy = true; this.busy = true;
    this.cat.facingLeft = this.tissueBox.x < this.cat.sprite.x;
    const n = ++this.tissueN, last = n >= T.pulls, box = this.tissueBox;
    // 盒子：抽的瞬間沒有紙露出來 → 下一張冒出來（最後一張抽完就空了）
    box.setTexture('tissue_box_00');
    this.tweens.add({ targets: box, scaleY: T.box.scale * 0.94, duration: 90, yoyo: true });
    // 抽出來的那張紙：往上飛一下，飄到地上
    const sheet = this.add.image(box.x, box.y - 30, 'tissue_sheet_00').setScale(0.55).setDepth(9000);
    const x0 = sheet.x, y0 = sheet.y, x1 = T.pile.x + Phaser.Math.Between(-30, 30), y1 = T.pile.y - 10;
    this.tweens.addCounter({ from: 0, to: 1, duration: 1100, ease: 'Linear',
      onUpdate: tw => {
        const t = tw.getValue();
        sheet.setPosition(x0 + (x1 - x0) * t + 18 * Math.sin(t * 9), y0 + (y1 - y0) * t * t - 70 * Math.sin(Math.PI * Math.min(1, t * 1.6)))
          .setAngle(25 * Math.sin(t * 11)).setTexture(Math.floor(t * 10) % 2 ? 'tissue_sheet_01' : 'tissue_sheet_00');
      },
      onComplete: () => {
        sheet.destroy();
        this.tissuePile.setTexture(T.shreds[Math.min(n, T.shreds.length) - 1]).setVisible(true);
        this.tweens.add({ targets: this.tissuePile, scale: { from: T.pile.scale * 0.9, to: T.pile.scale }, duration: 160 });
      } });
    this.time.delayedCall(220, () => box.setTexture(last ? 'tissue_box_empty' : 'tissue_box_01'));
    this.time.delayedCall(T.busyMs, () => { this.busy = false; this.tissueBusy = false; });
    this.hud.float(box.x, box.y - 80, last ? '咻——抽光了！' : '咻～', '#fffaf3', 26);
    window.SSMAudio && SSMAudio.sfx('tissue');
    this.alertSys.bump(T.alertPerPull, 'tissue');
    if (fast && !this.ended) { this.showToast('主人：「什麼聲音……？」'); this.owner.lookNow(); }
    if (last) this.time.delayedCall(700, () => {
      if (!this.ended && this.missionMgr.completeBonus('tissue')) this.hud.float(box.x, box.y - 110, '衛生紙全部抽出來了', '#ffe6a8', 24);
    });
  },

  /* ---------- 鍵盤、電腦 ---------- */
  stompKeyboard() {
    this.missionMgr.completeBonus('keyboard');      // 不算星星的互動：可以一直踩
    const cat = this.cat, s = cat.sprite, y0 = s.y;
    cat.facingLeft = false;
    this.busy = true; cat.manual = true;
    const junk = ['ㄈㄈㄈㄈ', 'asdfgh', 'jjjjjj;', '；；；；', 'ㄅㄆㄇ', 'kkkkk'];
    this.tweens.addCounter({ from: 0, to: 3, duration: 900, ease: 'Linear',
      onUpdate: tw => { const t = tw.getValue() % 1; s.setY(y0 - 14 * 4 * t * (1 - t)); },
      onComplete: () => { s.setY(y0); cat.manual = false; this.busy = false; } });
    for (let i = 0; i < 3; i++) this.time.delayedCall(i * 300 + 120, () => {
      this.hud.float(690 + Phaser.Math.Between(-26, 26), 300 - i * 8, Phaser.Utils.Array.GetRandom(junk), '#dff0ff', 22);
    });
    window.SSMAudio && SSMAudio.sfx('land', 0.5);
    if (typeof SSMSynth !== 'undefined') SSMSynth.keys();
    this.alertSys.bump(window.SSM_DEV ? 5 : 14, 'keyboard');
    // 連續踩（3 秒內第二次）主人才會回頭
    const now = this.time.now, again = now - (this.kbLast || -9e9) < 3000; this.kbLast = now;
    this.time.delayedCall(700, () => { if (!this.ended) { this.showToast('主人：「欸？怎麼一直打出亂碼……」'); if (again || !window.SSM_DEV) this.owner.lookNow(); } });
  },

  napKeyboard() {
    if (this.kbNap) return;
    const cat = this.cat;
    this.kbNap = true; cat.frozen = true;
    this.hud.float(cat.sprite.x, cat.sprite.y - 110, '💤 鍵盤好溫暖……', '#fffaf3', 22);
    // 主人的手被壓住了，沒辦法打字 → 很快就會回頭
    this.time.delayedCall(1500, () => { if (this.kbNap && !this.ended) { this.showToast('主人：「我的鍵盤……？」'); this.owner.lookNow(); } });
    this.time.delayedCall(3500, () => {
      if (!this.kbNap) return;
      this.kbNap = false;
      if (this.ended) return;
      cat.frozen = false;
      this.missionMgr.completeBonus('kbnap');
      this.hud.float(cat.sprite.x, cat.sprite.y - 110, '在鍵盤上睡了一下', '#ffe6a8', 24);
    });
  },

  closeLaptopDay() {
    if (this.laptopClosed || !this.missionMgr.completeBonus('laptop')) return;
    this.laptopClosed = true;                       // 主人圖層換成「筆電闔上」的版本（dayowner_closed）
    this.cat.facingLeft = false;
    this.hud.float(690, 320, '啪！', '#fffaf3', 32);
    if (typeof SSMSynth !== 'undefined') SSMSynth.clack();
    this.cameras.main.shake(110, 0.002);
    this.alertSys.bump(20, 'laptop');
    this.owner.lookNow();
    // 主人轉回去之後會把電腦打開，繼續打字
    this.owner.once('back', () => { this.laptopClosed = false; if (!this.ended) this.showToast('主人把電腦打開了……'); });
  },

  /** 玩具：叼著走，跳上床就放下來玩（一次叼一個） */
  carryWand(toy) {
    if (this.wand) { this.showToast('嘴巴已經叼著一個了，先帶到床上'); return; }
    this.wand = toy; toy.carried = true; toy.vx = toy.vy = 0;
    this.hud.float(this.cat.sprite.x, this.cat.sprite.y - 110, '叼起來了！帶到床上', '#fffaf3', 22);
  },
  updateWand() {
    const t = this.wand; if (!t || !t.carried) return;
    const s = this.cat.sprite, left = this.cat.facingLeft;
    t.x = s.x + (left ? -24 : 24) * s.scaleX; t.y = s.y - s.displayHeight * 0.42;
    const sc = t.id === 'feather' ? 0.32 : 0.26;
    t.spr.setPosition(t.x, t.y).setAngle(t.roll ? 0 : (left ? 160 : 20)).setFlipX(false).setScale(sc).setDepth(s.depth + 1).setVisible(s.visible);
    t.shadow.setVisible(false);
    if (!this.busy && this.level === 'bed') {
      t.carried = false; this.wand = null;
      // 放在床上：變成床上的玩具，之後在床上點一下就能撥著玩
      const px = s.x + (left ? -40 : 40), py = s.y + 4;
      t.x = px; t.y = py; t.onBed = true; t.vx = t.vy = 0; t.shadow.setVisible(true);
      this.props.syncToys();
      this.tweens.add({ targets: t.spr, y: t.spr.y - 16, duration: 160, yoyo: true, repeat: 2, ease: 'Sine.Out' });
      this.alertSys.bump(4, 'toy');
      this.missionMgr.completeBonus('wand');
      this.hud.float(s.x, s.y - 110, '帶上床了！點它就能在床上玩', '#ffe6a8', 22);
    }
  },

  updateDayMission(dt) {
    const cat = this.cat, s = cat.sprite;
    const hidden = this.level === 'tower_1' || this.level === 'pet_bed' || (this.sil && this.sil.visible);
    this.missionMgr.update(dt, { level: this.level, x: s.x, y: s.y, moving: cat.moving, busy: this.busy, alert: this.alertSys });
    this.alertSys.update(dt, { moving: cat.moving, sneak: this.isSneaking(), onDesk: this.level === 'desk', hidden, busy: this.busy && !this.kbNap });
    // 阿光在書桌、椅子後面時，主人圖層要蓋在阿光上面（不然空椅子的遮擋圖會蓋住主人）
    const behind = this.occluders.some(o => o.img.visible && (o.overlay === 'chair' || o.overlay === 'desk'));
    this.owner.img.setDepth(behind ? 5001 : 0.5);
    if (this.dayFg && behind !== this.fgOn) {
      this.fgOn = behind;
      const objs = [this.owner.img, this.owner.patch, this.sil].concat(this.occluders.filter(o => o.overlay === 'chair' || o.overlay === 'desk').map(o => o.img));
      objs.forEach(o => { if (o) behind ? o.setMask(this.dayFg) : o.clearMask(); });
    }
    if (this.owner.patch) this.owner.patch.setDepth(this.owner.img.depth + 0.001);
    if (this.lampPatch) this.lampPatch.setDepth(this.owner.img.depth + 0.002);
    this.updateNap();
    this.updateWand();
    this.hud.update(dt, cat, false, this.levelLabel(this.level));
  },
});

/* =========================================================
 * Flavor — 房間裡每樣東西都能「點兩下」看看：東西上方跳出一個小對話框（阿光的內心話）
 *
 *   像「劉勤的秘密基地」一樣：點兩下書櫃、月亮、相框、鬧鐘……都會說一句話，再點一次換下一句
 *   · 可以搗蛋的東西（水杯、筆電、檯燈、玩具）照舊是搗蛋；搗蛋完以後再點兩下，會說搗蛋後的話
 *   · 點兩下主人腳邊（做滿 5 件之後）照舊是睡覺
 *   · 點兩下阿光自己也會說話
 *
 *   目前只有夜晚臥室（FLAVOR.night）。座標是房間大圖的座標（1672 × 941），shape 是外框的點，
 *   rect 是 [左, 上, 右, 下]，circle 是 [x, y, 半徑]；重疊的時候，比較小的東西優先
 *   after：那件搗蛋做完以後改說這幾句（例：檯燈倒了以後）
 * ========================================================= */
const FLAVOR = {
  night: [
    { id: 'moon', name: '月亮', rect: [610, 65, 900, 190], lines: ['月亮好圓……像一顆罐罐。', '外面好安靜，大家都睡了吧。', '今晚的任務，月亮會幫我保密。'] },
    { id: 'city', name: '窗外的夜景', rect: [610, 190, 900, 280], lines: ['對面大樓還有人沒睡耶。', '那些亮亮的窗戶裡，也有貓在搗蛋嗎？'] },
    { id: 'curtain_l', name: '窗簾', rect: [488, 55, 610, 335], lines: ['這個窗簾……好想爬上去。', '晃來晃去的，好想抓一下。'] },
    { id: 'curtain_r', name: '窗簾', rect: [900, 38, 1022, 272], lines: ['躲在窗簾後面，誰都找不到我。', '窗簾的尾巴在動！……喔，是風。'] },
    { id: 'box_top', name: '書櫃上的盒子', rect: [236, 106, 342, 168], lines: ['上面那個盒子，裡面一定有好東西。', '總有一天我要爬上去看看。'] },
    { id: 'bookshelf', name: '書櫃', shape: [[93, 140], [470, 140], [470, 595], [93, 595]], lines: ['好多書……阿光一本都看不懂。', '書和書中間的縫，剛好可以塞一隻貓。', '主人常常看書看到睡著。'] },
    { id: 'ball', name: '貓抓板上的小球', circle: [222, 420, 30], lines: ['這顆球晃呀晃……忍住，現在是任務中。', '等一下再來打你！'] },
    { id: 'cat_tree', name: '貓爬架', shape: [[62, 328], [238, 328], [238, 470], [340, 470], [340, 560], [395, 700], [395, 735], [200, 775], [92, 712], [110, 590], [62, 360]], lines: ['我的城堡！三樓的風景最好。', '洞洞裡面很適合偷偷睡覺。', '從最上面跳下來，超帥的。'] },
    { id: 'pet_bed', name: '貓窩', shape: [[335, 800], [400, 765], [540, 762], [605, 800], [610, 860], [520, 915], [400, 915], [335, 860]], lines: ['我的床。但今天要睡主人的床！', '軟軟的……不行，任務還沒完成。'] },
    { id: 'desk_lamp', name: '貓咪檯燈', rect: [548, 268, 640, 378], after: 'lamp', lines: ['這盞燈長得跟我有點像。', '它在對我笑耶。'], afterLines: ['燈倒了……房間變暗，比較好躲了。', '對不起啦，貓咪燈。'] },
    { id: 'laptop', name: '筆電', rect: [655, 272, 806, 372], after: 'laptop', lines: ['主人每天都對著這個盒子發呆。', '鍵盤暖暖的，好想躺上去。'], afterLines: ['闔起來了，主人要早點睡喔。', '啪！今天的工作結束了。'] },
    { id: 'pencup', name: '筆筒', rect: [798, 282, 842, 346], lines: ['裡面的筆……一支一支推下去應該很好玩。', '這個今天先放過你。'] },
    { id: 'desk_books', name: '桌上的書', rect: [862, 282, 958, 328], lines: ['書上面是溫暖的好位置。', '主人看書的時候，我都坐在這裡。'] },
    { id: 'drawers', name: '抽屜', rect: [905, 328, 1028, 492], lines: ['抽屜裡面藏著零食嗎？', '打不開……貓掌太短了。'] },
    { id: 'desk', name: '書桌', shape: [[476, 350], [1002, 290], [1004, 500], [860, 500], [860, 590], [476, 590]], lines: ['書桌是主人工作的地方。', '從椅子可以跳上來喔。'] },
    { id: 'chair', name: '椅子', shape: [[655, 345], [842, 340], [842, 560], [760, 590], [655, 560]], lines: ['跳上書桌的第一步。', '椅子上還有主人的味道。'] },
    { id: 'shelf', name: '牆上的小書架', rect: [1068, 92, 1232, 196], lines: ['那麼高，連我都跳不上去。', '主人把重要的東西都放在那裡。'] },
    { id: 'frame_paw', name: '肉球的畫', rect: [1105, 184, 1200, 298], lines: ['這是我的腳印吧？一定是。', '主人一定很愛我。'] },
    { id: 'frame_sun', name: '小小的畫', rect: [1306, 158, 1372, 266], lines: ['這是……一塊餅乾？', '看起來很好吃。'] },
    { id: 'frame_plant', name: '葉子的畫', rect: [1388, 134, 1462, 262], lines: ['葉子好想咬一口。', '畫裡的葉子不會動，不好玩。'] },
    { id: 'frame_cat', name: '貓的畫', rect: [1478, 158, 1582, 306], lines: ['這隻貓是誰！比我帥嗎？', '牠一直看著我……'] },
    { id: 'clock', name: '鬧鐘', rect: [1548, 482, 1608, 538], lines: ['滴答滴答……明天早上它會很吵。', '在它響之前，我要先睡著。'] },
    { id: 'night_lamp', name: '床頭燈', rect: [1524, 378, 1626, 486], lines: ['暖暖的，像小太陽。', '主人開著它才睡得著。'] },
    { id: 'cup', name: '水杯', circle: [1495, 510, 36], after: 'cup', lines: ['杯子在桌邊邊……好想推。', '主人半夜會起來喝水。'], afterLines: ['掉下去了！聲音好大。', '……不是我推的。'] },
    { id: 'nightstand', name: '床頭櫃', shape: [[1453, 498], [1652, 490], [1652, 690], [1470, 700], [1453, 520]], lines: ['床頭櫃的抽屜裡有主人的寶貝。', '從這裡可以看到主人的臉。'] },
    { id: 'owner', name: '主人', circle: [1360, 415, 116], lines: ['噓……主人睡得好熟。', '口水流出來了。', '主人做夢的時候會笑耶。', '不可以踩臉，不可以踩臉……'] },
    { id: 'headboard', name: '床頭', rect: [1240, 272, 1580, 360], lines: ['床頭板，木頭的味道。'] },
    { id: 'bed', name: '主人的床', shape: [[870, 470], [1250, 380], [1540, 470], [1540, 540], [1170, 700], [866, 610]], lines: ['軟綿綿的被子……是我的終點。', '主人的腳邊最溫暖了。', '要輕輕走，不然床會吱吱叫。'] },
    { id: 'rug', name: '地毯', shape: [[552, 748], [880, 644], [1238, 790], [930, 935], [600, 880]], lines: ['地毯上走路沒有聲音，好棒。', '磨爪子的好地方……下次再說。'] },
  ],
  /** 點兩下阿光自己 */
  cat: ['喵？', '阿光今天也很可愛。', '尾巴，不要亂動！', '肚子有點餓了……'],
};

const catName = () => (window.SSM_CAT && SSM_CAT.name) || '阿光';

class SSMFlavor {
  constructor(scene, list) {
    this.s = scene; this.n = {};
    // 先算面積，小的東西優先被點到
    this.items = list.map(o => ({ ...o, area: this.area(o) })).sort((a, b) => a.area - b.area);
    this.box = null;
  }

  area(o) {
    if (o.rect) return (o.rect[2] - o.rect[0]) * (o.rect[3] - o.rect[1]);
    if (o.circle) return Math.PI * o.circle[2] ** 2;
    if (o.toy) return 9000;
    const p = o.shape; let a = 0;
    for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; }
    return Math.abs(a) / 2;
  }

  /** 這件東西的外框 { x, y, w, h }（玩具會動，所以每次重算） */
  bounds(o) {
    if (o.rect) return { x: o.rect[0], y: o.rect[1], w: o.rect[2] - o.rect[0], h: o.rect[3] - o.rect[1] };
    if (o.circle) { const [x, y, r] = o.circle; return { x: x - r, y: y - r, w: 2 * r, h: 2 * r }; }
    if (o.toy) { const t = this.toy(o); return t ? { x: t.x - t.w / 2, y: t.y - t.h / 2, w: t.w, h: t.h } : null; }
    const xs = o.shape.map(p => p[0]), ys = o.shape.map(p => p[1]);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  toy(o) { const s = this.s; return s.props && s.props.toys ? s.props.toys.find(t => t.id === o.toy) : null; }

  hit(o, x, y) {
    if (o.rect) return x >= o.rect[0] && x <= o.rect[2] && y >= o.rect[1] && y <= o.rect[3];
    if (o.circle) return Math.hypot(x - o.circle[0], y - o.circle[1]) <= o.circle[2];
    if (o.toy) { const t = this.toy(o); return !!t && Math.abs(x - t.x) < t.w / 2 + 10 && Math.abs(y - t.y) < t.h / 2 + 14; }
    return Phaser.Geom.Polygon.Contains(o._poly || (o._poly = new Phaser.Geom.Polygon(o.shape.flat())), x, y);
  }

  /** 點兩下的位置有什麼東西（沒有就 null） */
  at(x, y) {
    const c = this.s.cat.sprite.getBounds(); Phaser.Geom.Rectangle.Inflate(c, 6, 6);
    if (Phaser.Geom.Rectangle.Contains(c, x, y)) return { id: 'cat', name: catName(), self: true, lines: FLAVOR.cat };
    return this.items.find(o => this.hit(o, x, y)) || null;
  }

  show(o) {
    const s = this.s, m = s.missionMgr;
    const after = o.after && m && m.isDone(o.after);
    const lines = after && o.afterLines ? o.afterLines : o.lines;
    const key = o.id + (after ? '_after' : ''), i = this.n[key] = ((this.n[key] ?? -1) + 1) % lines.length;
    const b = o.self ? (() => { const r = s.cat.sprite.getBounds(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })() : this.bounds(o);
    if (!b) return;
    if (!o.self) s.cat.facingLeft = b.x + b.w / 2 < s.cat.sprite.x;
    this.shownAt = performance.now();
    if (typeof SSMSynth !== 'undefined') SSMSynth.inspect();
    if (s.juice) s.juice.sparkle(b.x + b.w / 2, b.y + Math.min(b.h, 60) / 2, 5, 26);
    this.bubble(b.x + b.w / 2, b.y, o.self ? catName() : o.name, lines[i]);
  }

  /** 東西上方的對話框：畫在房間裡（鏡頭移動時跟著東西走），字的大小照鏡頭縮放換算回來 */
  bubble(wx, wy, title, text) {
    const s = this.s;
    if (this.box) { this.box.destroy(); this.box = null; }
    const p = { x: wx, y: wy }, z = s.portrait ? s.cameras.main.zoom / s.UIZ : 1, view = s.cameras.main.worldView;
    const t1 = s.add.text(0, 0, title, { fontFamily: HUD_FONT, fontSize: '19px', color: '#b07a4f', fontStyle: '700' });
    const t2 = s.add.text(0, 0, text, { fontFamily: HUD_FONT, fontSize: '24px', color: '#3d2a22', fontStyle: '700',
      wordWrap: { width: 360, useAdvancedWrap: true }, lineSpacing: 4 });
    const padX = 22, padY = 14, w = Math.max(t1.width, t2.width) + padX * 2, h = t1.height + t2.height + padY * 2 + 4;
    const k = 1 / z, W2 = w * k / 2;   // 換算成房間座標的半寬
    const cx = Phaser.Math.Clamp(p.x, view.x + W2 + 8, view.right - W2 - 8);
    let by = p.y - (16 + h) * k; const tailDown = by > view.y + 8; if (!tailDown) by = p.y + 30 * k;
    const g = s.add.graphics();
    g.fillStyle(0x3b2620, 0.16).fillRoundedRect(-w / 2 + 3, 6, w, h, 20);
    g.fillStyle(0xfffaf3, 0.98).fillRoundedRect(-w / 2, 0, w, h, 20);
    g.lineStyle(3, 0x5a3e32, 1).strokeRoundedRect(-w / 2, 0, w, h, 20);
    const tx = Phaser.Math.Clamp((p.x - cx) / k, -w / 2 + 24, w / 2 - 24);
    if (tailDown) { g.fillStyle(0xfffaf3, 1).fillTriangle(tx - 11, h - 2, tx + 11, h - 2, tx, h + 13); g.lineStyle(3, 0x5a3e32, 1).lineBetween(tx - 11, h, tx, h + 13).lineBetween(tx, h + 13, tx + 11, h); }
    else { g.fillStyle(0xfffaf3, 1).fillTriangle(tx - 11, 2, tx + 11, 2, tx, -13); g.lineStyle(3, 0x5a3e32, 1).lineBetween(tx - 11, 0, tx, -13).lineBetween(tx, -13, tx + 11, 0); }
    t1.setPosition(-w / 2 + padX, padY); t2.setPosition(-w / 2 + padX, padY + t1.height + 4);
    const box = this.box = s.add.container(cx, by, [g, t1, t2]).setDepth(8360).setScale(0.7 * k).setAlpha(0);
    s.tweens.add({ targets: box, scale: k, alpha: 1, duration: 220, ease: 'Back.Out' });
    s.tweens.add({ targets: box, alpha: 0, delay: 2600 + text.length * 60, duration: 350, onComplete: () => { box.destroy(); if (this.box === box) this.box = null; } });
  }
}

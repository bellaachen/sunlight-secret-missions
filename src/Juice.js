/* =========================================================
 * Juice — 手感：合成音效、搗蛋成功的回饋、做滿 5 件的提示、卡住時的提示
 *
 *   SSMSynth  用 Web Audio 即時合成的小音效（不用音檔）：按鈕、搗蛋成功、撥玩具、闔筆電、
 *             踩鍵盤、水龍頭、小鴨子、撲腳跟、星星、被發現、主人翻身／偷看的警告
 *             音量跟著「音效」滑桿，靜音（🔊）時不出聲
 *   SSMJuice  每一關建一個（BedroomScene.create）：
 *             · 搗蛋成功：叮一聲（越做越高音）、阿光身上冒星星、一個肉球飛進左上角的「搗蛋 X/5」
 *             · 做滿 5 件：一段小號角＋畫面中間的橫幅「搗蛋完成！」，浴室的踏墊會亮起來
 *               （夜晚臥室本來就會亮主人腳邊；白天是讓玩家自己找陽光，不亮）
 *             · 卡住提示：25 秒沒有新的搗蛋 → 一件還沒做的東西閃閃發亮（之後每 9 秒一次）
 *             · 主人翻身、偷看時一個小提示音；被發現時一段「糟糕」的音效
 * ========================================================= */
const SSMSynth = (() => {
  let ac = null, master = null, noiseBuf = null;
  const wake = () => {
    try {
      if (!ac) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        ac = new AC(); master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running') ac.resume().catch(() => {});
    } catch (e) {}
  };
  // 瀏覽器規定要先點一下才能出聲（iPhone 要在 touchend / pointerup 裡）
  ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(ev => addEventListener(ev, wake, true));

  const level = () => {
    const A = window.SSMAudio;
    if (A && A.muted) return 0;
    if (document.hidden) return 0;
    return A && A.levels ? A.levels.sfx : 1;
  };
  const ok = () => { if (!ac || ac.state !== 'running') return 0; return level(); };

  /** 一個音：頻率 f（滑到 to）、at 秒後開始、dur 秒 */
  function tone(f, at = 0, dur = 0.18, type = 'sine', vol = 0.2, to = f) {
    const L = ok(); if (!L) return;
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * L, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  /** 一段雜音（沙沙、唰、喀）：濾波器從 f0 滑到 f1 */
  function noise(at = 0, dur = 0.2, vol = 0.2, type = 'bandpass', f0 = 1200, f1 = f0, q = 1, attack = 0.01) {
    const L = ok(); if (!L) return;
    const src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at;
    src.buffer = noiseBuf; src.loop = true;
    flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f0, t); flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * L, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(master); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  const PENTA = [1047, 1175, 1319, 1568, 1760, 2093];   // C6 五聲音階
  return {
    wake,
    /** 按鈕 */
    tap() { tone(620, 0, 0.07, 'sine', 0.1, 860); },
    /** 開關（潛行） */
    toggle(on) { on ? (tone(520, 0, 0.08, 'triangle', 0.1, 700), tone(880, 0.06, 0.1, 'triangle', 0.08)) : (tone(700, 0, 0.08, 'triangle', 0.1, 520), tone(440, 0.06, 0.1, 'triangle', 0.07)); },
    /** 搗蛋成功：n = 這是第幾件（越後面越高） */
    chime(n = 1) {
      const k = Math.min(n, 5) - 1, a = PENTA[k % PENTA.length] / 2;
      [1, 1.25, 1.5].forEach((m, i) => tone(a * m, i * 0.07, 0.34, 'triangle', 0.15));
      tone(a * 4, 0.2, 0.5, 'sine', 0.05);
    },
    /** 做滿 5 件 */
    allDone() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.42, 'triangle', 0.16));
      [1047, 1319, 1568].forEach(f => tone(f, 0.48, 1.1, 'sine', 0.06));
      tone(2093, 0.55, 0.9, 'sine', 0.035);
    },
    /** 撥玩具：唰～；毛線球：咕嚕咕嚕 */
    swish() { noise(0, 0.32, 0.22, 'bandpass', 2600, 500, 1.4, 0.02); },
    roll() { for (let i = 0; i < 5; i++) noise(i * 0.09, 0.12, 0.12 - i * 0.015, 'lowpass', 700, 300, 1); tone(180, 0, 0.45, 'sine', 0.05, 120); },
    /** 闔上筆電：啪 */
    clack() { noise(0, 0.05, 0.35, 'highpass', 2500, 1800, 0.7, 0.002); tone(170, 0, 0.14, 'sine', 0.22, 70); },
    /** 踩鍵盤：喀噠喀噠 */
    keys() { for (let i = 0; i < 7; i++) { const at = i * 0.085 + Math.random() * 0.03; noise(at, 0.035, 0.18, 'highpass', 3200 + Math.random() * 1500, 2500, 0.8, 0.002); } },
    /** 水龍頭：嘩啦啦（sec 秒） */
    water(sec = 2.6) { noise(0, sec, 0.16, 'bandpass', 1500, 900, 0.6, 0.25); noise(0.1, sec - 0.2, 0.08, 'highpass', 4000, 3000, 0.5, 0.3); },
    /** 小鴨子：啾 */
    squeak() { tone(1300, 0, 0.09, 'square', 0.05, 1750); tone(1750, 0.08, 0.12, 'square', 0.04, 1150); },
    /** 撲腳跟：咻－啵 */
    pounce() { noise(0, 0.16, 0.12, 'bandpass', 900, 2600, 1.2, 0.02); tone(300, 0.15, 0.1, 'sine', 0.2, 900); },
    /** 點兩下看看東西：啵啵 */
    inspect() { tone(740, 0, 0.09, 'sine', 0.1, 990); tone(1180, 0.07, 0.14, 'sine', 0.08, 1320); },
    /** 結算的星星：i = 第幾顆 */
    star(i = 0) { const f = [880, 988, 1175, 1319, 1568][i] || 1568; tone(f, 0, 0.5, 'triangle', 0.14); tone(f * 2, 0.02, 0.4, 'sine', 0.05); },
    /** 被發現了 */
    caught() { tone(587, 0, 0.2, 'triangle', 0.17, 523); tone(415, 0.2, 0.55, 'triangle', 0.17, 311); tone(98, 0.18, 0.4, 'sine', 0.2, 60); },
    /** 主人翻身（restless）、偷看（peek） */
    warn(stage) {
      if (stage === 'peek') { tone(392, 0, 0.22, 'sine', 0.14); tone(370, 0.24, 0.32, 'sine', 0.14); }
      else tone(294, 0, 0.3, 'sine', 0.1, 262);
    },
  };
})();

window.SSMSynth = SSMSynth;   // Shell.js 用 window.SSMSynth 判斷有沒有載入

class SSMJuice {
  constructor(scene) {
    this.s = scene; this.t = 0;
    this.lastProgress = 0; this.nextHint = 25000; this.hinted = false;
    this.toldDone = false;
    const m = scene.missionMgr, a = scene.alertSys;
    if (!m) return;
    m.on('bonus', b => { if (!b || b.minor) return; this.onTask(b); });
    if (a) {
      a.on('stage', (st, prev) => {
        const order = ['calm', 'stir', 'restless', 'peek', 'awake'];
        if ((st === 'restless' || st === 'peek') && order.indexOf(st) > order.indexOf(prev)) SSMSynth.warn(st);
      });
      a.on('fail', () => scene.time.delayedCall(250, () => SSMSynth.caught()));
    }
    this.matG = scene.add.graphics().setDepth(2);
  }

  /* ---------- 座標：房間 → 介面（直式時介面是另一個鏡頭） ---------- */
  toUI(x, y) {
    const s = this.s;
    if (!s.portrait) return { x, y };
    const c = s.cameras.main, Z = s.UIZ;
    return { x: c.x / Z + (x - c.worldView.x) * c.zoom / Z, y: c.y / Z + (y - c.worldView.y) * c.zoom / Z };
  }

  /* ---------- 搗蛋成功 ---------- */
  onTask(b) {
    const s = this.s, m = s.missionMgr, n = m.tasksDone, goal = m.taskGoal || 0;
    this.lastProgress = this.t; this.nextHint = 25000;
    s.time.delayedCall(90, () => SSMSynth.chime(n));
    const c = s.cat.sprite;
    this.sparkle(c.x, c.y - c.displayHeight * 0.6, 8, 46);
    this.flyPaw(c.x, c.y - c.displayHeight * 0.7);
    if (goal && n === goal && !this.toldDone) { this.toldDone = true; s.time.delayedCall(700, () => this.allDone()); }
  }

  /** 房間裡一圈小星星 */
  sparkle(x, y, count = 8, r = 40, color = 0xfff3c4) {
    const s = this.s;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + Math.random() * 0.4, d = r * (0.7 + Math.random() * 0.5);
      const st = s.add.star(x, y, 4, 3, 8, color, 1).setDepth(8300).setScale(0.6);
      s.tweens.add({ targets: st, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.8, scale: { from: 1.1, to: 0.2 }, alpha: { from: 1, to: 0 },
        angle: 90, duration: 650 + Math.random() * 250, ease: 'Cubic.Out', onComplete: () => st.destroy() });
    }
  }

  /** 一個肉球從阿光身上飛到左上角的搗蛋計數 */
  flyPaw(wx, wy) {
    const s = this.s, h = s.hud, from = this.toUI(wx, wy);
    const pill = h && h.pillRect ? h.pillRect : { x: 24, y: 22, width: 160, height: 48 };
    const to = { x: pill.x + 30, y: pill.y + pill.height / 2 };
    // 肉球用圖形畫（有些手機、瀏覽器沒有 emoji 字型）
    const pg = s.add.graphics();
    pg.fillStyle(0x3b2620, 0.25).fillEllipse(2, 10, 30, 24);
    pg.fillStyle(0xf2a7a0, 1).fillEllipse(0, 7, 28, 22);
    [[-13, -8], [-5, -15], [5, -15], [13, -8]].forEach(([x, y]) => pg.fillEllipse(x, y, 10, 12));
    pg.lineStyle(3, 0xfffaf3, 1).strokeEllipse(0, 7, 28, 22);
    const paw = s.add.container(from.x, from.y, [pg]).setDepth(9450);
    const mid = { x: (from.x + to.x) / 2 + 40, y: Math.min(from.y, to.y) - 120 };
    s.tweens.addCounter({ from: 0, to: 1, duration: 720, ease: 'Sine.InOut',
      onUpdate: tw => {
        const k = tw.getValue(), u = 1 - k;
        paw.setPosition(u * u * from.x + 2 * u * k * mid.x + k * k * to.x, u * u * from.y + 2 * u * k * mid.y + k * k * to.y)
          .setScale(1.3 - 0.6 * k).setAngle(-20 + 40 * k);
      },
      onComplete: () => {
        paw.destroy();
        const ring = s.add.circle(to.x, to.y, 18).setStrokeStyle(4, 0x7fb48a, 1).setDepth(9450);
        s.tweens.add({ targets: ring, scale: 2.4, alpha: 0, duration: 420, ease: 'Cubic.Out', onComplete: () => ring.destroy() });
        if (h) h.flashT = h.t;      // 計數這時候才跳（HUD 原本在完成的瞬間跳）
      } });
  }

  /** 做滿 5 件：號角＋畫面中間的橫幅 */
  allDone() {
    const s = this.s; if (s.ended) return;
    SSMSynth.allDone();
    const where = s.bath ? '去踏墊上睡覺吧' : s.day ? '找個暖暖的地方睡午覺吧' : '去主人的腳邊睡覺吧';
    const W = s.VW, H = s.VH, cx = W / 2, cy = H * (s.portrait ? 0.3 : 0.36);
    const g = s.add.graphics().setDepth(9460);
    const t1 = s.add.text(cx, cy - 20, '✨ 搗蛋完成！', { fontFamily: HUD_FONT, fontSize: '40px', color: '#3d2a22', fontStyle: '700' }).setOrigin(0.5).setDepth(9461);
    const t2 = s.add.text(cx, cy + 30, where, { fontFamily: HUD_FONT, fontSize: '24px', color: '#7a5c48', fontStyle: '700' }).setOrigin(0.5).setDepth(9461);
    const w = Math.max(t1.width, t2.width) + 80, h = 130;
    g.fillStyle(0x3b2620, 0.18).fillRoundedRect(cx - w / 2 + 4, cy - h / 2 + 8, w, h, 30);
    g.fillStyle(0xfffaf3, 0.97).fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 30);
    g.lineStyle(4, 0xe6b64c, 1).strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 30);
    const parts = [g, t1, t2];
    // 從中間彈出來（graphics 用 container 才能縮放）
    const box = s.add.container(cx, cy, []).setDepth(9460);
    parts.forEach(p => { p.x -= cx; p.y -= cy; box.add(p); });
    box.setScale(0.6).setAlpha(0);
    s.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 320, ease: 'Back.Out' });
    s.tweens.add({ targets: box, alpha: 0, y: cy - 30, delay: 2800, duration: 500, onComplete: () => box.destroy() });
    for (let i = 0; i < 3; i++) s.time.delayedCall(120 + i * 180, () => this.sparkleUI(cx + (i - 1) * w * 0.38, cy - h / 2 + 10));
  }
  /** 介面上的星星（橫幅旁邊） */
  sparkleUI(x, y) {
    const s = this.s;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.45, d = 40 + Math.random() * 30;
      const st = s.add.star(x, y, 5, 4, 10, 0xffd66b, 1).setDepth(9462);
      s.tweens.add({ targets: st, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: 0.3, angle: 120, duration: 700, ease: 'Cubic.Out', onComplete: () => st.destroy() });
    }
  }

  /* ---------- 卡住提示 ---------- */
  /** 這件搗蛋在房間的哪裡（找不到就不提示這件） */
  taskPos(id) {
    const s = this.s, cfg = s.cfg;
    if (id === 'cup' && cfg.cup && cfg.cup.stand) return { x: cfg.cup.stand.x, y: cfg.cup.stand.y - 20 };
    const toys = s.props && s.props.toys ? s.props.toys : [];
    if (id.startsWith('toy_')) { const t = toys.find(t => 'toy_' + t.id === id); return t ? { x: t.x, y: t.y } : null; }
    if (id === 'wand') {
      const c = s.cat.sprite; let best = null;
      for (const t of toys) { const d = Math.hypot(t.x - c.x, t.y - c.y); if (!best || d < best.d) best = { d, x: t.x, y: t.y }; }
      return best;
    }
    const z = (cfg.zones || []).find(z => z.type === 'interact' && ((z.bonus || z.id) === id || z.dbl === id));
    if (!z) return null;
    if (z.point) return { x: z.point.x, y: z.point.y };
    if (z.tapPoly) { const p = z.tapPoly; return { x: p.reduce((a, q) => a + q[0], 0) / p.length, y: p.reduce((a, q) => a + q[1], 0) / p.length }; }
    return null;
  }

  hint() {
    const s = this.s, m = s.missionMgr, c = s.cat.sprite, view = s.cameras.main.worldView;
    const left = m.bonus.filter(b => !b.minor && !b.done).map(b => ({ b, p: this.taskPos(b.id) })).filter(o => o.p);
    if (!left.length) return false;
    const seen = left.filter(o => view.contains(o.p.x, o.p.y));
    const pool = seen.length ? seen : left;
    pool.sort((a, b) => Math.hypot(a.p.x - c.x, a.p.y - c.y) - Math.hypot(b.p.x - c.x, b.p.y - c.y));
    // 每次換一件，不要一直閃同一個
    const pick = pool[(this.hintN = (this.hintN || 0) + 1) % Math.min(pool.length, 3)] || pool[0];
    const { x, y } = pick.p;
    if (!s.textures.exists('ssm_glow')) {      // 柔柔的光暈（中間亮、邊緣淡掉）
      const tx = s.textures.createCanvas('ssm_glow', 128, 128), ctx = tx.getContext();
      const gr = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,246,206,0.95)'); gr.addColorStop(0.45, 'rgba(255,236,170,0.45)'); gr.addColorStop(1, 'rgba(255,236,170,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 128, 128); tx.refresh();
    }
    const glow = s.add.image(x, y, 'ssm_glow').setDepth(8290).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setScale(0.9);
    s.tweens.add({ targets: glow, alpha: { from: 0, to: 0.9 }, scale: { from: 0.8, to: 1.4 }, duration: 650, yoyo: true, repeat: 2, ease: 'Sine.InOut', onComplete: () => glow.destroy() });
    for (let i = 0; i < 3; i++) s.time.delayedCall(i * 700, () => this.sparkle(x, y, 6, 38));
    if (!this.hinted) { this.hinted = true; s.showToast('✨ 亮亮的地方，可以去搗蛋看看'); }
    return true;
  }

  update(dt) {
    const s = this.s, m = s.missionMgr; if (!m) return;
    this.t += dt;
    const active = m.state === 'active' && !s.ended;
    // 浴室：做滿以後踏墊亮起來（夜晚臥室 HUD 本來就會亮腳邊；白天不亮，讓玩家自己找陽光）
    const g = this.matG.clear();
    if (active && s.bath && m.taskGoal && m.canNap && typeof BATH_MAT !== 'undefined' && !(m.napT > 0)) {
      const pulse = 0.35 + 0.25 * Math.sin(this.t / 260);
      const pts = BATH_MAT.map(([x, y]) => ({ x, y }));
      g.fillStyle(0xfff3d6, pulse * 0.45).fillPoints(pts, true);
      g.lineStyle(3, 0xfff3d6, pulse + 0.3).strokePoints(pts, true, true);
    }
    // 卡住了：一段時間沒有新的搗蛋 → 閃一件還沒做的
    if (!active || !m.taskGoal || m.canNap || s.busy) return;
    if (this.t - this.lastProgress > this.nextHint) {
      this.nextHint = this.t - this.lastProgress + 9000;
      this.hint();
    }
  }
}

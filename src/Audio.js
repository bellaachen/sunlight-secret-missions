/**
 * SSMAudio — 背景音樂、環境音、音效（用 HTML Audio，選貓／選關畫面和遊戲裡共用）
 *
 * 檔案在 assets/audio/：
 *   bgm_title.mp3   Sun Light's Secret Mission   標題／選貓／選關
 *   bgm_night.mp3   Tiny Trouble Tread           臥室・夜晚
 *   bgm_day.mp3     A Little Sunshine            臥室・白天
 *   bgm_bath_day.mp3 Fizzy Garden Waltz          浴室・白天
 *   amb_snore.mp3   主人睡覺的呼吸聲（夜晚，主人還睡得熟時循環）
 *   amb_alert.mp3   警戒值 85 以上還在上升時循環（停止上升約 0.8 秒後淡出）
 *   sfx_purr_1/2    呼嚕（阿光睡著時循環，兩段輪流）
 *   meow_<貓>.mp3   選貓時每隻貓各自的叫聲（sunlight／tuxedo／calico／orange）
 *   sfx_clear.mp3   任務通關
 *   sfx_cup.mp3     玻璃杯掉下去（水杯）
 *   sfx_fall_light  小東西掉下去（筆筒）
 *   sfx_tissue      抽一張衛生紙
 *   sfx_land        阿光跳下來落地（鑽進貓窩小聲一點）
 *   sfx_litter      在貓砂盆裡撥沙（原檔 10 秒剪成 2.8 秒：references/audio/litter_dig_original.mp3）
 *   sfx_lamp.mp3    檯燈倒下
 *
 * 瀏覽器規定要先點一下畫面才能出聲：還不能播的會先記著，第一次點擊／按鍵時補播。
 * 右上角 🔊 按鈕可以靜音，記在 localStorage（ssm_sound）。切到別的 App／分頁會自動暫停。
 */
const SSMAudio = (() => {
  const BASE = 'assets/audio/';
  const FILES = {
    title: 'bgm_title.mp3', night: 'bgm_night.mp3', day: 'bgm_day.mp3', bath_day: 'bgm_bath_day.mp3', litter: 'sfx_litter.mp3',
    alert: 'amb_alert.mp3', snore: 'amb_snore.mp3', cup: 'sfx_cup.mp3', lamp: 'sfx_lamp.mp3', fall: 'sfx_fall_light.mp3', tissue: 'sfx_tissue.mp3', land: 'sfx_land.mp3', purr1: 'sfx_purr_1.mp3', purr2: 'sfx_purr_2.mp3',
    meow_sunlight: 'meow_sunlight.mp3', meow_tuxedo: 'meow_tuxedo.mp3', meow_calico: 'meow_calico.mp3', meow_orange: 'meow_orange.mp3', clear: 'sfx_clear.mp3',
  };
  const VOL = { bgm: 0.32, alert: 0.4, snore: 0.25, cup: 0.8, lamp: 0.8, fall: 0.8, tissue: 0.7, land: 0.3, litter: 0.75, purr: 0.55, meow_sunlight: 0.7, meow_tuxedo: 0.7, meow_calico: 0.7, meow_orange: 0.7, clear: 0.8 };
  const KEY = 'ssm_sound';

  let muted = false;
  try { muted = localStorage.getItem(KEY) === 'off'; } catch (e) {}
  let bgm = null, bgmName = null, duck = 1;
  // 音量滑桿（設定頁、暫停面板）：背景音樂、音效各一個，0–1，記在 localStorage（ssm_vol）
  const LV = { music: 1, sfx: 1 };
  try { Object.assign(LV, JSON.parse(localStorage.getItem('ssm_vol') || '{}')); } catch (e) {}
  const bgmVol = () => VOL.bgm * duck * LV.music;
  const loops = {};          // name → { a, on, vol }
  let unlocked = false, btn = null;

  const make = (name, loop) => { const a = new Audio(BASE + FILES[name]); a.preload = 'auto'; a.loop = !!loop; a.volume = 0; return a; };
  const play = a => { if (muted || document.hidden) return; const p = a.play(); if (p && p.catch) p.catch(() => {}); };

  function fade(a, to, ms, done) {
    if (a._fade) cancelAnimationFrame(a._fade);
    const from = a.volume, t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) a._fade = requestAnimationFrame(step); else { a._fade = 0; if (done) done(); }
    };
    a._fade = requestAnimationFrame(step);
  }

  /** 換背景音樂（同一首不會重播），淡出舊的、淡入新的 */
  function setBgm(name, ms = 900) {
    if (name === bgmName) return;
    const old = bgm;
    if (old) fade(old, 0, ms, () => old.pause());
    bgmName = name; bgm = name ? make(name, true) : null; duck = 1;
    if (bgm) { play(bgm); fade(bgm, bgmVol(), ms); }
  }
  /** 背景音樂變小聲（失敗時），1 = 原本音量 */
  function duckBgm(k, ms = 600) { duck = k; if (bgm) fade(bgm, bgmVol(), ms); }

  /** 循環的環境音：打呼、呼嚕。on = 要不要出聲 */
  function loop(name, on) {
    let L = loops[name];
    if (!L) {
      if (!on) return;
      if (name === 'purr') {                     // 兩段呼嚕輪流接，比較不會聽出重複
        const a = make('purr1'), b = make('purr2');
        L = loops[name] = { a, on: false, base: VOL.purr, get vol() { return this.base * LV.sfx; }, pair: [a, b], i: 0 };
        for (const x of L.pair) x.addEventListener('ended', () => {
          if (!L.on) return;
          L.i = 1 - L.i; L.a = L.pair[L.i]; L.a.currentTime = 0; L.a.volume = L.vol; play(L.a);
        });
      } else L = loops[name] = { a: make(name, true), on: false, base: VOL[name], get vol() { return this.base * LV.sfx; } };
    }
    if (L.on === on) return;
    L.on = on;
    if (on) { L.a.currentTime = 0; play(L.a); fade(L.a, L.vol, 500); }
    else { const a = L.a; fade(a, 0, 500, () => { if (!L.on) a.pause(); }); }
  }

  /** 一次性的音效，vol 是 0–1 的倍數 */
  function sfx(name, vol = 1) {
    if (muted) return;
    if (LV.sfx <= 0) return;
    const a = make(name); a.volume = Math.min(1, (VOL[name] || 0.7) * vol * LV.sfx); play(a);
  }

  function resumeAll() {
    if (bgm) { play(bgm); bgm.volume = bgmVol(); }
    for (const L of Object.values(loops)) if (L.on) { play(L.a); L.a.volume = L.vol; }
  }
  function pauseAll() {
    if (bgm) bgm.pause();
    for (const L of Object.values(loops)) L.a.pause();
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem(KEY, m ? 'off' : 'on'); } catch (e) {}
    if (m) pauseAll(); else resumeAll();
    if (btn) { btn.textContent = m ? '🔇' : '🔊'; btn.setAttribute('aria-label', m ? '開啟聲音' : '關閉聲音'); }
  }

  // 第一次點擊／按鍵：補播被瀏覽器擋下來的聲音
  const unlock = () => { if (unlocked) return; unlocked = true; resumeAll(); };
  addEventListener('pointerdown', unlock, true);
  addEventListener('keydown', unlock, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseAll(); else if (!muted) resumeAll(); });

  /** 右上角的聲音開關（遊戲裡會被 LevelSelect.addBackButton 收進右上那排按鈕） */
  function mountButton() {
    if (btn) return btn;
    btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'ssm-sound';
    btn.addEventListener('click', e => { e.stopPropagation(); setMuted(!muted); });
    const st = document.createElement('style');
    st.textContent = '#ssm-sound{position:fixed;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:120;'
      + 'width:36px;height:36px;border-radius:999px;border:1px solid #e6dccf;background:#fffdf9;opacity:.9;font-size:16px;line-height:1;cursor:pointer;padding:0}'
      + '#lvl-tools #ssm-sound{position:static}';
    document.head.appendChild(st);
    document.body.appendChild(btn);
    setMuted(muted);
    return btn;
  }

  /** 設定音量：kind = 'music' | 'sfx'，v = 0–1 */
  function setLevel(kind, v) {
    LV[kind] = Math.max(0, Math.min(1, v));
    try { localStorage.setItem('ssm_vol', JSON.stringify(LV)); } catch (e) {}
    if (kind === 'music' && bgm && !bgm._fade) bgm.volume = bgmVol();
    if (kind === 'sfx') for (const L of Object.values(loops)) if (L.on && !L.a._fade) L.a.volume = L.vol;
  }

  return { setLevel, get levels() { return { ...LV }; }, bgm: setBgm, duckBgm, loop, sfx, setMuted, mountButton, get muted() { return muted; } };
})();
window.SSMAudio = SSMAudio;

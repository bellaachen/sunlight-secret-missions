/**
 * SSMLoading — 讀取畫面（設計稿：「阿光的秘密任務・讀取畫面設計稿」A～E）
 *
 *   開啟遊戲：這支檔案一載入就蓋上「四隻貓」的讀取畫面，等所有素材和外層畫面準備好 → SSMLoading.bootDone()
 *   進關卡：  SSMLoading.level(SSM_LEVEL) 換成那一關的形象照和說明 → SSMLoading.attach(game) 跟著 Phaser 的載入進度，
 *            關卡畫好後自動收起來
 *   讀超過 15 秒：顯示「阿光等得有點想睡了…」，可以重新讀取（關卡中還可以回到選關）
 *
 * 一定要放在 <body> 一開頭、所有大檔案之前，玩家才會馬上看到畫面
 * 進度：大部分素材是 <script> 一次載入，量不到真的百分比，所以用「越來越慢、停在 90%」的估計值，
 *      載完再補到 100%；關卡讀取時有 Phaser 給的真的進度就用真的
 */
const SSMLoading = (() => {
  const ver = (() => { try { return new URL(document.currentScript.src).searchParams.get('v') || ''; } catch (e) { return ''; } })();
  const BASE = 'assets/ui/loading/';
  const SLOW_MS = 15000, MIN_LEVEL_MS = 700;

  // 每一關的形象照、文字；title 會優先用選關資料（SSM_ROOMS）裡的任務名稱
  const LEVELS = {
    'bed-night': {
      img: 'bed_night.webp', bg: '#F4BD94', time: 'night', kicker: '臥室・夜晚', title: '偷偷在主人腳邊睡覺',
      desc: '6 件搗蛋任務完成任意 5 件，就能在主人腳邊點兩下睡覺過關。',
      status: ['等主人睡熟一點…', '把棉被踩鬆鬆…', '躡手躡腳走進臥室…'],
      tips: ['被主人看到只會增加警戒值，不會馬上失敗。警戒值到 85 會響警報！', '主人翻身、偷看的時候先別動，等她睡回去再繼續。'],
    },
    'bed-day': {
      img: 'bed_day.webp', bg: '#FDD4AA', time: 'day', kicker: '臥室・白天', title: '偷偷曬太陽睡午覺',
      desc: '主人在書桌前工作。6 件搗蛋任務完成任意 5 件，就能找個有陽光的地方睡午覺。',
      status: ['正在把陽光曬暖…', '偷看主人在忙什麼…', '找一塊最暖的地板…'],
      tips: ['輕點一下可以推玩具，連點兩下就能把玩具叼起來帶走。', '有陽光的地板、貓窩、貓跳台的洞，都可以點兩下睡午覺。'],
    },
    'bath-night': {
      img: 'bath_night.webp', bg: '#FBBB89', time: 'night', kicker: '浴室・夜晚', title: '半夜偷喝水龍頭的水',
      desc: '主人睡前坐在馬桶上滑手機。做滿 5 件搗蛋，再去門外的踏墊上點兩下睡覺。',
      status: ['主人還在滑手機…', '聽一聽水龍頭的聲音…', '輕輕推開浴室的門…'],
      tips: ['主人在笑、或水龍頭開著的時候，搗蛋的聲音會被蓋過去。', '用超大貓砂盆挖沙很大聲，記得挑主人在笑的時候。'],
    },
    'bath-day': {
      img: 'bath_day.webp', bg: '#FCD5B7', time: 'day', kicker: '浴室・白天', title: '在浴室踏墊上睡著',
      desc: '主人早上站在洗手台前刷牙。做滿 5 件搗蛋，再去門外的踏墊上點兩下睡覺。',
      status: ['主人在擠牙膏…', '把鏡子上的霧吹散…', '輕輕推開浴室的門…'],
      tips: ['主人背對你，但起霧的鏡子照得到後面！她照鏡子時，亮起來的地板先別走。', '主人彎腰漱口的時候，頭在洗手盆裡，搗蛋最安全。'],
    },
  };
  const BOOT = {
    img: 'boot_cats.webp', bg: '#F8C18D', title: '阿光的秘密任務', desc: "SunLight'S Secret Missions",
    status: ['正在把毛毯鋪好…', '叫醒阿光…', '幫貓咪們梳毛…', '把逗貓棒找出來…'],
    tipLabel: '小知識',
    tips: ['阿光是一隻有條紋也有斑點的虎斑米克斯，眼睛是淡綠色的。', '賓士貓 Oreo、三花貓和橘貓，也是可以選的貓咪喔。', '每一關做滿 5 件搗蛋，就可以去睡覺過關。'],
  };

  const CSS = `#ssm-load{position:fixed;inset:0;z-index:1000;display:flex;justify-content:center;background:var(--lbg,#F8C18D);color:#4A2F20;
  font-family:"Zen Maru Gothic","Noto Sans TC",system-ui,sans-serif;transition:opacity .45s;-webkit-tap-highlight-color:transparent}
#ssm-load.out{opacity:0;pointer-events:none}
#ssm-load *{box-sizing:border-box}
#ssm-load .wrap{position:relative;width:100%;max-width:430px;height:100%;overflow:hidden}
#ssm-load .art{position:absolute;left:0;top:0;width:100%;aspect-ratio:2/3;overflow:hidden}
#ssm-load .art img{width:100%;height:100%;display:block;opacity:0;transition:opacity .5s;animation:ssmlDrift 8s ease-in-out infinite;transform-origin:50% 30%}
#ssm-load .art img.on{opacity:1}
#ssm-load .art::after{content:"";position:absolute;left:0;right:0;bottom:0;height:40px;background:linear-gradient(rgba(0,0,0,0),var(--lbg,#F8C18D))}
#ssm-load .chip{position:absolute;top:calc(env(safe-area-inset-top,0px) + 16px);left:16px;display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:rgba(255,248,238,.88);font-size:13px;font-weight:700;color:#6B4430}
#ssm-load .chip[hidden]{display:none}
#ssm-load .panel{position:absolute;left:16px;right:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 40px);background:rgba(255,248,238,.88);border-radius:24px;padding:20px;display:flex;flex-direction:column;box-shadow:0 8px 24px rgba(74,47,32,.12)}
#ssm-load .kicker{font-size:13px;color:#6B4430;letter-spacing:.06em}
#ssm-load .kicker:empty{display:none}
#ssm-load h1{display:block!important;margin:4px 0 6px;font-size:24px;font-weight:700;letter-spacing:0}   /* 頁面在手機上會把 h1 藏起來，讀取畫面的要留著 */
#ssm-load .desc{margin:0;font-size:14px;line-height:1.6;color:#6B4430}
#ssm-load .paws{margin-top:16px;display:flex;justify-content:space-between}
#ssm-load .paws svg{width:26px;height:34px;fill:rgba(107,68,48,.18);transition:fill .3s}
#ssm-load .paws svg.done{fill:#6B4430}
#ssm-load .paws svg.next{animation:ssmlNext 1s ease-in-out infinite}
#ssm-load .row{margin-top:8px;display:flex;justify-content:space-between;font-size:14px;color:#6B4430}
#ssm-load .row b{font-weight:700}
#ssm-load .tip{margin-top:14px;padding-top:12px;border-top:1px solid #EADCCB;display:flex;flex-direction:column;gap:2px}
#ssm-load .tip span{font-size:12px;color:#8A5A2B;font-weight:700}
#ssm-load .tip p{margin:0;font-size:14px;line-height:1.6}
#ssm-load .btns{display:none;margin-top:14px;gap:10px}
#ssm-load.slow .btns{display:grid;grid-template-columns:1fr 1fr}
#ssm-load.slow.boot .btns{grid-template-columns:1fr}
#ssm-load.slow .tip{display:none}
#ssm-load .btns button{height:48px;border:0;border-radius:999px;font:inherit;font-size:16px;font-weight:700;cursor:pointer;touch-action:manipulation}
#ssm-load .btns .main{background:#6B4430;color:#FFF8EE}
#ssm-load .btns .ghost{background:#F1E8DC;color:#4A2F20}
#ssm-load.boot .btns .ghost{display:none}
#ssm-load .ver{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom,0px) + 14px);margin:0;text-align:center;font-size:11px;color:#6B4430}
@keyframes ssmlDrift{0%,100%{transform:scale(1.02) translateY(0)}50%{transform:scale(1.04) translateY(-4px)}}
@keyframes ssmlNext{0%,100%{opacity:.35}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){#ssm-load .art img,#ssm-load .paws svg.next{animation:none}}`;

  const PAW = '<g transform="TF"><ellipse cx="12" cy="16" rx="5" ry="4.2"/><circle cx="5.5" cy="10" r="2.2"/><circle cx="9.5" cy="6" r="2.2"/><circle cx="14.5" cy="6" r="2.2"/><circle cx="18.5" cy="10" r="2.2"/></g>';
  const SUN = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';

  let root, el = {}, paws = [];
  let mode = null, t0 = 0, real = 0, shown = 0, finishing = false, raf = 0, slowTimer = 0, statusTimer = 0;
  let cur = null;

  function build() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'ssm-load';
    root.setAttribute('role', 'status'); root.setAttribute('aria-live', 'polite');
    root.innerHTML = `<div class="wrap">
  <div class="art"><img alt=""></div>
  <div class="chip" hidden></div>
  <div class="panel">
    <span class="kicker"></span>
    <h1></h1>
    <p class="desc"></p>
    <div class="paws" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="載入進度">${
      Array.from({ length: 10 }, (_, i) => `<svg viewBox="0 0 26 34" aria-hidden="true">${PAW.replace('TF', i % 2 ? 'translate(1 0) rotate(12 12 12)' : 'translate(1 12) rotate(-12 12 12)')}</svg>`).join('')}</div>
    <div class="row"><b class="status"></b><span class="pct">0%</span></div>
    <div class="tip"><span class="tip-label">小提示</span><p class="tip-text"></p></div>
    <div class="btns"><button type="button" class="main">重新讀取</button><button type="button" class="ghost">回到選關</button></div>
  </div>
  <p class="ver"></p>
</div>`;
    const q = s => root.querySelector(s);
    el = { img: q('.art img'), chip: q('.chip'), kicker: q('.kicker'), h1: q('h1'), desc: q('.desc'), bar: q('.paws'),
      status: q('.status'), pct: q('.pct'), tipLabel: q('.tip-label'), tip: q('.tip-text'), ver: q('.ver') };
    paws = [...root.querySelectorAll('.paws svg')];
    el.img.addEventListener('load', () => el.img.classList.add('on'));
    q('.btns .main').addEventListener('click', () => location.reload());
    q('.btns .ghost').addEventListener('click', () => { const u = new URL(location.href); u.searchParams.set('to', 'levels'); location.href = u.toString(); });
    (document.body || document.documentElement).appendChild(root);
  }

  const pick = a => a[Math.floor(Math.random() * a.length)];

  function fill(d, isBoot) {
    cur = d;
    root.style.setProperty('--lbg', d.bg);
    if (!el.img.src.endsWith(d.img)) { el.img.classList.remove('on'); el.img.src = BASE + d.img; }
    el.img.alt = d.alt || '';
    el.chip.hidden = !d.time;
    el.chip.innerHTML = d.time === 'day' ? SUN + '白天' : d.time === 'night' ? MOON + '夜晚' : '';
    el.kicker.textContent = d.kicker || '';
    el.h1.textContent = d.title;
    el.desc.textContent = d.desc;
    el.status.textContent = d.status[0];
    el.tipLabel.textContent = d.tipLabel || '小提示';
    el.tip.textContent = pick(d.tips);
    el.ver.textContent = isBoot && ver ? 'v' + ver : '';
    root.classList.toggle('boot', isBoot);
    root.classList.remove('slow', 'out');
    clearInterval(statusTimer);
    let i = 0;
    statusTimer = setInterval(() => { if (!root.classList.contains('slow')) el.status.textContent = d.status[++i % d.status.length]; }, 2600);
  }

  function start(m) {
    mode = m; t0 = performance.now(); real = 0; shown = 0; finishing = false;
    clearTimeout(slowTimer);
    slowTimer = setTimeout(goSlow, SLOW_MS);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
  }

  function goSlow() {
    if (finishing || !root) return;
    root.classList.add('slow');
    el.h1.textContent = '阿光等得有點想睡了…';
    el.desc.textContent = '網路好像有點慢，可以再等一下，或是重新讀取看看。';
    el.kicker.textContent = '';
  }

  function tick(now) {
    const t = (now - t0) / 1000;
    const guess = 0.9 * (1 - Math.exp(-t / (mode === 'boot' ? 5 : 3)));
    let target = finishing ? 1 : Math.max(guess, Math.min(real, 0.97));
    shown += (target - shown) * (finishing ? 0.25 : 0.12);
    if (finishing && shown > 0.995) shown = 1;
    render(shown);
    if (finishing && shown >= 1) { setTimeout(hide, 250); return; }
    raf = requestAnimationFrame(tick);
  }

  let lastPct = -1;
  function render(p) {
    const pct = Math.round(p * 100);
    if (pct === lastPct) return;
    lastPct = pct;
    const done = Math.round(p * 10);
    paws.forEach((s, i) => { s.classList.toggle('done', i < done); s.classList.toggle('next', i === done && done < 10); });
    el.pct.textContent = pct + '%';
    el.bar.setAttribute('aria-valuenow', String(pct));
  }

  function finish() {
    if (!root || finishing) return;
    const wait = mode === 'level' ? Math.max(0, MIN_LEVEL_MS - (performance.now() - t0)) : 0;
    setTimeout(() => { finishing = true; clearTimeout(slowTimer); }, wait);
  }

  function hide() {
    clearInterval(statusTimer); clearTimeout(slowTimer);
    root.classList.add('out');
    mode = null;
  }

  /** 進關卡：換成這一關的畫面（關卡資料：{ room, time }） */
  function level(L) {
    if (!root) build();
    lastPct = -1;
    const key = (L && L.room || 'bed') + '-' + (L && L.time || 'night');
    const d = Object.assign({}, LEVELS[key] || LEVELS['bed-night']);
    const R = typeof SSM_ROOMS !== 'undefined' && L ? SSM_ROOMS.find(r => r.id === L.room) : null;
    if (R && R[L.time] && R[L.time].m) d.title = R[L.time].m;   // 和選關卡片上的任務名稱一致
    if (!LEVELS[key] && R) d.kicker = R.name + '・' + (L.time === 'day' ? '白天' : '夜晚');
    fill(d, false);
    start('level');
  }

  /** 跟著 Phaser 的載入進度；關卡（第一個場景）畫好就收起來 */
  function attach(game, sceneKey = 'BedroomScene') {
    const hook = () => {
      const s = game.scene.getScene(sceneKey);
      if (!s) { finish(); return; }
      s.load.on('progress', v => { real = v; });
      s.events.once('create', () => requestAnimationFrame(() => requestAnimationFrame(finish)));
    };
    // 場景要等 Phaser 'ready' 之後才會建立（isBooted 早就是 true，不能拿來判斷）
    if (game.isRunning && game.scene.getScene(sceneKey)) hook(); else game.events.once('ready', hook);
  }

  /** 開啟遊戲：素材都載完、外層畫面準備好了 */
  function bootDone() { real = 1; finish(); }

  // 一載入就蓋上開啟遊戲的讀取畫面
  build();
  fill(BOOT, true);
  start('boot');

  return { level, attach, bootDone, finish };
})();
window.SSMLoading = SSMLoading;

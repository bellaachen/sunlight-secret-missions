/* =========================================================
 * 選關卡（選完貓咪之後、進遊戲之前的 DOM 畫面）
 * - 上方切換白天／夜晚，中間是公寓 45 度平面圖，點房間選關，下方卡片按「開始」
 * - 每次打開都會出現；網址加 ?nolevel=1 可以直接進遊戲（開發用）
 * - 上次選的房間和時段存在 localStorage 'ssm_level'：{ room, time }
 * - 目前「臥室・夜晚」「臥室・白天」可以玩，其他顯示「製作中」；任務名稱皆為暫定
 * - 點擊範圍用原圖（1536×1024）座標，地圖圖檔是從 (70,150) 裁成 1396×795
 * ========================================================= */

const SSM_ROOMS = [
  { id: 'bed', name: '臥室', pts: '300,168 868,168 880,465 825,490 182,490 182,405', c: [540, 330],
    day:   { m: '偷偷曬太陽睡午覺', scene: 'BedroomScene', needs: 'ssmApplyDay' },   // 頁面有載入 src/DayMode.js 才能玩
    night: { m: '偷偷在主人腳邊睡覺', scene: 'BedroomScene' } },
  { id: 'bath', name: '浴室', pts: '882,168 1240,168 1355,400 1355,490 910,490 910,465', c: [1130, 330],
    day:   { m: '躲進洗衣籃，不被主人發現', scene: null },
    night: { m: '半夜偷喝水龍頭的水', scene: null } },
  { id: 'living', name: '客廳', pts: '200,505 815,505 815,930 85,930 85,690', c: [450, 720],
    day:   { m: '把遙控器推下桌子', scene: null },
    night: { m: '在沙發上磨爪不留痕跡', scene: null } },
  { id: 'kitchen', name: '廚房', pts: '835,505 1332,505 1452,690 1452,930 840,930', c: [1140, 720],
    day:   { m: '偷看主人煮飯，不被趕出去', scene: null },
    night: { m: '打開冰箱旁的零食櫃', scene: null } },
];
const SSM_LEVEL_KEY = 'ssm_level';
/** 這一關在目前頁面能不能玩（needs = 需要的函式，例如白天要 DayMode.js） */
const ssmPlayable = lv => !!lv.scene && (!lv.needs || typeof window[lv.needs] === 'function');

const LevelSelect = {
  /** 顯示選關畫面，玩家按「開始」後 resolve { room, time, scene } */
  run() {
    const qs = new URLSearchParams(location.search);
    if (qs.get('nolevel') === '1') return Promise.resolve({ room: 'bed', time: 'night', scene: 'BedroomScene' });
    return new Promise(resolve => this.open(resolve));
  },

  open(resolve) {
    this.injectStyle();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SSM_LEVEL_KEY) || 'null'); } catch (e) {}
    const st = {
      room: (saved && SSM_ROOMS.some(r => r.id === saved.room)) ? saved.room : 'bed',
      time: (saved && saved.time === 'day') ? 'day' : 'night',
    };
    const cat = (typeof ssmCurrentCat === 'function') ? ssmCurrentCat() : { id: 'sunlight', name: '阿光' };

    const root = document.createElement('div');
    root.id = 'lvl-overlay';
    root.innerHTML = `
      <div class="lvl-phone">
        <header class="lvl-top">
          <button type="button" class="lvl-back" data-act="cat" aria-label="回到選貓咪">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <h2 class="lvl-h">選擇關卡</h2>
          <div class="lvl-cat"><span class="lvl-ava"><img alt="" src="assets/ui/portrait_${cat.id}.png"></span><span class="lvl-cat-name"></span></div>
        </header>
        <div class="lvl-seg" role="group" aria-label="時段">
          <button type="button" data-time="day"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>白天</button>
          <button type="button" data-time="night"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>夜晚</button>
        </div>
        <div class="lvl-stage">
          <div class="lvl-map">
            <img class="lvl-img-day" src="assets/ui/level_map_day.webp" alt="白天的公寓平面圖：臥室、浴室、客廳、廚房">
            <img class="lvl-img-night" src="assets/ui/level_map_night.webp" alt="夜晚的公寓平面圖：臥室、浴室、客廳、廚房">
            <svg viewBox="70 150 1396 795" preserveAspectRatio="none"></svg>
          </div>
          <p class="lvl-hint">點房間選擇，再按開始</p>
          <section class="lvl-card" aria-live="polite">
            <div class="lvl-row"><h3 class="lvl-name"></h3><div class="lvl-stars" aria-label="尚未取得星星"></div></div>
            <p class="lvl-msn"></p>
            <p class="lvl-status"></p>
            <button type="button" class="lvl-go" data-act="start"></button>
          </section>
        </div>
        <div class="lvl-toast" role="status"></div>
      </div>`;
    document.body.appendChild(root);
    document.body.classList.add('ssm-open');

    const $ = s => root.querySelector(s);
    const svg = $('.lvl-map svg'), map = $('.lvl-map');
    $('.lvl-cat-name').textContent = cat.name;

    svg.innerHTML = SSM_ROOMS.map(r => `<polygon data-id="${r.id}" points="${r.pts}" tabindex="0" role="button" aria-label="${r.name}"></polygon>`).join('');
    SSM_ROOMS.forEach(r => {
      const p = document.createElement('div');
      p.className = 'lvl-pill'; p.dataset.id = r.id;
      p.style.left = ((r.c[0] - 70) / 1396 * 100) + '%';
      p.style.top = ((r.c[1] - 150) / 795 * 100) + '%';
      map.appendChild(p);
    });
    const star = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>`;
    $('.lvl-stars').innerHTML = star + star + star;

    const level = () => SSM_ROOMS.find(r => r.id === st.room)[st.time];

    function render() {
      const r = SSM_ROOMS.find(x => x.id === st.room), lv = r[st.time], tName = st.time === 'day' ? '白天' : '夜晚';
      root.classList.toggle('is-night', st.time === 'night');
      root.querySelectorAll('[data-time]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.time === st.time)));
      $('.lvl-img-day').setAttribute('aria-hidden', String(st.time !== 'day'));
      $('.lvl-img-night').setAttribute('aria-hidden', String(st.time === 'day'));
      svg.querySelectorAll('polygon').forEach(p => { const on = p.dataset.id === st.room; p.classList.toggle('is-sel', on); p.setAttribute('aria-pressed', String(on)); });
      map.querySelectorAll('.lvl-pill').forEach(p => {
        const x = SSM_ROOMS.find(q => q.id === p.dataset.id);
        p.classList.toggle('is-sel', x.id === st.room);
        p.textContent = x.name;
        if (!ssmPlayable(x[st.time])) { const s = document.createElement('small'); s.textContent = '製作中'; p.appendChild(s); }
      });
      $('.lvl-name').textContent = `${r.name}・${tName}`;
      $('.lvl-msn').textContent = '任務：' + lv.m;
      $('.lvl-status').textContent = ssmPlayable(lv) ? '可以遊玩' : '這一關還在製作中';
      const go = $('.lvl-go');
      go.textContent = ssmPlayable(lv) ? '開始' : '敬請期待';
      go.classList.toggle('is-soon', !ssmPlayable(lv));
    }

    let tt = null;
    function toast(t) {
      const e = $('.lvl-toast'); e.textContent = t; e.classList.add('is-on');
      clearTimeout(tt); tt = setTimeout(() => e.classList.remove('is-on'), 1600);
    }

    function pickRoom(id) { st.room = id; render(); }
    svg.addEventListener('click', e => { const p = e.target.closest('polygon'); if (p) pickRoom(p.dataset.id); });
    svg.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.id) { e.preventDefault(); pickRoom(e.target.dataset.id); }
    });
    root.addEventListener('click', e => {
      const t = e.target.closest('[data-time]');
      if (t) { st.time = t.dataset.time; render(); return; }
      const b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'cat') {
        const u = new URL(location.href); u.searchParams.set('pick', '1'); location.href = u.toString();
      } else if (b.dataset.act === 'start') {
        const lv = level();
        if (!ssmPlayable(lv)) { toast('這一關還在製作中'); return; }
        try { localStorage.setItem(SSM_LEVEL_KEY, JSON.stringify({ room: st.room, time: st.time })); } catch (e) {}
        root.remove();
        document.body.classList.remove('ssm-open');
        resolve({ room: st.room, time: st.time, scene: lv.scene });
      }
    });

    render();
  },

  /** 遊戲中右上角：「選關卡」按鈕，和「換貓・改名」排在一起 */
  addBackButton() {
    if (document.getElementById('lvl-tools')) return;
    this.injectStyle();
    const box = document.createElement('div');
    box.id = 'lvl-tools';
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'lvl-switch'; b.textContent = '選關卡';
    b.addEventListener('click', () => location.reload());
    box.appendChild(b);
    const sw = document.getElementById('ssm-switch');
    if (sw) box.appendChild(sw);
    const snd = document.getElementById('ssm-sound');
    if (snd) box.appendChild(snd);
    document.body.appendChild(box);
  },

  injectStyle() {
    if (document.getElementById('lvl-style')) return;
    const s = document.createElement('style');
    s.id = 'lvl-style';
    s.textContent = `
#lvl-overlay{--bg:#FBF4EA;--ink:#4A2F20;--soft:#8A6A55;--card:#FFFFFF;--line:#EADCCB;--seg:#EFE4D6;--btn:#6B4430;--btn-ink:#FFF8EE;--dim:rgba(60,40,25,.20);--glow:#FFD27A;
  position:fixed;inset:0;z-index:100;background:#efe5d8;display:flex;align-items:center;justify-content:center;
  font-family:"Zen Maru Gothic","Noto Sans TC",system-ui,sans-serif;color:var(--ink);-webkit-text-size-adjust:100%;transition:background .5s}
#lvl-overlay.is-night{--bg:#2E2538;--ink:#F4E9DD;--soft:#C7B4C2;--card:#3D3249;--line:#54465F;--seg:#241C2C;--btn:#E0A84F;--btn-ink:#2E2538;--dim:rgba(15,10,30,.35);--glow:#FFE09A;background:#211a29}
.lvl-phone{position:relative;width:100%;height:100%;max-width:430px;max-height:932px;background:var(--bg);overflow:hidden;display:flex;flex-direction:column;gap:14px;
  box-sizing:border-box;padding:calc(env(safe-area-inset-top,0px) + 14px) 18px calc(env(safe-area-inset-bottom,0px) + 18px);transition:background .5s,color .5s}
@media (min-width:600px){.lvl-phone{border-radius:28px;box-shadow:0 10px 40px rgba(74,47,32,.18);height:min(844px,96vh)}}
.lvl-top{display:flex;align-items:center;gap:8px}
.lvl-back{width:44px;height:44px;border:0;border-radius:22px;background:none;color:var(--ink);display:grid;place-items:center;cursor:pointer;margin-left:-8px}
.lvl-h{margin:0;flex:1;font-size:22px;font-weight:700}
.lvl-cat{display:flex;align-items:center;gap:6px;padding:3px 12px 3px 3px;border-radius:999px;background:var(--card);border:1px solid var(--line);font-size:14px;font-weight:500;max-width:46%}
.lvl-cat-name{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lvl-ava{flex:none;width:30px;height:30px;border-radius:15px;background:#FFF4E6;overflow:hidden;display:flex;align-items:flex-end;justify-content:center}
.lvl-ava img{width:26px;height:28px;object-fit:contain;object-position:center bottom}
.lvl-seg{display:flex;background:var(--seg);border-radius:999px;padding:4px;transition:background .5s}
.lvl-seg button{flex:1;height:42px;border:0;border-radius:999px;background:transparent;color:var(--soft);font:500 16px "Zen Maru Gothic","Noto Sans TC",sans-serif;
  display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;transition:background .3s,color .3s}
.lvl-seg button[aria-pressed="true"]{background:var(--card);color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.lvl-stage{flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px;min-height:0}
.lvl-map{position:relative;aspect-ratio:1396/795;margin:0 -8px;border-radius:18px;overflow:hidden;box-shadow:0 6px 18px rgba(80,50,30,.14)}
.lvl-map img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:opacity .5s;user-select:none;-webkit-user-drag:none}
.lvl-img-night{opacity:0}#lvl-overlay.is-night .lvl-img-night{opacity:1}
.lvl-map svg{position:absolute;inset:0;width:100%;height:100%}
.lvl-map polygon{fill:var(--dim);stroke:transparent;stroke-width:3;vector-effect:non-scaling-stroke;cursor:pointer;transition:fill .25s,stroke .25s;outline:none}
.lvl-map polygon.is-sel{fill:rgba(255,236,190,.10);stroke:var(--glow);animation:lvl-pulse 1.6s ease-in-out infinite}
.lvl-map polygon:focus-visible{stroke:#F2B98A}
@keyframes lvl-pulse{50%{stroke-width:5}}
.lvl-pill{position:absolute;transform:translate(-50%,-50%);font-size:12px;line-height:1;padding:5px 9px;border-radius:999px;background:rgba(255,255,255,.88);color:#4A2F20;
  pointer-events:none;white-space:nowrap;transition:transform .25s}
.lvl-pill.is-sel{background:var(--glow);transform:translate(-50%,-50%) scale(1.08)}
.lvl-pill small{font-size:10px;color:#9A7B66;margin-left:3px}
.lvl-hint{margin:0;text-align:center;font-size:13px;color:var(--soft)}
.lvl-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 16px 16px;transition:background .5s,border-color .5s}
.lvl-row{display:flex;justify-content:space-between;align-items:center;gap:10px}
.lvl-name{margin:0;font-size:19px;font-weight:700}
.lvl-stars{display:flex;gap:2px}
.lvl-stars svg{width:18px;height:18px;fill:none;stroke:#E0A84F;stroke-width:1.8;stroke-linejoin:round}
.lvl-msn{margin:6px 0 2px;font-size:15px;color:var(--soft)}
.lvl-status{margin:0 0 12px;font-size:12px;color:var(--soft)}
.lvl-go{width:100%;height:52px;border:0;border-radius:26px;background:var(--btn);color:var(--btn-ink);font:700 17px "Zen Maru Gothic","Noto Sans TC",sans-serif;cursor:pointer;transition:transform .1s}
.lvl-go:active{transform:scale(.98)}
.lvl-go.is-soon{background:var(--line);color:var(--soft)}
.lvl-back:focus-visible,.lvl-seg button:focus-visible,.lvl-go:focus-visible{outline:3px solid #F2B98A;outline-offset:2px}
.lvl-toast{position:absolute;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);transform:translate(-50%,10px);background:#4A2F20;color:#fff;font-size:13px;
  padding:8px 14px;border-radius:999px;opacity:0;pointer-events:none;transition:.25s;white-space:nowrap}
.lvl-toast.is-on{opacity:1;transform:translate(-50%,0)}
#lvl-tools{position:fixed;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:20;display:flex;gap:6px}
#lvl-tools #ssm-switch{position:static}
#lvl-switch{font:500 13px "Zen Maru Gothic","Noto Sans TC",sans-serif;padding:8px 14px;min-height:36px;border-radius:999px;border:1px solid #e6dccf;background:#fffdf9;color:#4A2F20;opacity:.9;cursor:pointer}
@media (prefers-reduced-motion:reduce){#lvl-overlay *{animation:none!important;transition:none!important}}
`;
    document.head.appendChild(s);
  },
};

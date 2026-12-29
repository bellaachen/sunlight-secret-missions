/**
 * SSMShell — dev 版的外層畫面（照「阿光的秘密任務 PRD v1.0」和 Prototype 的最新畫面）
 *
 *   開場 → 選貓咪 → 取名字 → 選關卡（日夜切換、房間卡、星星）→ 任務說明 → 遊戲（Phaser，原本的玩法）
 *   → 過關結算（5 條星星清單）／被發現 → 再玩一次或回到選關
 *   選關右上角的貓咪 → 設定（改名、裝扮、換貓、音量、帳號、恢復購買、刪除資料）
 *   遊戲中右上角 → 暫停・調整（音樂、音效、繼續、重新開始、回到選關）
 *
 * 跟 PRD 不一樣的地方（dev 版）：
 *   - 還沒有登入系統：白天、夜晚都可以直接玩；登入、購買按鈕只會提示「製作中」
 *   - 進度存在這支手機的瀏覽器（localStorage 'ssm_save_v1'）
 *   - 遊戲本身維持現在的點擊移動玩法，不換成 Prototype 的「按住前進」
 *   - 每關 6 件搗蛋任務，做滿 5 件才能去睡覺過關；星星只看整關最高警戒值（過關、90／80／70／60 以下）
 */
const SSMShell = (() => {
  const CSS = `#ssm-shell{font-family:"Zen Maru Gothic","Noto Sans TC",system-ui,sans-serif;color:var(--ink)}
#ssm-shell{--bg:#FBF4EA;--ink:#4A2F20;--soft:#7A5C48;--line:#EADCCB;--card:#fff;--btn:#6B4430;--btn-ink:#FFF8EE;--gold:#E0A84F;--glow:#FFD27A;
  --nbg:#2E2538;--nink:#F4E9DD;--nsoft:#C7B4C2;--ncard:#3D3249;--nline:#54465F}
#ssm-shell,#ssm-shell *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
#ssm-shell button,#ssm-shell input{font:inherit;color:inherit}
#ssm-shell button{cursor:pointer;touch-action:manipulation}
#ssm-shell #ssm-vp{position:fixed;inset:0;display:flex;align-items:flex-start;justify-content:center}
#ssm-shell #ssm-app{position:relative;width:390px;transform-origin:top center;overflow:hidden;background:var(--bg)}
@media (min-width:600px){#ssm-shell #ssm-app{border-radius:28px;box-shadow:0 12px 40px rgba(74,47,32,.2)}}
#ssm-shell .screen{position:absolute;inset:0;display:flex;flex-direction:column;background:var(--bg);transition:transform .32s cubic-bezier(.2,.8,.2,1),opacity .32s;will-change:transform}
#ssm-shell .screen.off-r{transform:translateX(100%);opacity:.6;pointer-events:none}
#ssm-shell .screen.off-l{transform:translateX(-30%);opacity:0;pointer-events:none}
#ssm-shell .screen.night{background:var(--nbg);color:var(--nink)}
#ssm-shell .hdr{display:flex;align-items:center;gap:6px;padding:calc(env(safe-area-inset-top,0px) + 14px) 16px 0 8px;min-height:58px}
#ssm-shell .hdr h1{margin:0;flex:1;font-size:22px;font-weight:700}
#ssm-shell .icon-btn{width:44px;height:44px;border:0;background:none;border-radius:22px;display:grid;place-items:center;color:inherit}
#ssm-shell .big{margin:0 16px;height:56px;border:0;border-radius:999px;background:var(--btn);color:var(--btn-ink);font-size:18px;font-weight:700;transition:transform .12s}
#ssm-shell .big:active,#ssm-shell .pill-btn:active,#ssm-shell .tile:active{transform:scale(.97)}
#ssm-shell .big.gold{background:var(--gold);color:#2E2538}
#ssm-shell .big.ghost{background:#F1E8DC;color:var(--ink)}
#ssm-shell .big[disabled]{opacity:.45}
#ssm-shell .row2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#ssm-shell .row2 .big{margin:0}
#ssm-shell .spacer{flex:1}
#ssm-shell .foot{margin:12px 0 calc(env(safe-area-inset-bottom,0px) + 12px);text-align:center;font-size:11px;color:#8A6A55}
#ssm-shell .night .foot{color:var(--nsoft)}
#ssm-shell .ava{position:relative;display:inline-block;border-radius:50%;background:#FFF4E6;flex:none}
#ssm-shell .ava img{width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:top;display:block}
#ssm-shell .ava .hat{position:absolute;left:50%;top:-26%;width:74%;transform:translateX(-50%);pointer-events:none}
#ssm-shell .ava .hat svg{width:100%;height:auto;display:block}
#ssm-shell .catpill{display:flex;align-items:center;gap:6px;min-height:44px;padding:3px 12px 3px 3px;border-radius:999px;border:1px solid var(--line);background:#fff;font-size:14px}
#ssm-shell .night .catpill{background:var(--ncard);border-color:var(--nline);color:var(--nink)}
#ssm-shell .toast{position:absolute;left:50%;top:calc(env(safe-area-inset-top,0px) + 70px);transform:translate(-50%,-20px);opacity:0;padding:10px 16px;border-radius:999px;background:#FBF4EA;color:#2F6B3E;font-size:14px;font-weight:700;box-shadow:0 6px 18px rgba(0,0,0,.25);transition:.3s;z-index:80;white-space:nowrap;pointer-events:none}
#ssm-shell .toast.on{opacity:1;transform:translate(-50%,0)}
#ssm-shell .scrim{position:absolute;inset:0;background:rgba(30,23,38,.5);opacity:0;pointer-events:none;transition:opacity .25s;z-index:50}
#ssm-shell .scrim.on{opacity:1;pointer-events:auto}
#ssm-shell .sheet{position:absolute;left:0;right:0;bottom:0;z-index:60;background:var(--bg);color:var(--ink);border-radius:28px 28px 0 0;padding:12px 20px calc(env(safe-area-inset-bottom,0px) + 18px);display:flex;flex-direction:column;gap:12px;transform:translateY(105%);transition:transform .32s cubic-bezier(.2,.8,.2,1);max-height:92%;overflow:auto}
#ssm-shell .sheet.on{transform:none}
#ssm-shell .sheet .grab{align-self:center;width:40px;height:5px;border-radius:3px;background:#D8C7B3}
#ssm-shell .sheet h2{margin:0;font-size:22px}
#ssm-shell .box{padding:10px 12px;border-radius:14px;background:#fff;border:1px solid var(--line);font-family:"Noto Sans TC",sans-serif;font-size:14px;line-height:1.6}
#ssm-shell .muted{color:var(--soft)}
#ssm-shell #s-title{background:#2E2538}
#ssm-shell #s-title .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#ssm-shell .logo{position:relative;margin:calc(env(safe-area-inset-top,0px) + 56px) 24px 0;padding:18px;border-radius:24px;background:rgba(251,244,234,.92);text-align:center}
#ssm-shell .logo h1{margin:0;font-size:30px}
#ssm-shell .logo p{margin:4px 0 0;font-size:13px;color:var(--soft);letter-spacing:1px}
#ssm-shell .stage{margin:16px 16px 0;border-radius:24px;background:#fff;border:1px solid var(--line);padding:16px 16px 18px;display:flex;flex-direction:column;align-items:center;gap:6px}
#ssm-shell .stage .pic{width:100%;height:clamp(180px,34vh,300px);border-radius:18px;background:#F3E6D3;display:flex;align-items:flex-end;justify-content:center;overflow:hidden}
#ssm-shell .stage .pic img{height:92%;transition:transform .25s}
#ssm-shell .stage h2{margin:6px 0 0;font-size:24px}
#ssm-shell .stage p{margin:0;font-size:14px;color:var(--soft);text-align:center;font-family:"Noto Sans TC",sans-serif;min-height:22px}
#ssm-shell .thumbs{display:flex;justify-content:space-between;margin:16px 20px 0}
#ssm-shell .thumb{display:flex;flex-direction:column;align-items:center;gap:4px;border:0;background:none;padding:0;font-size:12px;width:62px}
#ssm-shell .thumb img{width:58px;height:58px;border-radius:50%;object-fit:cover;object-position:top;background:#FFF4E6;border:2px solid var(--line)}
#ssm-shell .thumb[aria-pressed=true] img{border:3px solid var(--gold)}
#ssm-shell .thumb.locked{color:#8A6A55}
#ssm-shell .thumb.locked img{background:#EFE4D6}
#ssm-shell .namewrap{display:flex;flex-direction:column;align-items:center}
#ssm-shell .field{align-self:stretch;margin:22px 24px 0;display:flex;flex-direction:column;gap:6px}
#ssm-shell .field label{font-size:13px;color:var(--soft)}
#ssm-shell .field .in{display:flex;gap:8px}
#ssm-shell .field input{flex:1;min-width:0;height:54px;border:2px solid var(--gold);border-radius:14px;background:#fff;padding:0 14px;font-size:18px;font-family:"Noto Sans TC",sans-serif;outline:none}
#ssm-shell .field input.err{border-color:#C2513A}
#ssm-shell .field .dice{width:54px;height:54px;border:1px solid var(--line);border-radius:14px;background:#fff;display:grid;place-items:center;color:var(--btn)}
#ssm-shell .field .hint{font-size:12px;color:var(--soft)}
#ssm-shell .field .hint.err{color:#B1432D}
#ssm-shell .sub{display:flex;align-items:baseline;justify-content:space-between;margin:8px 20px 0;font-size:15px}
#ssm-shell .sub b{font-size:13px;font-weight:500}
#ssm-shell .map{position:relative;margin-top:14px;width:390px;height:222px;flex:none}
#ssm-shell .map img{position:absolute;inset:0;width:100%;height:100%;transition:opacity .45s}
#ssm-shell .map svg.rooms{position:absolute;inset:0;width:100%;height:100%}
#ssm-shell .map polygon{transition:fill .3s,stroke .3s;cursor:pointer;stroke-linejoin:round}
#ssm-shell .tip{position:absolute;left:36px;top:-8px;padding:7px 12px;border-radius:12px;background:#FFE09A;color:#2E2538;font-size:13px;font-weight:700;box-shadow:0 4px 10px rgba(0,0,0,.3);animation:ssm-bob 1.6s ease-in-out infinite}
@keyframes ssm-bob{50%{transform:translateY(-4px)}}
#ssm-shell .dn{position:absolute;right:10px;bottom:-22px;display:flex;gap:2px;padding:4px;border-radius:999px;background:#fff;border:2px solid var(--line);box-shadow:0 4px 12px rgba(80,50,30,.2);transition:.4s}
#ssm-shell .night .dn{background:#241C2C;border-color:var(--nline);box-shadow:0 4px 12px rgba(0,0,0,.35)}
#ssm-shell .dn button{position:relative;width:46px;height:38px;border:0;border-radius:999px;background:transparent;display:grid;place-items:center;color:#7A5C48;transition:.25s}
#ssm-shell .night .dn button{color:var(--nsoft)}
#ssm-shell .dn button[aria-pressed=true]{background:var(--glow);color:#6B4430}
#ssm-shell .night .dn button[aria-pressed=true]{background:var(--gold);color:#2E2538}
#ssm-shell .dn .newdot{position:absolute;top:3px;right:7px;width:9px;height:9px;border-radius:50%;background:#F06A4F}
#ssm-shell .dnnote{margin:30px 20px 0;font-size:12px;text-align:right;color:var(--soft)}
#ssm-shell .night .dnnote{color:var(--nsoft)}
#ssm-shell .rooms-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 16px 0}
#ssm-shell .tile{height:84px;border-radius:16px;text-align:left;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;border:1px solid var(--line);background:#fff;transition:transform .12s}
#ssm-shell .tile .t{font-size:16px;font-weight:700;display:flex;align-items:center;gap:5px}
#ssm-shell .tile .m{font-size:12px;color:var(--soft);font-family:"Noto Sans TC",sans-serif}
#ssm-shell .tile .st{font-size:13px;color:#C98A2B;letter-spacing:2px}
#ssm-shell .tile.sel{border:2px solid var(--gold);background:#FFF6E3}
#ssm-shell .tile.lock{background:#F1E8DC;color:#7A5C48}
#ssm-shell .night .tile{background:var(--ncard);border-color:var(--nline);color:var(--nink)}
#ssm-shell .night .tile .m{color:#D9C8D4}
#ssm-shell .night .tile .st{color:var(--glow)}
#ssm-shell .night .tile.sel{border:2px solid #FFE09A}
#ssm-shell .night .tile.lock{background:#282030;color:var(--nsoft)}
#ssm-shell #s-game{background:#1E1726;color:var(--nink)}
#ssm-shell .field-view{position:relative;height:470px;overflow:hidden;flex:none}
#ssm-shell .field-view .bgimg{position:absolute;top:0;left:-235px;height:470px;width:835px;max-width:none}
#ssm-shell .vign{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 0 0 rgba(194,81,58,0);transition:box-shadow .25s}
#ssm-shell .vign.look{box-shadow:inset 0 0 70px 18px rgba(194,81,58,.75)}
#ssm-shell .vign.stir{box-shadow:inset 0 0 50px 8px rgba(255,210,122,.6)}
#ssm-shell .owner{position:absolute;transform:translate(-50%,-100%);padding:6px 10px;border-radius:14px;background:rgba(251,244,234,.95);color:#4A2F20;font-size:13px;font-weight:700;white-space:nowrap;display:flex;align-items:center;gap:5px;transition:.2s}
#ssm-shell .owner.look{background:#C2513A;color:#fff;transform:translate(-50%,-100%) scale(1.12)}
#ssm-shell .owner.stir{background:#FFE09A}
#ssm-shell .cat{position:absolute;width:62px;height:62px;transform:translate(-50%,-80%);transition:filter .2s}
#ssm-shell .cat .ava{width:62px;height:62px;border:3px solid #FFD27A;box-shadow:0 4px 10px rgba(0,0,0,.35)}
#ssm-shell .cat.moving .ava{animation:ssm-walk .32s ease-in-out infinite}
@keyframes ssm-walk{50%{transform:translateY(-5px) rotate(-3deg)}}
#ssm-shell .goal{position:absolute;width:54px;height:24px;border-radius:50%;border:2px dashed #FFE09A;transform:translate(-50%,-50%);animation:ssm-pulse 1.4s ease-in-out infinite}
@keyframes ssm-pulse{50%{transform:translate(-50%,-50%) scale(1.15);opacity:.6}}
#ssm-shell .ghud{position:absolute;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);display:flex;gap:8px;align-items:flex-start}
#ssm-shell .ghud .msn{flex:1;padding:9px 12px;border-radius:16px;background:rgba(46,37,56,.9);display:flex;flex-direction:column;gap:6px;font-size:13px}
#ssm-shell .meter{display:flex;align-items:center;gap:8px;font-size:12px;color:#D9C8D4}
#ssm-shell .meter .bar{flex:1;height:9px;border-radius:5px;background:#54465F;overflow:hidden;position:relative}
#ssm-shell .meter .fill{position:absolute;left:0;top:0;bottom:0;width:0;background:#E0A84F;transition:width .1s,background .3s}
#ssm-shell .meter .mark{position:absolute;top:-2px;bottom:-2px;width:2px;background:#FBF4EA;opacity:.7;left:60%}
#ssm-shell .ghud .icon-btn{background:rgba(46,37,56,.9);color:var(--nink);width:46px;height:46px}
#ssm-shell .controls{flex:1;display:flex;flex-direction:column;gap:10px;padding:14px 16px 0}
#ssm-shell .prog{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--nsoft)}
#ssm-shell .prog .bar{flex:1;height:7px;border-radius:4px;background:#3D3249;overflow:hidden}
#ssm-shell .prog .fill{display:block;height:100%;width:0;background:#9ED0A2}
#ssm-shell .hold{height:88px;border:0;border-radius:24px;background:var(--gold);color:#2E2538;font-size:19px;font-weight:700;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;user-select:none;-webkit-user-select:none;touch-action:none;transition:transform .1s,background .2s}
#ssm-shell .hold small{font-size:12px;font-weight:500;opacity:.75}
#ssm-shell .hold.on{transform:scale(.97);background:#F2C46F}
#ssm-shell .bonus{height:50px;border:2px dashed #FFE09A;border-radius:16px;background:transparent;color:#FFE09A;font-size:15px;font-weight:700;transition:.2s}
#ssm-shell .bonus[disabled]{opacity:.35;border-style:solid}
#ssm-shell .bonus.done{border-style:solid;background:#3D3249}
#ssm-shell .ginfo{font-size:12px;color:var(--nsoft);text-align:center;font-family:"Noto Sans TC",sans-serif;min-height:18px}
#ssm-shell .res{position:absolute;inset:0;z-index:40;background:rgba(30,23,38,.7);display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;pointer-events:none;transition:.3s}
#ssm-shell .res.on{opacity:1;pointer-events:auto}
#ssm-shell .res .card{width:100%;padding:22px 20px;border-radius:26px;background:var(--bg);color:var(--ink);display:flex;flex-direction:column;align-items:center;gap:10px;transform:scale(.9);transition:.35s cubic-bezier(.2,1.4,.4,1)}
#ssm-shell .res.on .card{transform:none}
#ssm-shell .res h2{margin:0;font-size:26px}
#ssm-shell .stars{font-size:34px;letter-spacing:6px;color:#D9902F}
#ssm-shell .stars span{display:inline-block;opacity:.25;transform:scale(.6);transition:.3s}
#ssm-shell .stars span.on{opacity:1;transform:none}
#ssm-shell .list{margin:0 16px;border-radius:16px;background:#fff;border:1px solid var(--line);font-family:"Noto Sans TC",sans-serif;font-size:15px;overflow:hidden}
#ssm-shell .list .li{display:flex;align-items:center;gap:10px;min-height:50px;padding:0 14px;border:0;border-bottom:1px solid #F1E8DC;background:none;width:100%;text-align:left}
#ssm-shell .list .li:last-child{border-bottom:0}
#ssm-shell .list .li.red{color:#A2462E}
#ssm-shell .sect{margin:16px 24px 6px;font-size:13px;color:var(--soft)}
#ssm-shell .slider{display:flex;align-items:center;gap:10px;width:100%}
#ssm-shell .slider span{width:64px}
#ssm-shell input[type=range]{flex:1;accent-color:#C98A2B;height:28px}
#ssm-shell .dstage{position:relative;margin:10px 16px 0;height:clamp(200px,30vh,260px);border-radius:24px;background:#F3E6D3;display:flex;align-items:flex-end;justify-content:center;overflow:hidden;flex:none}
#ssm-shell .dstage .ava{width:190px;height:190px;margin-bottom:14px;background:transparent}
#ssm-shell .dstage .ava img{border-radius:0;object-fit:contain;object-position:bottom}
#ssm-shell .dstage .ava .hat{top:-14%;width:58%}
#ssm-shell .items{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 16px 0}
#ssm-shell .item{height:104px;border:1px solid var(--line);border-radius:14px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-family:"Noto Sans TC",sans-serif;font-size:13px;padding:0}
#ssm-shell .item svg{width:46px;height:34px}
#ssm-shell .item .s{font-size:11px;color:var(--soft)}
#ssm-shell .item.lock{background:#F1E8DC}
#ssm-shell .item[aria-pressed=true]{border:2px solid var(--gold);background:#FFF6E3}
#ssm-shell .seg{display:flex;margin:14px 16px 0;padding:4px;border-radius:999px;background:#EFE4D6}
#ssm-shell .seg button{flex:1;height:38px;border:0;border-radius:999px;background:transparent;color:var(--soft);font-size:14px}
#ssm-shell .seg button[aria-pressed=true]{background:#fff;color:var(--ink);font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.12)}
#ssm-shell .seg button[disabled]{opacity:.45}
#ssm-shell .clist{display:flex;flex-direction:column;gap:10px;margin:14px 16px 0}
#ssm-shell .citem{display:flex;align-items:center;gap:12px;height:74px;padding:0 14px;border:1px solid var(--line);border-radius:16px;background:#fff;text-align:left}
#ssm-shell .citem[aria-pressed=true]{border:2px solid var(--gold);background:#FFF6E3}
#ssm-shell .citem .ava{width:50px;height:50px}
#ssm-shell .citem .n{font-size:17px;font-weight:700}
#ssm-shell .citem .p{font-size:12px;color:var(--soft)}
#ssm-shell .badge{font-size:12px;padding:3px 8px;border-radius:999px;background:#F1E8DC}
#ssm-shell .sys{height:240px;border-radius:18px;border:2px dashed #B8AA9C;background:#F1ECE6;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#5E544C;text-align:center;font-family:"Noto Sans TC",sans-serif}
#ssm-shell .unl-map{width:330px;height:200px;border-radius:22px;overflow:hidden;border:4px solid var(--glow);flex:none;position:relative}
#ssm-shell .unl-map img{position:absolute;width:760px;height:433px;left:-110px;top:-40px}
#ssm-shell .dbg{position:absolute;right:6px;bottom:calc(env(safe-area-inset-bottom,0px) + 4px);z-index:45;display:flex;gap:4px}
#ssm-shell .dbg button{font-size:11px;padding:4px 8px;border-radius:999px;border:1px solid rgba(120,90,70,.3);background:rgba(255,255,255,.75);color:#6B5141}
#ssm-shell .tune{display:grid;grid-template-columns:1fr 92px;gap:6px 10px;align-items:center;font-family:"Noto Sans TC",sans-serif;font-size:14px}
#ssm-shell .tune h3{grid-column:1/-1;margin:8px 0 0;font-size:14px;color:#C98A2B}
#ssm-shell .tune input{height:40px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font-size:16px;text-align:right;background:#fff;width:100%}
#ssm-shell .live{font-size:12px;color:var(--soft);text-align:center}
@media (prefers-reduced-motion:reduce){#ssm-shell *{animation:none!important;transition-duration:.01s!important}}
#ssm-shell{position:fixed;inset:0;z-index:100}
#ssm-shell.ingame{pointer-events:none;background:transparent}
#ssm-shell.ingame #ssm-app{background:transparent;box-shadow:none}
#ssm-shell.ingame .screen{display:none}
#ssm-shell .sheet,#ssm-shell .scrim,#ssm-shell .res,#ssm-shell .toast{pointer-events:auto}
#ssm-shell .scrim:not(.on),#ssm-shell .res:not(.on),#ssm-shell .toast:not(.on),#ssm-shell .sheet:not(.on){pointer-events:none}
#ssm-shell.wide.ingame .sheet:not(.on){visibility:hidden}
#ssm-pause{position:fixed;right:calc(env(safe-area-inset-right,0px) + 10px);top:calc(env(safe-area-inset-top,0px) + 10px);z-index:99;width:46px;height:46px;border-radius:23px;border:0;background:rgba(46,37,56,.9);color:#F4E9DD;display:none;place-items:center;cursor:pointer}
body.ssm-ingame #ssm-pause{display:grid}
body.ssm-shell-open{overflow:hidden}
#ssm-shell.wide:not(.ingame){background:#EFE6DA}
#ssm-shell.wide #ssm-app{border-radius:32px;box-shadow:0 16px 48px rgba(74,47,32,.22)}
#ssm-shell.wide.ingame #ssm-app{border-radius:0;box-shadow:none}
#ssm-shell.wide.ingame .sheet{left:50%;right:auto;bottom:50%;width:420px;transform:translate(-50%,calc(50% + 40px));opacity:0;border-radius:28px;transition:transform .28s cubic-bezier(.2,.8,.2,1),opacity .2s;max-height:90%}
#ssm-shell.wide.ingame .sheet.on{transform:translate(-50%,50%);opacity:1}
#ssm-shell.wide.ingame .sheet .grab{display:none}
#ssm-shell.wide.ingame .res .card{max-width:420px}
#ssm-shell .ckb.on{background:#D9902F!important;color:#fff!important;border:0!important}
#ssm-shell .ava .hat.im{left:60.8%;top:-46.2%;width:93.4%;transform:translateX(-50%) rotate(-7deg)}
#ssm-shell .ava .hat.pt{left:0;top:-34.06%;width:100%;transform:none}
#ssm-shell .dstage .ava .hat.pt{left:7.17%;top:-29.17%;width:85.65%}
#ssm-shell .ava .hat.pt img,#ssm-shell .ava .hat.im img{width:100%;height:auto;border-radius:0;object-fit:contain;object-position:center;display:block}
#ssm-shell .dstage .ava{width:140px;height:140px;margin-bottom:10px}
#ssm-shell .dstage .ava .hat.im{left:59.3%;top:-39.6%;width:80%}
#ssm-shell .item img{width:58px;height:46px;object-fit:contain}`;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const BACK = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
  const LOCK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const SUN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const MOON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const TUNE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';

  /* ---------- 資料 ---------- */
  // 可以選的貓（2026-12-08 搬進來：之前放在舊的 src/CatSelect.js，正式版從 v0.5.0 起沒有載入那支程式，只剩阿光）
  const CAT_LIST = [
    { id: 'sunlight', title: '阿光', desc: '棕色虎斑，身上有條紋也有圓點。好奇心滿滿。' },
    { id: 'orange',   title: '小橘', desc: '橘色虎斑。聽到零食袋的聲音就會出現。' },
    { id: 'tuxedo',   title: 'Oreo', desc: '黑白賓士，像穿著燕尾服的小紳士。' },
    { id: 'calico',   title: '花花', desc: '三花貓，有一點小脾氣，但很會撒嬌。' },
  ];
  const CATS = CAT_LIST.map(c => ({ ...c }))
    .concat([{ id: 'locked', title: '等待解鎖', desc: '還在路上的貓咪，之後的更新會登場。', locked: true }]);
  const pic = id => `assets/ui/portrait_${id}.png`;
  const RANDOM_NAMES = ['麻糬', '布丁', '小米', '芝麻', '湯圓', '豆花', '可可', '奶茶', '飯糰', '球球', '拿鐵', '咪咪'];
  const HATS = {
    none:  { name: '不戴', svg: '<svg viewBox="0 0 48 36" aria-hidden="true"><circle cx="24" cy="18" r="13" fill="none" stroke="#B59A86" stroke-width="2.5"/><path d="M15 9l18 18" stroke="#B59A86" stroke-width="2.5"/></svg>' },
    straw: { name: '小草帽', how: '夜晚加分任務', svg: '<svg viewBox="0 0 48 36" aria-hidden="true"><ellipse cx="24" cy="27" rx="22" ry="6" fill="#E9C77B" stroke="#B88A3A" stroke-width="1.5"/><path d="M12 26c0-12 6-18 12-18s12 6 12 18z" fill="#F2D592" stroke="#B88A3A" stroke-width="1.5"/><path d="M12.5 22h23" stroke="#C2513A" stroke-width="3"/></svg>' },
    beanie:{ name: '毛線帽', how: '白天加分任務', svg: '<svg viewBox="0 0 48 36" aria-hidden="true"><circle cx="24" cy="6" r="4.5" fill="#F4E9DD" stroke="#9E7F6A" stroke-width="1.3"/><path d="M8 29c0-13 7-20 16-20s16 7 16 20z" fill="#8FB7A0" stroke="#55806A" stroke-width="1.5"/><rect x="6" y="26" width="36" height="8" rx="3" fill="#6E9A82" stroke="#55806A" stroke-width="1.5"/></svg>' },
    beret: { name: '貝雷帽', price: '[價格]', svg: '<svg viewBox="0 0 48 36" aria-hidden="true"><path d="M23 6l2-4" stroke="#3E4A66" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="24" cy="20" rx="21" ry="11" fill="#5B6E8C" stroke="#3E4A66" stroke-width="1.5"/><path d="M8 26c5 4 27 4 32 0" fill="none" stroke="#3E4A66" stroke-width="2"/></svg>' },
    // GPT 畫的帽子（assets/hats/，512×512 透明，帽緣寬 300、底邊 y=400、置中）；貓頭像是歪著頭往右上看，戴的時候逆時針轉 7 度
    // fit: 'pt' ＝ GPT 直接畫「阿光戴著帽子」再切出來的版本：圖跟頭像同寬（411），頭像的頂端在圖的 y=140（戴好的樣子，不用再轉角度）
    bunny: { name: '兔耳朵帽', price: '[價格]', img: 'assets/hats/hat_bunny.webp', fit: 'pt' },
    cow:   { name: '乳牛帽', price: '[價格]', img: 'assets/hats/hat_cow.webp' },
    lubu:  { name: '武將頭冠', price: '[價格]', img: 'assets/hats/hat_lubu.webp' },
    shark: { name: '鯊魚帽', price: '[價格]', img: 'assets/hats/hat_shark.webp' },
    crown: { name: '皇冠', price: '[價格]', svg: '<svg viewBox="0 0 48 36" aria-hidden="true"><path d="M6 30L4 8l11 10 9-14 9 14 11-10-2 22z" fill="#F2C24F" stroke="#B88A1E" stroke-width="1.5" stroke-linejoin="round"/><circle cx="24" cy="21" r="3" fill="#E86A5A"/><circle cx="13" cy="24" r="2" fill="#6FA8DC"/><circle cx="35" cy="24" r="2" fill="#6FA8DC"/></svg>' },
  };
  const LEVELS = {
    'bed-night': { name: '臥室・夜晚', time: 'night', main: '偷偷在主人腳邊睡覺', who: '主人在床上睡覺',
      bonus: '跳上書桌推倒小貓檯燈', reward: 'straw', nap: '在主人腳邊睡著',
      tasks: ['推倒床頭的水杯', '闔上筆電', '推倒小貓檯燈', '把小魚撥出去', '把毛線球撥出去', '把逗貓棒撥出去'],
      tip: '主人翻身、偷看的時候先別動，等她睡熟再走。' },
    'bed-day':   { name: '臥室・白天', time: 'day', main: '偷偷曬太陽睡午覺', who: '主人在書桌前工作',
      bonus: '把書桌上的筆筒推下去', reward: 'beanie', nap: '找個舒服的地方睡午覺',
      tasks: ['把筆筒撥下去', '把小貓檯燈撥下去', '把玩具叼到床上', '把衛生紙全部抽出來', '踩主人的鍵盤', '躺在主人的鍵盤上', '把電腦闔起來'],
      tip: '主人轉頭看過來的時候先別動，等她回去工作再走。' },
  };
  LEVELS['bath-night'] = { name: '浴室・夜晚', time: 'night', room: 'bath', main: '在浴室踏墊上睡著', who: '主人睡前坐在馬桶上滑手機',
    bonus: '', reward: 'straw', nap: '在浴室踏墊上睡著',
    tasks: ['把捲筒衛生紙撥下來', '打開洗手台的水龍頭', '把牙刷撥進洗手台', '把小鴨子撈出來', '把浴巾扯下來', '用超大貓砂盆上廁所'],
    tip: '主人笑出來、或水龍頭開著的時候，聲音會被蓋過去，那時候搗蛋最安全。' };
  LEVELS['bath-day'] = { name: '浴室・白天', time: 'day', room: 'bath', main: '在浴室踏墊上睡著', who: '主人早上站在洗手台前刷牙',
    bonus: '', reward: 'straw', nap: '在浴室踏墊上睡著',
    tasks: ['把捲筒衛生紙撥下來', '把漱口杯撥到地上', '撲主人的腳跟', '在空浴缸裡打滾', '把盆栽撥下來', '把浴巾扯下來', '用超大貓砂盆上廁所'],
    tip: '主人照鏡子的時候，鏡子照得到的地板會亮起來，先躲到外面；她彎腰漱口時最安全。' };
  const ROOMS = [
    { id: 'bed', name: '臥室', night: 'bed-night', day: 'bed-day' },
    { id: 'bath', name: '浴室', night: 'bath-night', day: 'bath-day' }, { id: 'living', name: '客廳' }, { id: 'kitchen', name: '廚房' },
  ];
  const TOTAL = 8;
  const CONDS = [
    { t: '過關', ok: g => true },
    { t: '最高警戒值 90 以下', ok: g => g.peak <= 90 },
    { t: '最高警戒值 80 以下', ok: g => g.peak <= 80 },
    { t: '最高警戒值 70 以下', ok: g => g.peak <= 70 },
    { t: '最高警戒值 60 以下', ok: g => g.peak <= 60 },
  ];
  const BAD = ['笨蛋', '白癡', '幹'];

  const KEY = 'ssm_save_v1';
  const fresh = () => ({ cat: null, cats: {}, owned: { none: true }, time: 'night', room: 'bed' });
  let S = fresh();
  function load() {
    try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); if (v && v.cats) S = Object.assign(fresh(), v); } catch (e) {}
    if (!S.cat) {                       // 舊的選貓存檔（ssm_cat）帶過來
      try {
        const o = JSON.parse(localStorage.getItem('ssm_cat') || 'null');
        if (o && o.id && CATS.some(c => c.id === o.id && !c.locked)) { S.cat = o.id; S.cats[o.id] = { name: o.name || o.id, stars: {}, hat: 'none' }; }
      } catch (e) {}
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    const c = cur();                    // 遊戲本身讀 ssm_cat（CatSelect.js）
    if (c) try { localStorage.setItem('ssm_cat', JSON.stringify({ id: S.cat, name: c.name })); } catch (e) {}
  }
  const cur = () => S.cats[S.cat];
  const starsOf = c => Object.values((c && c.stars) || {}).reduce((a, b) => a + b, 0);
  const clearedOf = c => Object.values((c && c.stars) || {}).filter(v => v > 0).length;
  const starStr = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  const hatArt = h => h.img ? `<img src="${h.img}" alt="">` : h.svg;
  const avaHTML = (id, hat) => {
    const h = hat && hat !== 'none' && HATS[hat];
    return `<img src="${pic(id)}" alt="">${h ? `<span class="hat${h.fit === 'pt' ? ' pt' : h.img ? ' im' : ''}">${hatArt(h)}</span>` : ''}`;
  };
  const A = () => window.SSMAudio;
  const meow = id => { if (A() && id && id !== 'locked') A().sfx('meow_' + id); };
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
  function validName(v) {
    v = v.trim();
    if (!v) return '名字不能是空白';
    if ([...v].length > 8) return '最多 8 個字';
    if (BAD.some(b => v.includes(b))) return '換一個可愛一點的名字吧';
    return '';
  }

  /* ---------- 畫面 ---------- */
  const HTML = `
<div id="ssm-vp"><div id="ssm-app">
<section class="screen" id="s-title" data-s="title">
  <img class="bg" src="assets/ui/title_keyart.jpg" alt="深夜的臥室，阿光從棉被裡探出頭">
  <div class="logo"><h1>阿光的秘密任務</h1><p>SunLight'S Secret Missions</p></div>
  <div class="spacer"></div>
  <div style="position:relative;display:flex;flex-direction:column;gap:6px;margin-bottom:calc(env(safe-area-inset-bottom,0px) + 28px)">
    <button class="big gold" data-go="start" style="height:58px;font-size:20px;box-shadow:0 6px 16px rgba(0,0,0,.3)">開始遊戲</button>
    <button class="icon-btn" data-act="login" style="width:auto;align-self:center;padding:0 16px;color:#FFF4E6;font-size:14px;text-decoration:underline;text-underline-offset:4px">已經有帳號？登入</button>
  </div>
</section>
<section class="screen off-r" id="s-cats" data-s="cats">
  <div class="hdr"><button class="icon-btn" data-back aria-label="返回">${BACK}</button><h1>選一隻貓咪</h1></div>
  <p style="margin:2px 24px 0;font-size:14px;color:var(--soft)">牠會陪你完成所有秘密任務</p>
  <div class="stage"><div class="pic"><img id="cat-big" alt=""></div><h2 id="cat-title"></h2><p id="cat-desc"></p></div>
  <div class="thumbs" id="thumbs" role="group" aria-label="貓咪"></div>
  <div class="spacer"></div>
  <button class="big" data-act="pick-cat" id="pick-cat" style="margin-bottom:calc(env(safe-area-inset-bottom,0px) + 24px)">就是牠了！</button>
</section>
<section class="screen off-r" id="s-name" data-s="name">
  <div class="hdr"><button class="icon-btn" data-back aria-label="返回">${BACK}</button><h1></h1></div>
  <div class="namewrap">
    <span class="ava" id="name-ava" style="width:150px;height:150px;border:4px solid var(--glow);margin-top:10px"></span>
    <h2 style="margin:20px 0 0;font-size:24px">要叫牠什麼名字？</h2>
    <p style="margin:6px 0 0;font-size:14px;color:var(--soft)">取好名字，任務裡都會這樣叫牠</p>
  </div>
  <div class="field">
    <label for="name-in">貓咪的名字</label>
    <div class="in"><input id="name-in" maxlength="12" autocomplete="off"><button class="dice" data-act="dice" aria-label="隨機取名"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg></button></div>
    <span class="hint" id="name-hint">最多 8 個字・之後可以在設定裡再改</span>
  </div>
  <div class="spacer"></div>
  <button class="big" data-act="save-name" style="margin-bottom:calc(env(safe-area-inset-bottom,0px) + 24px)">就叫這個名字</button>
</section>
<section class="screen off-r night" id="s-levels" data-s="levels">
  <div class="hdr"><button class="icon-btn" data-act="to-title" aria-label="回到開場">${BACK}</button><h1>選擇關卡</h1>
    <button class="catpill" data-go="settings" aria-label="設定"><span class="ava" id="pill-ava" style="width:36px;height:36px"></span><span id="pill-name"></span></button></div>
  <div class="sub"><span id="lv-q"></span><b id="lv-prog" style="color:#C98A2B"></b></div>
  <div class="map">
    <img id="map-day" src="assets/ui/level_map_day.webp" alt="白天的公寓平面圖" style="opacity:0">
    <img id="map-night" src="assets/ui/level_map_night.webp" alt="夜晚的公寓平面圖">
    <svg class="rooms" viewBox="70 150 1396 795" preserveAspectRatio="none" aria-hidden="true">
      <polygon data-r="bath" stroke-width="12" points="882,168 1240,168 1355,400 1355,490 910,490 910,465"/>
      <polygon data-r="living" stroke-width="12" points="200,505 815,505 815,930 85,930 85,690"/>
      <polygon data-r="kitchen" stroke-width="12" points="835,505 1332,505 1452,690 1452,930 840,930"/>
      <polygon data-r="bed" points="300,168 868,168 880,465 825,490 182,490 182,405" stroke-width="12"/>
    </svg>
    <span class="tip" id="lv-tip"></span>
    <div class="dn" role="group" aria-label="時段">
      <button data-time="day" aria-label="白天" aria-pressed="false">${SUN}</button>
      <button data-time="night" aria-label="夜晚" aria-pressed="true">${MOON}</button>
    </div>
  </div>
  <p class="dnnote" id="dn-note"></p>
  <div class="rooms-grid" id="rooms"></div>
  <div class="spacer"></div>
  <button class="big gold" data-act="go-level" style="margin-bottom:calc(env(safe-area-inset-bottom,0px) + 24px)">出發！</button>
</section>
<section class="screen off-r" id="s-settings" data-s="settings" style="overflow:auto">
  <div class="hdr"><button class="icon-btn" data-back aria-label="返回">${BACK}</button><h1>設定</h1></div>
  <section style="margin:8px 16px 0;padding:16px;border-radius:20px;background:#fff;border:1px solid var(--line);display:flex;flex-direction:column;gap:14px;flex:none">
    <div style="display:flex;align-items:center;gap:14px">
      <span class="ava" id="set-ava" style="width:84px;height:84px;border:3px solid var(--glow)"></span>
      <div style="flex:1;display:flex;flex-direction:column;gap:2px">
        <button data-act="rename" style="display:flex;align-items:center;gap:6px;min-height:44px;border:0;background:none;padding:0;font-size:24px;font-weight:700"><span id="set-name"></span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7A5C48" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg></button>
        <span id="set-sub" style="font-size:13px;color:var(--soft);font-family:'Noto Sans TC',sans-serif"></span>
      </div>
    </div>
    <div class="row2"><button class="big" data-go="dress" style="height:46px;font-size:15px">裝扮</button><button class="big ghost" data-go="catswitch" style="height:46px;font-size:15px">換一隻貓</button></div>
  </section>
  <p class="sect">帳號</p>
  <div class="list"><button class="li" data-act="login"><span style="flex:1">訪客</span><span style="font-size:13px;color:#B1432D">登入保存進度 ›</span></button></div>
  <p class="sect">聲音</p>
  <div class="list">
    <div class="li"><label class="slider"><span>背景音樂</span><input type="range" min="0" max="100" data-vol="music"></label></div>
    <div class="li"><label class="slider"><span>音效</span><input type="range" min="0" max="100" data-vol="sfx"></label></div>
  </div>
  <p class="sect">其他</p>
  <div class="list"><button class="li" data-act="restore">恢復購買</button><button class="li red" data-act="delete">刪除帳號</button></div>
  <div style="height:calc(env(safe-area-inset-bottom,0px) + 24px);flex:none"></div>
</section>
<section class="screen off-r" id="s-dress" data-s="dress">
  <div class="hdr"><button class="icon-btn" data-back aria-label="返回">${BACK}</button><h1 id="dress-h"></h1></div>
  <div class="dstage"><span class="ava" id="dress-ava"></span></div>
  <div class="seg" role="group" aria-label="裝扮種類"><button aria-pressed="true">帽子</button><button disabled>項圈</button><button disabled>衣服</button><button disabled>眼鏡</button></div>
  <div class="items" id="items"></div>
  <div class="spacer"></div>
  <button class="big" data-act="save-dress" style="margin-bottom:calc(env(safe-area-inset-bottom,0px) + 24px)">儲存裝扮</button>
</section>
<section class="screen off-r" id="s-catswitch" data-s="catswitch">
  <div class="hdr"><button class="icon-btn" data-back aria-label="返回">${BACK}</button><h1>換一隻貓</h1></div>
  <p class="box" style="margin:6px 16px 0;background:#F1E8DC;border:0;font-size:13px;color:#6B5141">每隻貓的星星分開算，換貓要從第一關重新挑戰。已經解鎖的房間大家共用，道具每隻貓都能穿。</p>
  <div class="clist" id="clist"></div>
  <div class="spacer"></div>
  <button class="big" data-act="switch-cat" id="switch-btn" style="margin-bottom:calc(env(safe-area-inset-bottom,0px) + 24px)">換成這隻</button>
</section>
<div class="res" id="ssm-res"><div class="card" id="ssm-card"></div></div>
<div class="scrim" id="ssm-scrim"></div>
<div class="sheet" id="ssm-sheet" role="dialog" aria-modal="true"></div>
<div class="toast" id="ssm-toast" role="status"></div>
</div></div>`;

  let root, app, resolveRun = null, mode = 'shell';
  let pickedCat = 'sunlight', namingFor = null, tryHat = null, switchPick = null;
  let stack = ['title'];

  function fit() {
    if (!app) return;
    const w = innerWidth, h = innerHeight;
    const wide = w >= 600 && w > h * 0.8;          // 桌機：外層畫面是一支置中的「手機」，上下留白，後面的網頁蓋掉
    root.classList.toggle('wide', wide);
    if (mode === 'game') {                           // 遊戲中：外層只剩暫停、結算、提示 → 蓋滿整個視窗，卡片置中
      const s = Math.min(1.25, Math.max(0.8, Math.min(w / 390, h / 700)));
      app.style.width = (w / s) + 'px'; app.style.height = (h / s) + 'px';
      app.style.transform = `scale(${s})`; app.style.marginTop = '0px';
      return;
    }
    app.style.width = '';
    if (wide) {
      const pad = 24, s = Math.min(1.25, (h - pad * 2) / 780, w / 430);
      app.style.height = '780px'; app.style.transform = `scale(${s})`;
      app.style.marginTop = Math.max(0, (h - 780 * s) / 2) + 'px';
      return;
    }
    const s = Math.min(w / 390, h / 700, 1.25);
    const H = Math.max(700, Math.min(h / s, 932));
    app.style.height = H + 'px'; app.style.transform = `scale(${s})`;
    app.style.marginTop = Math.max(0, (h - H * s) / 2) + 'px';
  }

  function show(id, { back = false } = {}) {
    const from = stack[stack.length - 1];
    if (from === id) { render(id); return; }
    const fe = $(`[data-s="${from}"]`, root), te = $(`[data-s="${id}"]`, root);
    render(id);
    te.style.transition = 'none';
    te.classList.remove('off-r', 'off-l'); te.classList.add(back ? 'off-l' : 'off-r');
    te.offsetWidth; te.style.transition = '';
    te.classList.remove('off-r', 'off-l');
    if (fe) fe.classList.add(back ? 'off-r' : 'off-l');
    if (back) stack.pop(); else stack.push(id);
    if (back && stack[stack.length - 1] !== id) { stack = stack.filter(x => x !== id); stack.push(id); }
  }
  function jump(id, base) {          // 直接換到某個畫面（不播返回動畫的堆疊重設）
    $$('.screen', root).forEach(s => { s.classList.add('off-r'); s.classList.remove('off-l'); });
    render(id); $(`[data-s="${id}"]`, root).classList.remove('off-r');
    stack = base || [id];
  }
  function goBack() { if (stack.length < 2) return; show(stack[stack.length - 2], { back: true }); }

  let tt = null;
  function toast(t) { const e = $('#ssm-toast', root); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1900); }
  let sheetClose = null;
  function openSheet(html, onClose) {
    const sh = $('#ssm-sheet', root); sh.innerHTML = '<span class="grab"></span>' + html;
    $('#ssm-scrim', root).classList.add('on'); sh.classList.add('on'); sheetClose = onClose || null;
  }
  function closeSheet(silent) {
    $('#ssm-scrim', root).classList.remove('on'); $('#ssm-sheet', root).classList.remove('on');
    const f = sheetClose; sheetClose = null; if (f && !silent) f();
  }

  function render(id) {
    if (id === 'cats') renderCats();
    if (id === 'name') renderName();
    if (id === 'levels') renderLevels();
    if (id === 'settings') renderSettings();
    if (id === 'dress') renderDress();
    if (id === 'catswitch') renderSwitch();
  }
  function renderCats() {
    const c = CATS.find(x => x.id === pickedCat);
    const big = $('#cat-big', root); big.src = pic(c.id); big.style.transform = 'scale(.94)'; requestAnimationFrame(() => big.style.transform = '');
    $('#cat-title', root).textContent = c.title; $('#cat-desc', root).textContent = c.desc;
    $('#thumbs', root).innerHTML = CATS.map(x => `<button class="thumb${x.locked ? ' locked' : ''}" data-cat="${x.id}" aria-pressed="${x.id === pickedCat}"><img src="${pic(x.id)}" alt="">${x.title}</button>`).join('');
    const b = $('#pick-cat', root); b.disabled = !!c.locked; b.textContent = c.locked ? '還沒開放' : '就是牠了！';
  }
  function renderName() {
    const c = CATS.find(x => x.id === namingFor);
    $('#s-name .hdr h1', root).textContent = '幫' + c.title + '取名字';
    $('#name-ava', root).innerHTML = avaHTML(c.id);
    const inp = $('#name-in', root); inp.value = (S.cats[c.id] && S.cats[c.id].name) || c.title; inp.classList.remove('err');
    const h = $('#name-hint', root); h.classList.remove('err'); h.textContent = '最多 8 個字・之後可以在設定裡再改';
  }
  function renderLevels() {
    const c = cur(), night = S.time === 'night';
    $('#s-levels', root).classList.toggle('night', night);
    $('#pill-ava', root).innerHTML = avaHTML(S.cat, c.hat); $('#pill-name', root).textContent = c.name;
    $('#lv-q', root).textContent = night ? '今晚要去哪個房間搗蛋？' : '今天要去哪個房間搗蛋？';
    $('#lv-prog', root).textContent = `已過 ${clearedOf(c)} / ${TOTAL} 關・★ ${starsOf(c)}`;
    $('#map-day', root).style.opacity = night ? 0 : 1; $('#map-night', root).style.opacity = night ? 1 : 0;
    const dim = night ? 'rgba(15,10,30,.55)' : 'rgba(60,40,25,.45)';
    $$('#s-levels polygon', root).forEach(p => {
      const open = (ROOMS.find(r => r.id === p.dataset.r) || {})[S.time];
      p.setAttribute('fill', open ? 'rgba(255,236,190,.1)' : dim);
      p.setAttribute('stroke', p.dataset.r === S.room ? (night ? '#FFE09A' : '#FFC24D') : 'transparent');
    });
    $$('[data-time]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.time === S.time)));
    $('#dn-note', root).textContent = window.SSM_PUBLIC ? '' : '開發版：白天、夜晚都可以玩（正式版要先過夜晚）';
    const tip = $('#lv-tip', root), first = clearedOf(c) === 0;
    tip.style.display = first ? '' : 'none';
    tip.textContent = `${c.name}的第一關從臥室開始！`;
    $('#rooms', root).innerHTML = ROOMS.map(r => {
      const key = r[S.time];
      if (!key) return `<button class="tile lock" data-room="${r.id}"><span class="t">${LOCK}${r.name}</span><span class="m" style="color:inherit">製作中</span></button>`;
      const lv = LEVELS[key];
      return `<button class="tile${r.id === S.room ? ' sel' : ''}" data-room="${r.id}"><span class="t">${r.name}</span><span class="m">${lv.main}</span><span class="st">${starStr((c.stars || {})[key] || 0)}</span></button>`;
    }).join('');
  }
  function renderSettings() {
    const c = cur();
    $('#set-ava', root).innerHTML = avaHTML(S.cat, c.hat); $('#set-name', root).textContent = c.name;
    const t = CATS.find(x => x.id === S.cat).title;
    $('#set-sub', root).textContent = `${t}・已過 ${clearedOf(c)} / ${TOTAL} 關・★ ${starsOf(c)}`;
    const L = A() ? A().levels : { music: 1, sfx: 1 };
    $$('#s-settings [data-vol]', root).forEach(r => r.value = Math.round(L[r.dataset.vol] * 100));
  }
  function renderDress() {
    const c = cur(); if (tryHat === null) tryHat = c.hat || 'none';
    $('#dress-h', root).textContent = '裝扮' + c.name;
    $('#dress-ava', root).innerHTML = avaHTML(S.cat, tryHat);
    $('#items', root).innerHTML = Object.entries(HATS).map(([k, h]) => {
      const own = S.owned[k];
      const sub = own ? (k === 'none' ? '' : '已擁有') : (h.price ? h.price : h.how + '取得');
      return `<button class="item${own ? '' : ' lock'}" data-hat="${k}" aria-pressed="${k === tryHat}">${hatArt(h)}<span>${h.name}</span>${sub ? `<span class="s">${sub}</span>` : ''}</button>`;
    }).join('');
  }
  function renderSwitch() {
    if (!switchPick) switchPick = S.cat;
    $('#clist', root).innerHTML = CATS.filter(x => !x.locked).map(x => {
      const d = S.cats[x.id];
      const p = d ? `${d.name}・已過 ${clearedOf(d)} / ${TOTAL} 關・★ ${starsOf(d)}` : '還沒玩過';
      return `<button class="citem" data-sw="${x.id}" aria-pressed="${x.id === switchPick}"><span class="ava">${avaHTML(x.id, d && d.hat)}</span><span style="flex:1;display:flex;flex-direction:column;gap:2px"><span class="n">${x.title}</span><span class="p">${p}</span></span>${x.id === S.cat ? '<span class="badge">目前</span>' : ''}</button>`;
    }).join('');
    const b = $('#switch-btn', root), t = CATS.find(x => x.id === switchPick).title;
    b.disabled = switchPick === S.cat; b.textContent = switchPick === S.cat ? '目前正在玩這隻' : `換成${t}`;
  }

  /* ---------- 任務說明／星星清單 ---------- */
  function checklist(g) {
    return `<div class="box" style="align-self:stretch;font-size:14px;padding:6px 12px">${CONDS.map((c, i) => {
      const on = g ? c.ok(g) : false;
      return `<div class="ck" data-i="${i}" style="display:flex;align-items:center;gap:10px;padding:5px 0;${i < 4 ? 'border-bottom:1px solid #F1E8DC;' : ''}${g && !on ? 'color:#A8927F;' : ''}"><span class="ckb" style="width:22px;height:22px;border-radius:50%;flex:none;display:grid;place-items:center;font-size:13px;${g ? 'border:2px solid #E6D3B9;color:transparent' : 'background:#F3E6D3;color:#C98A2B'}">${g ? '✓' : '★'}</span><span style="flex:1">${c.t}</span>${g ? '<span class="cks" style="color:#D9902F;opacity:.2">★</span>' : ''}</div>`;
    }).join('')}</div>`;
  }
  function briefSheet(key, onGo) {
    const lv = LEVELS[key], r = HATS[lv.reward], got = S.owned[lv.reward];
    openSheet(`<p style="margin:0;font-size:13px" class="muted">${lv.name}・${lv.who}</p>
      <h2 style="margin-top:-6px">${lv.main}</h2>
      <div class="box" style="font-size:14px;padding:10px 14px"><b>搗蛋任務：${lv.tasks.length} 件裡做滿 5 件</b>，再去${lv.nap}就過關
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;margin-top:6px;font-size:13px;color:#6B5141;font-family:'Noto Sans TC',sans-serif">${lv.tasks.map(t => `<span>・${t}</span>`).join('')}</div><div style="margin-top:8px;font-size:12px;color:#8A6A55;font-family:'Noto Sans TC',sans-serif">點一下：走過去　·　點兩下：搗蛋、睡覺</div></div>
      ${window.SSM_PUBLIC ? '' : `<p style="margin:2px 0 -6px;font-size:14px;font-weight:700">星星看整關最高的警戒值</p>${checklist(null)}
      <p class="muted" style="margin:-4px 0 0;font-size:12px;font-family:'Noto Sans TC',sans-serif">警戒值看整關最高的數字；到 100 就被發現，任務失敗。</p>`}
      <button class="big" id="brief-go" style="margin:0">開始任務</button>`, () => { if (mode === 'game') resumeGame(); });
    $('#brief-go', root).onclick = () => { closeSheet(true); onGo(); };
  }
  function loginSheet() {
    openSheet(`<h2>登入</h2>
      <p class="box" style="margin:0">登入系統還在製作中。正式版會用 Apple／Google 登入，把星星和裝扮存在雲端。<br>目前的進度先存在這支手機的瀏覽器裡。</p>
      <button class="big" id="lg-ok" style="margin:0">知道了</button>`);
    $('#lg-ok', root).onclick = () => closeSheet(true);
  }
  function renameSheet() {
    const c = cur();
    openSheet(`<span class="ava" style="align-self:center;width:96px;height:96px;border:3px solid var(--glow)">${avaHTML(S.cat, c.hat)}</span>
      <h2 style="text-align:center">幫牠取個名字</h2>
      <div class="field" style="margin:0"><label for="rn-in">貓咪的名字</label><div class="in"><input id="rn-in" maxlength="12" autocomplete="off"></div><span class="hint" id="rn-hint">最多 8 個字</span></div>
      <div class="row2"><button class="big ghost" id="rn-no">取消</button><button class="big" id="rn-ok">儲存</button></div>`);
    $('#rn-in', root).value = c.name;
    $('#rn-no', root).onclick = () => closeSheet(true);
    $('#rn-ok', root).onclick = () => {
      const v = $('#rn-in', root).value, err = validName(v);
      if (err) { $('#rn-in', root).classList.add('err'); $('#rn-hint', root).textContent = err; $('#rn-hint', root).classList.add('err'); buzz(40); return; }
      c.name = v.trim(); save(); closeSheet(true); renderSettings(); toast('改好了，以後都叫牠' + c.name);
    };
  }
  function deleteSheet() {
    openSheet(`<h2>確定要刪除資料嗎？</h2>
      <p style="margin:0;font-size:14px;line-height:1.7;color:#6B5141;font-family:'Noto Sans TC',sans-serif">目前還沒有帳號，這裡會清掉這支手機上的進度，而且不能復原：<br>・所有貓咪的名字和星星<br>・拿到的道具和裝扮</p>
      <div class="field" style="margin:0"><label for="del-in">輸入「刪除」確認</label><div class="in"><input id="del-in" placeholder="刪除" style="border-color:var(--line)"></div></div>
      <button class="big" id="del-ok" style="margin:0;background:#A2462E;color:#fff" disabled>刪除</button>
      <button class="big ghost" id="del-no" style="margin:0">取消</button>`);
    $('#del-in', root).oninput = e => { $('#del-ok', root).disabled = e.target.value.trim() !== '刪除'; };
    $('#del-no', root).onclick = () => closeSheet(true);
    $('#del-ok', root).onclick = () => {
      closeSheet(true); S = fresh();
      try { localStorage.removeItem(KEY); localStorage.removeItem('ssm_cat'); } catch (e) {}
      pickedCat = 'sunlight'; jump('title'); toast('資料已刪除');
    };
  }
  function volRows() {
    const L = A() ? A().levels : { music: 1, sfx: 1 };
    return `<div class="list" style="margin:0"><div class="li"><label class="slider"><span>背景音樂</span><input type="range" min="0" max="100" value="${Math.round(L.music * 100)}" data-vol="music"></label></div>
      <div class="li"><label class="slider"><span>音效</span><input type="range" min="0" max="100" value="${Math.round(L.sfx * 100)}" data-vol="sfx"></label></div></div>`;
  }

  /* ---------- 點擊 ---------- */
  function onClick(e) {
    // 點地圖上的房間＝點下面的房間卡（一樣會亮黃框；還在製作中的就提示）
    const poly = e.target.closest && e.target.closest('polygon[data-r]');
    if (poly && root.contains(poly)) {
      if (window.SSMSynth) SSMSynth.tap();
      const r = ROOMS.find(x => x.id === poly.dataset.r); if (!r) return;
      if (!r[S.time]) { buzz(30); return toast(`${r.name}還在製作中，敬請期待`); }
      S.room = r.id; save(); return renderLevels();
    }
    const t = e.target.closest('button, [data-act]'); if (!t || !root.contains(t)) return;
    if (window.SSMSynth && !t.dataset.cat && !t.disabled) SSMSynth.tap();   // 按鈕的小音效（選貓本來就會喵）
    if (t.matches('[data-back]')) return goBack();
    if (t.dataset.cat) { if (t.dataset.cat !== pickedCat) meow(t.dataset.cat); pickedCat = t.dataset.cat; return renderCats(); }
    if (t.dataset.time) { S.time = t.dataset.time; save(); return renderLevels(); }
    if (t.dataset.room) {
      const r = ROOMS.find(x => x.id === t.dataset.room);
      if (!r[S.time]) { buzz(30); return toast(`${r.name}還在製作中，敬請期待`); }
      S.room = r.id; save(); return renderLevels();
    }
    if (t.dataset.hat) {
      const k = t.dataset.hat; tryHat = k; renderDress();
      if (!S.owned[k]) return toast(HATS[k].price ? '購買功能還在製作中，可以先試穿' : `完成${HATS[k].how}就能拿到`);
      return;
    }
    if (t.dataset.sw) { switchPick = t.dataset.sw; meow(switchPick); return renderSwitch(); }
    if (t.dataset.go) {
      const g = t.dataset.go;
      if (g === 'start') return show(S.cat ? 'levels' : 'cats');
      if (g === 'dress') tryHat = null;
      if (g === 'catswitch') switchPick = null;
      return show(g);
    }
    const a = t.dataset.act; if (!a) return;
    const acts = {
      'pick-cat'() { namingFor = pickedCat; show('name'); },
      dice() { const inp = $('#name-in', root), pool = RANDOM_NAMES.filter(n => n !== inp.value); inp.value = pool[Math.floor(Math.random() * pool.length)]; inp.classList.remove('err'); const h = $('#name-hint', root); h.classList.remove('err'); h.textContent = '最多 8 個字・之後可以在設定裡再改'; },
      'save-name'() {
        const v = $('#name-in', root).value, err = validName(v);
        if (err) { $('#name-in', root).classList.add('err'); const h = $('#name-hint', root); h.textContent = err; h.classList.add('err'); buzz(40); return; }
        const isNew = !S.cats[namingFor];
        S.cats[namingFor] = S.cats[namingFor] || { name: '', stars: {}, hat: 'none' };
        S.cats[namingFor].name = v.trim();
        S.cat = namingFor; S.room = 'bed'; save();
        show('levels'); stack = ['title', 'levels'];
        if (isNew && Object.keys(S.cats).length > 1) toast(`${v.trim()}的冒險開始了！`);
      },
      'to-title'() { show('title', { back: true }); stack = ['title']; },
      'go-level'() {
        const key = ROOMS.find(r => r.id === S.room)[S.time];
        if (!key) return toast('這一關還在製作中');
        if (window.SSM_PUBLIC) return startLevel(key);   // 正式版不跳任務說明：進關卡的讀取畫面已經有說明
        briefSheet(key, () => startLevel(key));
      },
      login() { loginSheet(); },
      rename() { renameSheet(); },
      restore() { toast('購買功能還在製作中，沒有可以恢復的購買'); },
      delete() { deleteSheet(); },
      'save-dress'() {
        if (!S.owned[tryHat]) return toast(HATS[tryHat].price ? '購買功能還在製作中' : `完成${HATS[tryHat].how}就能拿到`);
        cur().hat = tryHat; save(); toast('已儲存，只有' + cur().name + '會這樣穿'); goBack();
      },
      'switch-cat'() {
        const id = switchPick; if (id === S.cat) return;
        if (S.cats[id]) { S.cat = id; S.room = 'bed'; save(); toast(`換成${S.cats[id].name}了`); jump('levels', ['title', 'levels']); }
        else { namingFor = id; show('name'); }
      },
    };
    if (acts[a]) acts[a]();
  }
  function onInput(e) {
    const r = e.target.closest('[data-vol]');
    if (r && A()) { A().setLevel(r.dataset.vol, +r.value / 100); if (r.dataset.vol === 'sfx') A().sfx('meow_' + (S.cat || 'sunlight'), 0.5); }
    if (e.target.id === 'name-in') {
      const inp = e.target, h = $('#name-hint', root); inp.classList.remove('err'); h.classList.remove('err');
      const n = [...inp.value].length; h.textContent = n > 8 ? '最多 8 個字' : `${n} / 8・之後可以在設定裡再改`; if (n > 8) h.classList.add('err');
    }
  }

  /* ---------- 進遊戲、暫停、結算 ---------- */
  let level = null;
  function startLevel(key) {
    const lv = LEVELS[key];
    level = { key, room: lv.room || 'bed', time: lv.time, scene: 'BedroomScene' };
    window.SSM_CAT = { id: S.cat, name: cur().name };
    try { localStorage.setItem('ssm_level', JSON.stringify({ room: lv.room || 'bed', time: lv.time })); } catch (e) {}
    enterGame();
    if (resolveRun) { const r = resolveRun; resolveRun = null; r(level); }
  }
  function enterGame() {
    mode = 'game'; root.classList.add('ingame');
    document.body.classList.remove('ssm-shell-open'); document.body.classList.add('ssm-ingame');
    fit();
  }
  const scene = () => window.__game && window.__game.scene.getScene('BedroomScene');
  function pauseGame() {
    const g = window.__game; if (!g || !g.scene.isActive('BedroomScene')) return false;
    g.scene.pause('BedroomScene'); return true;
  }
  function resumeGame() { const g = window.__game; if (g && g.scene.isPaused('BedroomScene')) g.scene.resume('BedroomScene'); }
  function toLevels() { const u = new URL(location.href); u.searchParams.set('to', 'levels'); location.href = u.toString(); }
  function restart() { const s = scene(); resumeGame(); $('#ssm-res', root).classList.remove('on'); if (s) s.scene.restart(); }
  function pauseSheet() {
    pauseGame();
    openSheet(`<h2 style="text-align:center">暫停・調整</h2>${volRows()}
      <button class="big" id="pz-go" style="margin:0">繼續</button>
      <button class="big ghost" id="pz-re" style="margin:0">重新開始</button>
      <button class="big ghost" id="pz-out" style="margin:0">回到選關</button>`, resumeGame);
    $('#pz-go', root).onclick = () => closeSheet();
    $('#pz-re', root).onclick = () => { closeSheet(true); restart(); };
    $('#pz-out', root).onclick = () => { closeSheet(true); toLevels(); };
  }

  /** 遊戲結束（MissionHUD 的結算改走這裡） */
  // 被發現時的主人大頭特寫（每關一張，GPT 畫的；references/caught_*）
  const CAUGHT = { 'bed-night': 'assets/ui/caught_bed-night.webp', 'bed-day': 'assets/ui/caught_bed-day.webp', 'bath-night': 'assets/ui/caught_bath-night.webp', 'bath-day': 'assets/ui/caught_bath-day.webp' };
  const CAUGHT_SAY = { 'bed-night': '……你在幹嘛？', 'bath-night': '咦？！你在做什麼！', 'bath-day': '欸？！你在鏡子裡做什麼！', 'bed-day': '喂！不要鬧！' };
  function result(win) {
    const s = scene(); if (!s || !level) return;
    const c = cur(), key = level.key, lv = LEVELS[key];
    const G = { peak: win ? Math.round(s.alertSys.max || 0) : 100, bonus: !!(s.missionMgr.bonus || []).some(b => b.done && !b.minor) };
    const card = $('#ssm-card', root), M = s.missionMgr;
    const tasks = (M.bonus || []).filter(b => !b.minor), done = tasks.filter(b => b.done), goal = M.taskGoal || 5;
    // 這次做了哪幾件搗蛋（過關、失敗都列）
    const taskList = `<div class="box" style="margin:0;align-self:stretch;font-size:12.5px;line-height:1.5"><b style="display:block;margin-bottom:4px">搗蛋 ${done.length}/${goal}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 10px">${tasks.map(t => `<span style="${t.done ? 'color:#3d2a22' : 'opacity:.4'}">${t.done ? '✓' : '・'} ${t.text}</span>`).join('')}</div></div>`;
    if (!win) {
      // 統一的失敗畫面：主人「抓到了」的大頭特寫＋一句話＋這次的搗蛋＋小提示
      const face = CAUGHT[key];
      card.innerHTML = (face
          ? `<span style="width:132px;height:132px;border-radius:50%;overflow:hidden;border:5px solid #fffaf3;box-shadow:0 0 0 4px #E7A08A;background:#f7e4d4;display:block"><img src="${face}" style="width:100%;height:100%;object-fit:cover"></span>
             <p style="margin:-4px 0 0;font-weight:700;color:#C2563E">「${CAUGHT_SAY[key] || '咦？！'}」</p>`
          : `<span class="ava" style="width:100px;height:100px;border:4px solid #E7A08A">${avaHTML(S.cat, c.hat)}</span>`) + `
        <h2>被主人發現了！</h2>
        ${taskList}
        <p class="box" style="margin:0"><b>小提示</b>　${lv.tip}</p>
        <div class="row2" style="align-self:stretch"><button class="big ghost" id="r-out">回到選關</button><button class="big" id="r-again">再試一次</button></div>`;
    } else {
      const n = CONDS.filter(x => x.ok(G)).length;
      c.stars = c.stars || {}; c.stars[key] = Math.max(c.stars[key] || 0, n);
      const reward = '';   // 過關不送東西（Bella：獎勵全部移除）
      save();
      card.innerHTML = `<span class="ava" style="width:72px;height:72px;border:4px solid var(--glow)">${avaHTML(S.cat, c.hat)}</span>
        <h2>任務完成！</h2>
        <div class="stars">${[0, 1, 2, 3, 4].map(() => '<span>★</span>').join('')}</div>
        <p style="margin:0;font-size:14px" class="muted">整關最高警戒值 ${G.peak}${n === 5 ? '・完美潛行！' : ''}</p>
        ${taskList}${reward}
        <div class="row2" style="align-self:stretch"><button class="big ghost" id="r-again">再玩一次</button><button class="big" id="r-out">回到選關</button></div>`;
      let k = 0;
      CONDS.forEach((cd, i) => { if (!cd.ok(G)) return; const idx = k++; setTimeout(() => {
        const st = $$('.stars span', card)[idx]; if (st) st.classList.add('on');
        if (window.SSMSynth) SSMSynth.star(idx);
        const row = $(`.ck[data-i="${i}"]`, card); if (row) { $('.ckb', row).classList.add('on'); $('.cks', row).style.opacity = 1; }
      }, 350 + idx * 260); });
    }
    $('#ssm-res', root).classList.add('on');
    $('#r-again', card).onclick = () => { $('#ssm-res', root).classList.remove('on'); if (window.SSM_PUBLIC) restart(); else briefSheet(key, restart); };
    $('#r-out', card).onclick = () => toLevels();
  }

  function hookHud() {
    if (typeof MissionHUD === 'undefined' || MissionHUD.prototype._ssmHooked) return;
    MissionHUD.prototype._ssmHooked = true;
    MissionHUD.prototype.showSuccess = function () { result(true); };
    MissionHUD.prototype.showFail = function () { result(false); };
  }

  function mount() {
    if (root) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'ssm-shell'; root.innerHTML = HTML;
    document.body.appendChild(root);
    app = $('#ssm-app', root);
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    $('#ssm-scrim', root).addEventListener('click', () => closeSheet());
    const pb = document.createElement('button');
    pb.id = 'ssm-pause'; pb.type = 'button'; pb.setAttribute('aria-label', '暫停與調整'); pb.innerHTML = TUNE;
    pb.addEventListener('click', () => { if (window.SSMSynth) SSMSynth.tap(); pauseSheet(); });
    document.body.appendChild(pb);
    addEventListener('resize', fit); fit();
    hookHud();
  }

  /** 顯示外層畫面；玩家在任務說明按「開始任務」後 resolve { room, time, scene, key } */
  function run() {
    load(); mount();
    document.body.classList.add('ssm-shell-open');
    const qs = new URLSearchParams(location.search);
    if (S.cat && !S.cats[S.cat]) S.cat = null;
    if (S.cat) pickedCat = S.cat;
    if (qs.get('to') === 'levels' && S.cat) jump('levels', ['title', 'levels']);
    else jump('title');
    return new Promise(r => { resolveRun = r; });
  }

  return { run, result, toast };
})();
window.SSMShell = SSMShell;

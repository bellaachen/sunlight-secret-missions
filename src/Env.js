/**
 * 現在在哪個環境（2026-12-08，三個環境：正式 / UAT / 開發）
 *   網址有 /uat/ → 'uat'；有 /dev/ → 'dev'；其他（含本機）→ 'prod'
 *
 * 1. 角落的小標籤：UAT、開發版看得出來不是正式版（正式版不顯示）
 * 2. 存檔分開：三個環境在同一個網域，瀏覽器存檔會共用。UAT、開發版的 ssm_ 開頭存檔前面加上「uat:」「dev:」，
 *    測試時清掉進度、換貓，都不會動到正式版的進度
 * 要放在所有程式的最前面（Loading.js 之前）
 */
(() => {
  const p = location.pathname;
  const env = /\/uat\//.test(p) ? 'uat' : /\/dev\//.test(p) ? 'dev' : 'prod';
  window.SSM_ENV = env;
  if (env === 'prod') return;

  const pre = env + ':', S = Storage.prototype;
  const wrap = k => (typeof k === 'string' && k.startsWith('ssm') ? pre + k : k);
  const get = S.getItem, set = S.setItem, rm = S.removeItem;
  S.getItem = function (k) { return get.call(this, wrap(k)); };
  S.setItem = function (k, v) { return set.call(this, wrap(k), v); };
  S.removeItem = function (k) { return rm.call(this, wrap(k)); };

  const me = document.currentScript, v = me && new URL(me.src, location.href).searchParams.get('v');
  const tag = document.createElement('div');
  tag.textContent = (env === 'uat' ? 'UAT 驗收版' : '開發版') + (v ? ' · v' + v : '');
  tag.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;padding:3px 9px;border-radius:999px;' +
    'font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.04em;pointer-events:none;opacity:.88;' +
    (env === 'uat' ? 'background:#E0A84F;color:#2E2538' : 'background:#5B6E8C;color:#fff');
  const add = () => document.body.appendChild(tag);
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();

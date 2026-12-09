/* 模拟不同手机浏览器环境，验证「添加到桌面」提示逻辑 SF_PWA_2026 */
const fs = require('fs');
const vm = require('vm');
const s = fs.readFileSync('用户版页面.html', 'utf8');
const start = s.indexOf('/* ===== 添加到桌面：提示 + 安装 ===== SF_PWA_2026 */');
if (start < 0) throw new Error('找不到 PWA 脚本块');
const end = s.indexOf('})();', start) + 5;
const code = s.slice(start, end);

const UA = {
  weixin: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.49',
  qq: 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 QQ/8.9.68',
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121 Mobile Safari/537.36'
};

function run(opts) {
  const listeners = {};
  const opened = [];
  const shown = new Set();
  const el = { classList: { add: c => shown.add(c), remove: c => shown.delete(c), contains: c => shown.has(c) }, style: {} };
  let tipText = '原始文案', btnText = '添加到桌面';
  const doc = {
    readyState: opts.readyState || 'complete',
    getElementById(id) {
      if (id === 'sfInstallTip') return el;
      if (id === 'sfInstallTipText') return { get innerHTML() { return tipText; }, set innerHTML(v) { tipText = v; } };
      if (id === 'sfInstallBtn') return { get textContent() { return btnText; }, set textContent(v) { btnText = v; } };
      return null;
    },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  };
  const win = {
    matchMedia() { return { matches: !!opts.standalone }; },
    navigator: { standalone: false, userAgent: opts.ua },
    addEventListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    open(url) { opened.push(url); },
    location: { href: 'http://47.114.121.11:3000/' }
  };
  const store = {};
  if (opts.hidden) store['sf_pwa_tip_hidden'] = '1';
  const ctx = {
    window: win, document: doc, navigator: win.navigator,
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    setTimeout: fn => fn(), console, toast: () => {}
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  if (opts.fireLoad && listeners.load) listeners.load.forEach(fn => fn());
  return { shown, tipText, btnText, listeners, opened, win, ctx };
}

const cases = [];
function check(name, cond, detail) { cases.push([name, !!cond, detail || '']); }

let r = run({ ua: UA.weixin });
check('微信里提示会出现', r.shown.has('show'), 'show=' + r.shown.has('show'));
check('微信里文案正确引导', r.tipText.includes('微信') && r.tipText.includes('在浏览器中打开'), r.tipText);
check('微信里按钮改成在浏览器中打开', r.btnText === '在浏览器中打开', r.btnText);
r.win.sfInstallApp();
check('微信里点按钮会尝试打开浏览器', r.opened.length > 0, 'opened=' + r.opened.length);

r = run({ ua: UA.qq });
check('QQ内置浏览器文案正确', r.tipText.includes('应用内浏览器') && r.tipText.includes('在浏览器中打开'), r.tipText);

r = run({ ua: UA.ios });
check('iPhone Safari 文案含分享', r.tipText.includes('分享') && r.tipText.includes('添加到主屏幕'), r.tipText);
check('iPhone Safari 按钮保持添加到桌面', r.btnText === '添加到桌面', r.btnText);

r = run({ ua: UA.android });
check('安卓浏览器文案含菜单', r.tipText.includes('菜单') && r.tipText.includes('添加到主屏幕'), r.tipText);

r = run({ ua: UA.android, readyState: 'loading' });
check('页面未加载完时不提前弹', !r.shown.has('show'), 'show=' + r.shown.has('show'));
check('页面未加载完时监听 load', (r.listeners.load || []).length > 0, 'listeners=' + (r.listeners.load || []).length);

r = run({ ua: UA.android, readyState: 'loading', fireLoad: true });
check('load 触发后提示会出现', r.shown.has('show'), 'show=' + r.shown.has('show'));

r = run({ ua: UA.weixin, hidden: true });
check('用户关闭后不再提示', !r.shown.has('show'), 'show=' + r.shown.has('show'));

r = run({ ua: UA.weixin, standalone: true });
check('已添加到桌面后不再提示', !r.shown.has('show'), 'show=' + r.shown.has('show'));

console.log('=== 添加到桌面逻辑测试 ===');
let pass = 0;
for (const [name, ok, detail] of cases) {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? ' | ' + detail : ''));
  if (ok) pass++;
}
console.log('通过 ' + pass + '/' + cases.length);
process.exit(pass === cases.length ? 0 : 1);

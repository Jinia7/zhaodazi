/* 验证「一点添加」安装逻辑：系统提示优先、微信跳浏览器、iOS/安卓大字引导 */
const fs = require('fs');
const vm = require('vm');
const html = fs.readFileSync('用户版页面.html', 'utf8');
const start = html.indexOf("/* ===== 添加到桌面：一点触发安装");
const end = html.indexOf("\n})();", start) + 6;
if (start < 0 || end < 6) throw new Error('找不到安装逻辑块');
const code = html.slice(start, end);

function makeEnv(ua, deferred) {
  const els = {};
  const ids = ['sfInstallTip', 'sfInstallTipText', 'sfInstallBtn', 'sfInstallGuide',
    'sfIgTitle', 'sfIgSub', 'sfIgSteps', 'sfIgDemo', 'sfIgAction'];
  ids.forEach(id => els[id] = {
    id, textContent: '', innerHTML: '', style: {},
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    appendChild() {}, click() {}
  });
  const doc = {
    getElementById: id => els[id] || null,
    createElement: () => ({ style: {}, set href(v) { this._href = v; }, appendChild() {}, click() { calls.click++; } }),
    body: { appendChild() {}, removeChild() {} },
    readyState: 'complete'
  };
  const handlers = {};
  const win = {
    location: { href: 'http://47.114.121.11:3000/' },
    matchMedia: () => ({ matches: false }),
    addEventListener: (k, f) => { handlers[k] = f; },
    open: () => { calls.open++; }
  };
  const calls = { open: 0, click: 0, prompt: 0 };
  const store = {};
  win.navigator = { userAgent: ua, standalone: false };
  const ctx = {
    window: win, document: doc, navigator: win.navigator,
    localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } },
    Date, Number, String, Math, setTimeout: f => f(), console,
    toast: () => {}
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  if (deferred) {
    handlers.beforeinstallprompt({ preventDefault() {}, prompt() { calls.prompt++; }, userChoice: Promise.resolve({ outcome: 'accepted' }) });
  }
  return { ctx, els, calls, handlers };
}

let pass = 0;
function check(name, ok) { console.log((ok ? 'OK' : 'FAIL') + ' ' + name); if (ok) pass++; else process.exitCode = 1; }

// 1. 有系统安装事件：一点直接 prompt
{
  const e = makeEnv('Mozilla/5.0 (Linux; Android 13) Chrome/120', true);
  e.ctx.window.sfInstallApp();
  check('安卓 Chrome 一点触发系统安装', e.calls.prompt === 1);
}

// 2. 微信：大字引导 + 尝试跳系统浏览器
{
  const e = makeEnv('Mozilla/5.0 (iPhone) MicroMessenger/8.0', false);
  e.ctx.window.sfInstallApp();
  check('微信一点弹引导', e.els.sfInstallGuide.classList.contains('show'));
  check('微信引导含在浏览器中打开', e.els.sfIgSub.textContent.includes('浏览器') && e.els.sfIgDemo.textContent.includes('在浏览器中打开'));
  check('微信尝试打开系统浏览器', e.calls.open + e.calls.click > 0);
  check('微信显示重试按钮', e.els.sfIgAction.style.display !== 'none');
}

// 3. iPhone Safari：分享指引
{
  const e = makeEnv('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Version/17.0 Safari/605.1', false);
  e.ctx.window.sfInstallApp();
  check('iPhone 引导标题正确', e.els.sfIgTitle.textContent.includes('iPhone'));
  check('iPhone 指引底部分享', e.els.sfIgSteps.innerHTML.includes('分享') && e.els.sfIgDemo.textContent.includes('添加到主屏幕'));
}

// 4. 安卓普通浏览器：菜单指引
{
  const e = makeEnv('Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', false);
  e.ctx.window.sfInstallApp();
  check('安卓引导标题正确', e.els.sfIgTitle.textContent.includes('安卓'));
  check('安卓指引右上角菜单', e.els.sfIgSteps.innerHTML.includes('右上角') && e.els.sfIgDemo.textContent.includes('添加到主屏幕'));
}

console.log('通过 ' + pass + '/9');

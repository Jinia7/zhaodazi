/* 同频 · 找搭子 —— 本地演示端口
 * ---------------------------------------------------------------
 * 作用：把项目根目录「最新版 index.html」挂到一个 HTTP 端口上，
 *       并模拟 deploy/server.js 的四个邮箱登录接口，方便完整演示登录流程。
 *
 * 启动： node scripts/demo-server.js
 *        PORT=3001 HOST=127.0.0.1 DEMO_CODE=123456 node scripts/demo-server.js
 * 打开： http://127.0.0.1:3001/
 * 演示验证码：123456（页面右上角有提示，设置面板里可一键填入）
 *
 * 安全边界（重要）：
 *  - 只监听 127.0.0.1，默认仅本机可访问；需要局域网演示时显式设 HOST=0.0.0.0。
 *  - 不发邮件、不写磁盘、不联网、不保存账号；验证码与用户全在内存里，重启即清空。
 *  - 只对外提供 index.html，不托管 deploy/、docs/、.git/ 等任何其它目录文件。
 *  - 仅用于演示，不能当生产后端：没有会话令牌、没有接口鉴权、没有限流。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const HTML_FILE = path.join(ROOT, 'index.html');
const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';
const DEMO_CODE = /^\d{6}$/.test(String(process.env.DEMO_CODE || ''))
  ? String(process.env.DEMO_CODE)
  : '123456';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const codes = new Map();   // account -> {code, expire}
const users = new Map();   // account -> {account, name, type, lastSeen}
const reqLog = [];         // 仅记录请求形状，用于联调

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
}
function json(res, status, obj) {
  cors(res);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise(resolve => {
    let s = '';
    req.on('data', c => { s += c; if (s.length > 100000) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch (e) { resolve({}); } });
    req.on('error', () => resolve({}));
  });
}
function normalizeEmail(v) {
  const s = String(v || '').trim().toLowerCase();
  return EMAIL_RE.test(s) ? s : '';
}

/* 注入演示角标：只在通过本端口打开的页面出现，本地双击 index.html 不会出现 */
function decorate(html) {
  const code = JSON.stringify(DEMO_CODE);
  const inject = `<script>(function(){
  window.__TP_DEMO_CODE__=${code};
  document.body.style.position='relative';
  var d=document.createElement('div');
  d.id='demoPortBadge';
  d.setAttribute('style','position:absolute;top:8px;right:10px;z-index:99999;display:flex;align-items:center;gap:8px;'
    +'max-width:calc(100% - 20px);padding:7px 10px;border-radius:999px;background:#2B1F63;color:#fff;'
    +'font:700 11px/1.4 -apple-system,BlinkMacSystemFont,"Microsoft YaHei",sans-serif;'
    +'box-shadow:0 4px 14px rgba(0,0,0,.22);cursor:pointer;user-select:none');
  d.innerHTML='<span>演示端口 · 验证码 <b style="letter-spacing:2px">'+${code}+'</b> · 点开设置</span>'
    +'<span style="opacity:.7;font-size:14px;line-height:1">×</span>';
  d.title='打开「设置 · 账号与安全」';
  d.addEventListener('click',function(e){
    if(e.target.tagName==='SPAN'&&e.target.textContent==='×'){d.remove();return;}
    try{openAccount();}catch(err){}
  });
  document.body.appendChild(d);
})();</script>`;
  const i = html.toLowerCase().lastIndexOf('</body>');
  return i < 0 ? html + inject : html.slice(0, i) + inject + html.slice(i);
}

function lanIPs() {
  const out = [];
  const all = os.networkInterfaces();
  Object.keys(all).forEach(k => (all[k] || []).forEach(a => {
    if (a.family === 'IPv4' && !a.internal) out.push(a.address);
  }));
  return out;
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;
  cors(res);
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  if (p !== '/__log' && p !== '/__demo') {
    reqLog.push({ method: req.method, path: p });
    if (reqLog.length > 100) reqLog.shift();
  }

  /* ---- 页面 ---- */
  if ((p === '/' || p === '/index.html') && req.method === 'GET') {
    let html;
    try { html = fs.readFileSync(HTML_FILE, 'utf8'); }
    catch (e) { res.writeHead(500); res.end('index.html 读取失败'); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(decorate(html));
    return;
  }
  if (p === '/favicon.ico') { res.writeHead(204); res.end(); return; }

  /* ---- 演示信息 ---- */
  if (p === '/__demo' && req.method === 'GET') {
    return json(res, 200, { demo: true, demoCode: DEMO_CODE, port: PORT, host: HOST,
      note: '内存演示服务，不发邮件、不落盘、不联网' });
  }
  if (p === '/__log' && req.method === 'GET') return json(res, 200, { log: reqLog });

  /* ---- 对齐 deploy/server.js 的四个接口 ---- */
  if (p === '/api/auth/email' && req.method === 'GET') {
    return json(res, 200, { enabled: true, resendAfterSeconds: 60,
      demo: true, demoCode: DEMO_CODE });
  }
  if (p === '/api/send-code' && req.method === 'POST') {
    const body = await readBody(req);
    const email = normalizeEmail(body.account);
    if (!email) return json(res, 400, { ok: false, error: '请填写有效的邮箱地址' });
    codes.set(email, { code: DEMO_CODE, expire: Date.now() + 5 * 60 * 1000 });
    return json(res, 200, { ok: true, resendAfterSeconds: 60, demo: true, demoCode: DEMO_CODE });
  }
  if (p === '/api/verify-code' && req.method === 'POST') {
    const body = await readBody(req);
    const email = normalizeEmail(body.account);
    const rec = email ? codes.get(email) : null;
    if (!rec || rec.expire < Date.now()) {
      return json(res, 200, { ok: false, error: '请先获取验证码，或验证码已过期' });
    }
    if (String(body.code || '').trim() !== rec.code) {
      return json(res, 200, { ok: false, error: '验证码错误，演示端口请用 ' + DEMO_CODE });
    }
    codes.delete(email);
    return json(res, 200, { ok: true });
  }
  if (p === '/api/user' && req.method === 'POST') {
    const body = await readBody(req);
    const email = normalizeEmail(body.account);
    if (!email) return json(res, 400, { ok: false });
    let user = users.get(email);
    if (!user) {
      user = { account: email, name: body.name || ('用户 ' + email),
        type: body.type || 'email', lastSeen: Date.now() };
      users.set(email, user);
    } else { user.lastSeen = Date.now(); }
    return json(res, 200, { ok: true, user });
  }
  if (p === '/api/data' && req.method === 'GET') {
    return json(res, 200, { posts: [], users: [...users.values()], messages: [], demo: true });
  }

  cors(res);
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('演示端口只提供 index.html 与四个 /api 接口');
});

server.on('error', e => {
  console.error('演示端口启动失败：', e.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  console.log('');
  console.log('  同频 · 找搭子  本地演示端口已启动');
  console.log('  ------------------------------------------');
  console.log('  打开：      http://' + HOST + ':' + PORT + '/');
  console.log('  演示验证码：' + DEMO_CODE + '（6 位，旧版 1234 不适用）');
  console.log('  接口地址：  http://' + HOST + ':' + PORT + '   ← 可填进「设置 · 账号与安全」的服务器地址');
  console.log('  状态查看：  http://' + HOST + ':' + PORT + '/__demo');
  console.log('');
  console.log('  只监听 ' + HOST + '；不发邮件、不落盘、不联网。');
  if (HOST === '127.0.0.1' && lanIPs().length) {
    console.log('  想用手机在同一 WiFi 下打开：先关掉本服务，用');
    console.log('    HOST=0.0.0.0 node scripts/demo-server.js');
    console.log('  重启，然后访问 http://' + lanIPs()[0] + ':' + PORT + '/');
  }
  console.log('  按 Ctrl+C 停止。');
  console.log('');
});

const fs = require('fs');
const p = 'zhaodazi/deploy/server.js';
let s = fs.readFileSync(p, 'utf8');
const line = fs.readFileSync('admin_b64.txt', 'utf8').split('\n').find(x => x.startsWith('B64='));
if (!line) throw new Error('B64 line missing');
const b64 = line.slice(4).trim();

const inject = `
// ===== 管理端口（3001）：独立页面 + 密码会话 + 只读数据，与用户端口完全隔离 =====
const ADMIN_HTML = Buffer.from('${b64}', 'base64').toString('utf8');
const adminSessions = new Map();
const ADMIN_TOKEN_TTL = 12 * 3600 * 1000;
const adminAttempts = new Map();
function adminPass(){
  try { const c = loadConfig(); if (c.adminPass) return String(c.adminPass); } catch (e) {}
  return 'admin2026';
}
function adminCookie(req){
  const raw = req.headers.cookie || '';
  const m = raw.match(/(?:^|;)\\s*sf_admin=([a-zA-Z0-9_-]+)/);
  return m ? m[1] : '';
}
function adminOK(req){
  const t = adminCookie(req); if (!t) return false;
  const exp = adminSessions.get(t);
  if (!exp) return false;
  if (Date.now() > exp) { adminSessions.delete(t); return false; }
  return true;
}
const adminServer = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // 管理页面（静态，无需登录；数据接口才校验会话）
  if (req.method === 'GET' && (p === '/' || p === '/admin.html')) {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
    return res.end(ADMIN_HTML);
  }
  // 登录：密码正确则下发 HttpOnly Cookie 会话
  if (p === '/api/admin/login' && req.method === 'POST') {
    const ip = String(req.socket.remoteAddress || '').slice(-40);
    const a = adminAttempts.get(ip) || { n: 0, at: Date.now() };
    if (Date.now() - a.at > 15 * 60 * 1000) { a.n = 0; a.at = Date.now(); }
    if (a.n >= 8) { adminAttempts.set(ip, a); return json(res, 429, {ok: false, error: '尝试次数过多，请 15 分钟后再试'}); }
    return readBody(req, obj => {
      if (obj && String(obj.password || '') === adminPass()) {
        a.n = 0; a.at = Date.now(); adminAttempts.set(ip, a);
        const tok = crypto.randomBytes(24).toString('base64url');
        adminSessions.set(tok, Date.now() + ADMIN_TOKEN_TTL);
        res.setHeader('Set-Cookie', 'sf_admin=' + tok + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + Math.floor(ADMIN_TOKEN_TTL / 1000));
        return json(res, 200, {ok: true});
      }
      a.n++; a.at = Date.now(); adminAttempts.set(ip, a);
      return json(res, 200, {ok: false, error: '密码错误'});
    });
  }
  if (p === '/api/admin/logout' && req.method === 'POST') {
    const t = adminCookie(req); if (t) adminSessions.delete(t);
    res.setHeader('Set-Cookie', 'sf_admin=; Path=/; HttpOnly; Max-Age=0');
    return json(res, 200, {ok: true});
  }
  if (p === '/api/admin/session' && req.method === 'GET') {
    return json(res, 200, {ok: adminOK(req)});
  }
  // 只读数据接口：必须已登录。管理端口不提供任何写入/删除接口。
  if (p === '/api/admin/data' && req.method === 'GET') {
    if (!adminOK(req)) return json(res, 401, {ok: false, error: '未登录或会话已过期'});
    return json(res, 200, {ok: true, data: load()});
  }
  res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
  return res.end('Not found');
});
adminServer.listen(ADMIN_PORT, ()=>{
  console.log('管理后台已启动: http://localhost:'+ADMIN_PORT+'  (默认密码 admin2026，可在 config.json 设 adminPass 修改)');
});

`;

const marker = 'server.listen(PORT, ()=>{';
if (!s.includes(marker)) throw new Error('listen marker not found');
if (s.includes('const adminServer =')) throw new Error('admin server already injected');
s = s.replace(marker, inject + marker);

const listenMarker = "  console.log('同频找搭子数据服务已启动: http://localhost:'+PORT);";
if (!s.includes(listenMarker)) throw new Error('log marker not found');
s = s.replace(listenMarker, "  console.log('用户网站已启动: http://localhost:'+PORT);");

fs.writeFileSync(p, s, 'utf8');
console.log('OK injected. new length =', s.length);

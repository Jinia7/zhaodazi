/* 本地静态预览服务：只托管根目录 index.html，不模拟任何数据、不注入任何脚本。
   WorkBuddy 内置预览面板带 CSP（connect-src 只允许本地地址），会拦截页面直连外部服务器。
   用本服务打开时页面没有该 CSP，可直接跨域连真实后端 /api/data（后端已允许 CORS）。
   启动：node scripts/preview-server.js   访问：http://127.0.0.1:3002/
   可用 PORT / HOST 环境变量调整；正式上线请直接用 deploy-update.ps1 部署到服务器。 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3002;
const HOST = process.env.HOST || '127.0.0.1';
const PAGE = path.join(ROOT, 'index.html');

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname !== '/' && u.pathname !== '/index.html') {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  fs.readFile(PAGE, (err, buf) => {
    if (err) { res.writeHead(500); return res.end('index.html not found'); }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    res.end(buf);
  });
}).listen(PORT, HOST, () => {
  console.log('PREVIEW_READY http://' + HOST + ':' + PORT);
  console.log('NOTE: static host only; all /api/* calls go to the real backend from the page itself.');
});

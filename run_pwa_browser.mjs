import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const ROOT = process.cwd();
const PORT = 3412;
const DIR = path.join(ROOT, '_pwa_test');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

fs.mkdirSync(path.join(DIR, 'pwa'), { recursive: true });
fs.writeFileSync(path.join(DIR, 'index.html'), fs.readFileSync(path.join(ROOT, '用户版页面.html')));
fs.writeFileSync(path.join(DIR, 'manifest.json'), fs.readFileSync(path.join(ROOT, 'pwa/manifest.json')));
for (const f of ['icon-192.png', 'icon-512.png']) {
  fs.copyFileSync(path.join(ROOT, 'pwa', f), path.join(DIR, 'pwa', f));
}

const srv = http.createServer((req, res) => {
  const p = decodeURIComponent((req.url || '/').split('?')[0]);
  const fp = path.join(DIR, p === '/' ? '/index.html' : p);
  try {
    const buf = fs.readFileSync(fp);
    const ext = path.extname(fp);
    const ct = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.json' ? 'application/json' : ext === '.png' ? 'image/png' : 'text/plain';
    res.writeHead(200, { 'Content-Type': ct });
    res.end(buf);
  } catch (e) { res.writeHead(404); res.end('404'); }
});
srv.listen(PORT, () => {
  const args = [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    '--virtual-time-budget=6000', '--window-size=390,844',
    '--user-data-dir=' + path.join(DIR, '_edge_profile'),
    '--dump-dom', 'http://127.0.0.1:' + PORT + '/'
  ];
  const r = spawnSync(EDGE, args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 90000 });
  const dom = r.stdout || '';
  fs.writeFileSync(path.join(DIR, 'dom.html'), dom, 'utf8');
  const checks = [
    ['PWA 标记', dom.includes('SF_PWA_2026')],
    ['manifest 链接', dom.includes('/manifest.json')],
    ['iOS 全屏标记', dom.includes('apple-mobile-web-app-capable')],
    ['桌面图标链接', dom.includes('apple-touch-icon')],
    ['安装提示 DOM', dom.includes('sfInstallTip')],
    ['安装按钮', dom.includes('sfInstallApp')],
    ['关闭按钮', dom.includes('sfHideInstallTip')],
    ['原登录弹窗仍在', dom.includes('loginForm') || dom.includes('acct-mask')],
  ];
  console.log('=== PWA 浏览器 DOM 验证 ===');
  let pass = 0;
  for (const [name, ok] of checks) { console.log((ok ? 'PASS ' : 'FAIL ') + name); if (ok) pass++; }
  console.log(`通过 ${pass}/${checks.length}`);
  srv.close();
  process.exit(pass === checks.length ? 0 : 1);
});

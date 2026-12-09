/* 手机视口模拟 PWA 全屏安全区，验证搜索键不被状态栏遮挡 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIR = path.join(ROOT, '_safearea_test');
const PORT = 3121;
const BASE = 'http://127.0.0.1:' + PORT;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
fs.mkdirSync(DIR, { recursive: true });

const page = fs.readFileSync(path.join(ROOT, '用户版页面.html'), 'utf8');
// 把 env(safe-area-inset-top) 模拟成 47px（iPhone 状态栏高度）
const probe = page.replaceAll('env(safe-area-inset-top)', '47px')
  .replace('</body>', `<script>
(function(){
  try{
    localStorage.setItem('tongpin_account:me',JSON.stringify({account:'probe@test.com',at:Date.now(),mode:'server'}));
    if(window.closeAll)closeAll();
    document.querySelectorAll('.acct-mask,.mask,.interest-mask').forEach(function(e){e.classList.remove('show');});
    var tip=document.getElementById('sfInstallTip');if(tip){tip.style.display='none';}
    var r=document.querySelector('.search').getBoundingClientRect();
    var t=document.querySelector('.topbar').getBoundingClientRect();
    document.body.setAttribute('data-probe',JSON.stringify({
      searchTop:Math.round(r.top),searchBottom:Math.round(r.bottom),
      topbarTop:Math.round(t.top),topbarHeight:Math.round(t.height),
      winW:innerWidth,winH:innerHeight
    }));
  }catch(e){document.body.setAttribute('data-probe','err:'+e.message);}
})();
</script></body>`);
fs.writeFileSync(path.join(DIR, 'probe.html'), probe, 'utf8');

// 简单静态服务：任何路径都返回 probe.html（图标返回 1x1 png）
const srv = spawn(process.execPath, ['-e', `
const http=require('http'),fs=require('fs'),path=require('path');
const D=${JSON.stringify(DIR)};
http.createServer((q,s)=>{
  if(q.url.startsWith('/pwa/')){s.writeHead(200,{'Content-Type':'image/png'});s.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/wF2L3UAAAAASUVORK5CYII=','base64'));return;}
  if(q.url.startsWith('/manifest.json')){s.writeHead(200,{'Content-Type':'application/json'});s.end('{}');return;}
  s.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});s.end(fs.readFileSync(path.join(D,'probe.html')));
}).listen(${PORT});
`], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let ok = false;
  for (let i = 0; i < 30; i++) {
    try { if ((await fetch(BASE + '/')).ok) { ok = true; break; } } catch (e) {}
    await sleep(150);
  }
  if (!ok) { console.log('FAIL 服务未启动'); srv.kill(); process.exitCode = 1; return; }
  const args = ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    '--virtual-time-budget=5000', '--window-size=390,844',
    '--user-data-dir=' + path.join(DIR, '_edge_profile'),
    '--screenshot=' + path.join(DIR, 'safearea.png'), '--dump-dom', BASE + '/'];
  const r = spawnSync(EDGE, args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 90000 });
  const dom = r.stdout || '';
  fs.writeFileSync(path.join(DIR, 'dom.html'), dom, 'utf8');
  const m = dom.match(/data-probe="([^"]*)"/);
  let info = null;
  try { info = JSON.parse((m ? m[1] : '').replace(/&quot;/g, '"')); } catch (e) {}
  console.log('=== 手机视口 390x844 + 模拟状态栏 47px ===');
  console.log('探针:', info);
  let pass = 0;
  const ck = (n, c, x) => { console.log((c ? '  PASS  ' : '  FAIL  ') + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); if (c) pass++; };
  ck('页面脚本执行完成', !!info && !String(info).startsWith('err'), m ? m[1] : dom.slice(0, 120));
  ck('搜索键在状态栏下方（top >= 44px）', !!info && info.searchTop >= 44, info && info.searchTop);
  ck('搜索键在视口内可点（bottom < 844）', !!info && info.searchBottom < 844, info && info.searchBottom);
  ck('顶部栏整体下移留白', !!info && info.topbarTop >= 0 && info.topbarHeight > 47, info && info.topbarHeight);
  console.log('截图:', path.join(DIR, 'safearea.png'));
  console.log('通过 ' + pass + '/4');
  srv.kill();
  process.exitCode = pass === 4 ? 0 : 1;
})();

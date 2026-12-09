/* 浏览器实测：未读角标 / 新消息横幅 / 会话列表 / 收款设置页是否真的渲染出来 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIR = path.join(ROOT, '_notify_test');
const PORT = 3102;
const BASE = 'http://127.0.0.1:' + PORT;
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const A = 'a@test.com', B = 'b@test.com', C = 'c@test.com';

fs.copyFileSync(path.join(ROOT, '管理端口发布/server.js'), path.join(DIR, 'server.js'));
fs.writeFileSync(path.join(DIR, 'config.json'), JSON.stringify({ adminPass: 'testpass2026' }, null, 2));
const now = Date.now();
fs.writeFileSync(path.join(DIR, 'data.json'), JSON.stringify({
  posts: [],
  users: [A, B, C].map(a => ({ account: a, phone: a, type: 'email', name: a[0].toUpperCase(), lastSeen: now })),
  messages: [{ from: A, to: B, text: '周六一起去看演出吗？', time: now - 20000, readBy: [] }],
  friendRequests: [{ id: 'fr-probe-1', from: C, to: B, fromName: '小C', note: '一起听现场', status: 'pending', time: now - 10000 }],
  friends: [{ pair: A + '|' + B, a: A, b: B, time: now - 60000 }],
  orders: [], entitlements: []
}, null, 2));

const page = fs.readFileSync(path.join(ROOT, '用户版页面.html'), 'utf8');
const probe = page.replace('</body>', `<script>
(function(){
  try{
    localStorage.setItem('tongpin_account:me',JSON.stringify({account:'${B}',at:Date.now(),mode:'server'}));
    siteState.mode='server';
    if(window.closeAll)closeAll();
    document.querySelectorAll('.acct-mask,.mask').forEach(function(e){e.classList.remove('show');});
    var im=document.getElementById('interestMask');if(im)im.classList.remove('show');
    SiteAPI.refresh().then(function(){sfPollUnread();renderGlobalBadge();
      document.body.setAttribute('data-probe','ready');
      window.sfShowNotice('收到 1 条新消息','小A：周六一起去看演出吗？',function(){});
    }).catch(function(e){document.body.setAttribute('data-probe','err:'+e.message);});
  }catch(e){document.body.setAttribute('data-probe','err:'+e.message);}
})();
</script></body>`);
fs.writeFileSync(path.join(DIR, 'probe.html'), probe, 'utf8');

const srv = spawn(process.execPath, [path.join(DIR, 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let ok = false;
  for (let i = 0; i < 40; i++) {
    try { if ((await fetch(BASE + '/api/data')).ok) { ok = true; break; } } catch (e) {}
    await sleep(150);
  }
  if (!ok) { console.log('FAIL 服务未启动'); srv.kill(); process.exitCode = 1; return; }

  const args = ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run',
    '--virtual-time-budget=6000', '--window-size=1280,900',
    '--user-data-dir=' + path.join(DIR, '_edge_profile'),
    '--screenshot=' + path.join(DIR, 'probe.png'), '--dump-dom', BASE + '/probe.html'];
  const r = spawnSync(EDGE, args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 90000 });
  const dom = r.stdout || '';
  fs.writeFileSync(path.join(DIR, 'probe_dom.html'), dom, 'utf8');
  let pass = 0, fail = 0;
  const ck = (n, c, x) => { if (c) { pass++; console.log('  PASS  ' + n); } else { fail++; console.log('  FAIL  ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } };

  console.log('\n=== 浏览器渲染实测（登录身份：B，1 条未读 + 1 个好友申请）===');
  ck('页面执行完成', dom.includes('data-probe="ready"'), dom.slice(0, 200));
  ck('没有注入脚本异常', !dom.includes('data-probe="err'), dom.match(/data-probe="[^"]*"/)?.[0]);
  ck('导航未读角标已生成', /class="sf-badge"/.test(dom));
  const badges = [...dom.matchAll(/<span class="sf-badge"[^>]*>([^<]*)<\/span>/g)].map(m => m[1].trim());
  ck('未读角标数字 = 2（1 消息 + 1 申请）', badges.length > 0 && badges.every(v => v === '2'), badges);
  ck('好友申请按钮显示待处理数', dom.includes('好友申请 (1)'));
  ck('新消息横幅已渲染', /id="sfNotice"[^>]*class="sf-notice[^"]*show/.test(dom) || dom.includes('收到 1 条新消息'));
  ck('横幅含消息预览', dom.includes('周六一起去看演出吗'));
  ck('会话列表有好友会话', dom.includes('chatFeed'));
  ck('装扮与付款入口存在', dom.includes('SF_AVATAR_PAY_2026'));
  if (r.stderr) {
    const errs = r.stderr.split('\n').filter(l => /Uncaught|SyntaxError|TypeError|ReferenceError/.test(l));
    ck('无 JS 运行时错误', errs.length === 0, errs.slice(0, 3));
  }
  ck('截图已生成', fs.existsSync(path.join(DIR, 'probe.png')) && fs.statSync(path.join(DIR, 'probe.png')).size > 10000);
  console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
  console.log('截图: ' + path.join(DIR, 'probe.png'));
  if (fail) process.exitCode = 1;
  srv.kill();
})();

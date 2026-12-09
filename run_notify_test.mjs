/* 端到端：未读消息 / 消息提醒 / 管理端收款配置 / 支付宝下单与回调 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const DIR = path.join(ROOT, '_notify_test');
const BASE = 'http://127.0.0.1:3101';
const GW = 'http://127.0.0.1:3502/gateway.do';
const A = 'a@test.com', B = 'b@test.com';
const ADMIN_PASS = 'testpass2026';

fs.mkdirSync(DIR, { recursive: true });
fs.copyFileSync(path.join(ROOT, '管理端口发布/server.js'), path.join(DIR, 'server.js'));
fs.copyFileSync(path.join(ROOT, '用户版页面.html'), path.join(DIR, 'index.html'));
fs.copyFileSync(path.join(ROOT, '_pay_test/test_private.pem'), path.join(DIR, 'test_private.pem'));
fs.copyFileSync(path.join(ROOT, '_pay_test/test_public.pem'), path.join(DIR, 'test_public.pem'));
// 独立端口的模拟网关，不依赖任何历史残留进程
fs.writeFileSync(path.join(DIR, 'mock_gateway.js'),
  fs.readFileSync(path.join(ROOT, '_pay_test/mock_gateway.js'), 'utf8').replace('const PORT = 3501;', 'const PORT = 3502;'));
fs.writeFileSync(path.join(DIR, 'config.json'), JSON.stringify({ adminPass: ADMIN_PASS, smtp: { user: 'keep@qq.com', pass: 'keepsecret' } }, null, 2));
fs.writeFileSync(path.join(DIR, 'data.json'), JSON.stringify({ posts: [], users: [], messages: [], friendRequests: [], friends: [], orders: [], entitlements: [] }, null, 2));

const priv = fs.readFileSync(path.join(DIR, 'test_private.pem'), 'utf8');
const pub = fs.readFileSync(path.join(DIR, 'test_public.pem'), 'utf8');

let pass = 0, fail = 0;
const ck = (name, cond, extra) => {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); }
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = async (p, obj) => {
  const r = await fetch(BASE + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
  return { status: r.status, d: await r.json() };
};
const get = async p => { const r = await fetch(BASE + p); return { status: r.status, d: await r.json() }; };

const srv = spawn(process.execPath, [path.join(DIR, 'server.js')], { env: { ...process.env, PORT: '3101' }, stdio: ['ignore', 'pipe', 'pipe'] });
const gw = spawn(process.execPath, [path.join(DIR, 'mock_gateway.js')], { env: { ...process.env, MOCK_PAID: '1', MOCK_AMOUNT: '1.00' }, stdio: ['ignore', 'pipe', 'pipe'] });
let srvLog = '', gwLog = '';
srv.stdout.on('data', c => srvLog += c); srv.stderr.on('data', c => srvLog += c);
gw.stdout.on('data', c => gwLog += c); gw.stderr.on('data', c => gwLog += c);

async function waitReady() {
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(BASE + '/api/data'); if (r.ok) return true; } catch (e) {}
    await sleep(150);
  }
  return false;
}

try {
  if (!await waitReady()) throw new Error('服务没起来: ' + srvLog + gwLog);
  console.log('\n=== 1. 好友关系准备 ===');
  ck('注册 A', (await post('/api/user', { account: A, name: '小A' })).d.ok);
  ck('注册 B', (await post('/api/user', { account: B, name: '小B' })).d.ok);
  const fr = await post('/api/friend/request', { from: A, to: B, fromName: '小A', note: '一起看演出' });
  ck('A 发出好友申请', fr.d.ok, fr.d);
  const inboxB = await get('/api/friend/inbox?me=' + encodeURIComponent(B));
  ck('B 收件箱能看到申请', inboxB.d.incoming.length === 1 && inboxB.d.incoming[0].from === A, inboxB.d);
  const un0 = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('未读统计含待处理申请数', un0.d.inbox === 1, un0.d);
  const hd = await post('/api/friend/handle', { me: B, id: inboxB.d.incoming[0].id, accept: true });
  ck('B 同意后成为好友', hd.d.ok && hd.d.accepted, hd.d);
  const un0b = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('处理后申请数归零', un0b.d.inbox === 0, un0b.d);

  console.log('\n=== 2. 未读消息 ===');
  const noFriend = await post('/api/chat/send', { from: A, to: 'stranger@test.com', text: '不该发出去' });
  ck('非好友不能发消息', noFriend.d.ok === false, noFriend.d);
  const send1 = await post('/api/chat/send', { from: A, to: B, text: '周六见？' });
  ck('好友可发消息', send1.d.ok, send1.d);
  ck('新消息带 readBy:[]', Array.isArray(send1.d.message.readBy) && send1.d.message.readBy.length === 0, send1.d.message);
  const u1 = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('B 未读总数 = 1', u1.d.total === 1, u1.d);
  ck('B 对 A 的会话未读 = 1', u1.d.per[A] === 1, u1.d);
  ck('返回最新消息文本', u1.d.latest && u1.d.latest.text === '周六见？', u1.d.latest);
  ck('返回会话预览', u1.d.lastText[A] && u1.d.lastText[A].text === '周六见？', u1.d.lastText);
  const uA = await get('/api/chat/unread?me=' + encodeURIComponent(A));
  ck('发送方 A 没有未读', uA.d.total === 0, uA.d);
  const u2 = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('只查询不会误标已读', u2.d.total === 1, u2.d);

  // 老数据兼容：直接往 data.json 塞一条没有 readBy 的历史消息
  const dbPath = path.join(DIR, 'data.json');
  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  db.messages.push({ from: A, to: B, text: '历史老消息', time: Date.now() - 60000 });
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
  const u3 = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('旧消息不误报未读', u3.d.total === 1 && u3.d.lastText[A].text === '周六见？', u3.d);

  console.log('\n=== 3. 已读 ===');
  const readChat = await get('/api/chat?me=' + encodeURIComponent(B) + '&other=' + encodeURIComponent(A));
  ck('打开会话能拿到消息', readChat.d.messages.length === 2, readChat.d.messages.length);
  const u4 = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('打开会话后自动已读', u4.d.total === 0, u4.d);
  await post('/api/chat/send', { from: A, to: B, text: '第二条' });
  const u5 = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('新消息重新变未读 = 1', u5.d.total === 1, u5.d);
  const rd = await post('/api/chat/read', { me: B, other: A });
  ck('显式已读接口生效', rd.d.ok && rd.d.cleared === 1, rd.d);
  const u6 = await get('/api/chat/unread?me=' + encodeURIComponent(B));
  ck('已读后归零', u6.d.total === 0, u6.d);
  const u7 = await get('/api/chat/unread?me=' + encodeURIComponent(A));
  ck('已读只影响本人（A 仍为 0）', u7.d.total === 0, u7.d);

  console.log('\n=== 4. 管理端收款配置（真正接上支付宝 API 的最后一环） ===');
  const noAuth = await get('/api/admin/pay-config');
  ck('未登录不能读配置', noAuth.status === 401, noAuth.status);
  const login = await fetch(BASE + '/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: ADMIN_PASS }) });
  const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
  ck('管理员登录成功', (await login.json()).ok && !!cookie, cookie);
  const H = { Cookie: cookie, 'Content-Type': 'application/json' };
  const cfg0 = await (await fetch(BASE + '/api/admin/pay-config', { headers: H })).json();
  ck('初始为体验模式', cfg0.ok && cfg0.configured === false, cfg0);
  const badKey = await (await fetch(BASE + '/api/admin/pay-config', { method: 'POST', headers: H, body: JSON.stringify({ privateKey: 'not-a-key' }) })).json();
  ck('错误密钥被拒绝', badKey.ok === false && /格式/.test(badKey.error || ''), badKey);
  const save = await (await fetch(BASE + '/api/admin/pay-config', { method: 'POST', headers: H,
    body: JSON.stringify({ appId: '2021000000000001', privateKey: priv, alipayPublicKey: pub, sandbox: true, gateway: GW, sellerId: '' }) })).json();
  ck('保存密钥后开启真实收款', save.ok && save.configured === true, save);
  const fileCfg = JSON.parse(fs.readFileSync(path.join(DIR, 'config.json'), 'utf8'));
  ck('原有管理密码未被覆盖', fileCfg.adminPass === ADMIN_PASS, fileCfg.adminPass);
  ck('原有邮箱配置未被覆盖', fileCfg.smtp && fileCfg.smtp.user === 'keep@qq.com', fileCfg.smtp);
  const pc = await get('/api/pay/config');
  ck('用户页可见收款已开启', pc.d.configured === true && pc.d.sandbox === true, pc.d);
  const cfg1 = await (await fetch(BASE + '/api/admin/pay-config', { headers: H })).json();
  ck('配置回显不含私钥明文', cfg1.hasPrivateKey && !('privateKey' in cfg1), Object.keys(cfg1));

  console.log('\n=== 5. 真实下单 / 回调 / 权益 ===');
  const demo = await post('/api/pay/create', { account: A, sku: 'aurora' });
  ck('生成支付宝收银台表单', demo.d.ok && /alipaySubmitForm/.test(demo.d.paymentHtml || ''), demo.d);
  ck('订单金额正确', demo.d.amount === '1.00', demo.d.amount);
  const no = demo.d.outTradeNo;
  const status0 = await get('/api/pay/status?no=' + encodeURIComponent(no));
  ck('查单走模拟网关并确认已付款', status0.d.status === 'PAID', status0.d);
  await sleep(120);
  const ent = await get('/api/pay/entitlements?me=' + encodeURIComponent(A));
  ck('权益已发放到本人账号', ent.d.frames && ent.d.frames.indexOf('aurora') >= 0, ent.d);
  const dup = await post('/api/pay/create', { account: A, sku: 'aurora' });
  ck('已解锁不重复收费', dup.d.ok === false && dup.d.already === true, dup.d);
  const signStr = p => Object.keys(p).filter(k => k !== 'sign' && k !== 'sign_type' && p[k] !== '' && p[k] != null)
    .sort().map(k => k + '=' + p[k]).join('&');
  const np = { app_id: '2021000000000001', charset: 'utf-8', method: 'alipay.trade.page.pay.notify',
    out_trade_no: no, trade_no: 'MOCK_TRADE_NOTIFY', trade_status: 'TRADE_SUCCESS', total_amount: '1.00',
    sign_type: 'RSA2', timestamp: '2026-12-05 22:00:00', version: '1.0', notify_type: 'trade_status_sync' };
  np.sign = crypto.createSign('RSA-SHA256').update(signStr(np), 'utf8').sign(priv, 'base64');
  const notifyRes = await fetch(BASE + '/api/pay/notify', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(np).toString() });
  ck('异步通知验签通过并回 success', (await notifyRes.text()).trim() === 'success');
  const badNp = { ...np, total_amount: '0.01' };
  delete badNp.sign;
  badNp.sign = crypto.createSign('RSA-SHA256').update(signStr(badNp), 'utf8').sign(priv, 'base64');
  const badRes = await fetch(BASE + '/api/pay/notify', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(badNp).toString() });
  ck('金额不符的通知被拒绝', (await badRes.text()).trim() === 'fail');

  console.log('\n=== 6. 关回体验模式 & 页面标记 ===');
  const clr = await (await fetch(BASE + '/api/admin/pay-config', { method: 'POST', headers: H, body: JSON.stringify({ clear: true }) })).json();
  ck('可一键关闭真实收款', clr.ok && clr.configured === false, clr);
  const pc2 = await get('/api/pay/config');
  ck('关闭后用户页回到体验模式', pc2.d.configured === false, pc2.d);
  const page = await (await fetch(BASE + '/')).text();
  ck('页面含未读提醒版本标记', page.includes('SF_NOTIFY_2026'));
  ck('页面含装扮与收款', page.includes('SF_AVATAR_PAY_2026'));
  ck('页面含未读接口调用', page.includes('/api/chat/unread'));
  const adminPage = await (await fetch(BASE + '/admin.html')).text();
  ck('管理页含收款设置入口', adminPage.includes('收款设置') && adminPage.includes('savePayCfg'));
  ck('首页数据完好', (await get('/api/data')).d.posts !== undefined);

  console.log('\n=== 结果 ===');
  console.log('通过 ' + pass + ' 项，失败 ' + fail + ' 项');
  if (gwLog) console.log('网关日志:\n' + gwLog.trim());
  if (fail) process.exitCode = 1;
} catch (e) {
  console.error('测试异常:', e);
  console.error('服务日志:', srvLog);
  process.exitCode = 1;
} finally {
  srv.kill(); gw.kill();
}

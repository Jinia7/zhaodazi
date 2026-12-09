import fs from 'node:fs';
import crypto from 'node:crypto';

const B = 'http://127.0.0.1:3399';
const pub = fs.readFileSync(new URL('./test_public.pem', import.meta.url), 'utf8');
const priv = fs.readFileSync(new URL('./test_private.pem', import.meta.url), 'utf8');
const signStr = p => Object.keys(p)
  .filter(k => k !== 'sign' && k !== 'sign_type' && p[k] !== '' && p[k] != null)
  .sort().map(k => k + '=' + p[k]).join('&');
const verify = p => { try { return crypto.createVerify('RSA-SHA256').update(signStr(p), 'utf8')
  .verify(pub, String(p.sign || ''), 'base64'); } catch (e) { return false; } };
const sign = p => crypto.createSign('RSA-SHA256').update(signStr(p), 'utf8').sign(priv, 'base64');
const get = async p => (await fetch(B + p)).json();
const post = async (p, obj) => (await fetch(B + p, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj)
})).json();

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  PASS  ' + name + (extra ? '  ' + extra : '')); }
  else { fail++; console.log('  FAIL  ' + name + '  ' + extra); }
};

console.log('=== 1. 收款配置 ===');
const cfg = await get('/api/pay/config');
ok('configured=true', cfg.configured === true, JSON.stringify({configured:cfg.configured,sandbox:cfg.sandbox}));
ok('沙箱环境', cfg.sandbox === true);
ok('5 个限定商品', (cfg.skus || []).length === 5, cfg.skus.map(s => s.id + ':' + s.price).join(','));
ok('密钥不泄露', !JSON.stringify(cfg).includes('PRIVATE KEY'));

console.log('=== 2. 创建订单 + 支付宝官方表单签名 ===');
const create = await post('/api/pay/create', { account: 'TestUser@QQ.com', sku: 'aurora' });
ok('下单成功', create.ok === true, create.error || '');
const html = create.paymentHtml || '';
const action = ((html.match(/action="([^"]+)"/) || [])[1] || '')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const biz = ((html.match(/name="biz_content" value="([^"]*)"/) || [])[1] || '')
  .replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const qp = {};
new URL(action).searchParams.forEach((v, k) => { qp[k] = v; });
qp.biz_content = biz;
ok('表单指向模拟网关', action.startsWith('http://127.0.0.1:3501/gateway.do'), action.slice(0, 60));
ok('method = alipay.trade.page.pay', qp.method === 'alipay.trade.page.pay');
ok('sign_type = RSA2', qp.sign_type === 'RSA2');
ok('RSA2 请求签名可被公钥验证', verify(qp), 'sign=' + String(qp.sign || '').slice(0, 16) + '…');
qp.total_amount = '99.99';
ok('篡改金额后签名失效', verify(qp) === false);
delete qp.total_amount;
let b = {}; try { b = JSON.parse(biz); } catch (e) {}
ok('product_code = FAST_INSTANT_TRADE_PAY', b.product_code === 'FAST_INSTANT_TRADE_PAY');
ok('金额由服务端定价 1.00', b.total_amount === '1.00');
ok('订单号与返回一致', b.out_trade_no === create.outTradeNo);
ok('return_url 带订单号', String(qp.return_url || '').includes(create.outTradeNo), qp.return_url || '');
ok('未配 notify_url 时正确省略', !qp.notify_url);

console.log('=== 3. 主动查单确认支付（支付结果依据）===');
const st = await get('/api/pay/status?no=' + encodeURIComponent(create.outTradeNo));
ok('查单返回 PAID', st.status === 'PAID', JSON.stringify(st));
ok('响应验签通过', st.verified === undefined || st.verified === true);
const ents = await get('/api/pay/entitlements?me=' + encodeURIComponent('testuser@qq.com'));
ok('权益按小写账号发放', (ents.frames || []).includes('aurora'), JSON.stringify(ents.frames));
const ents2 = await get('/api/pay/entitlements?me=other@qq.com');
ok('其他账号看不到该权益', !(ents2.frames || []).includes('aurora'));

console.log('=== 4. 重复下单保护 ===');
const dup = await post('/api/pay/create', { account: 'testuser@qq.com', sku: 'aurora' });
ok('已解锁不重复收费', dup.ok === false && dup.already === true, JSON.stringify(dup));

console.log('=== 5. 异步通知验签与幂等 ===');
const cr2 = await post('/api/pay/create', { account: 'notify@qq.com', sku: 'gold' });
ok('第二笔订单创建', cr2.ok === true, cr2.error || '');
const notify = {
  notify_type: 'trade_status_sync', notify_id: 'N' + Date.now(),
  app_id: '2024001234567890', sign_type: 'RSA2',
  out_trade_no: cr2.outTradeNo, trade_no: 'TRADE_NOTIFY_1',
  trade_status: 'TRADE_SUCCESS', total_amount: '3.00',
  seller_id: '2088000000000001', gmt_payment: '2026-12-05 21:00:00'
};
notify.sign = sign(notify);
const nr = await fetch(B + '/api/pay/notify', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(notify).toString()
});
ok('验签通过返回 success', (await nr.text()).trim() === 'success');
const e3 = await get('/api/pay/entitlements?me=notify@qq.com');
ok('通知后权益已发放', (e3.frames || []).includes('gold'), JSON.stringify(e3.frames));
const nr2 = await fetch(B + '/api/pay/notify', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(notify).toString()
});
ok('重复通知仍返回 success（幂等）', (await nr2.text()).trim() === 'success');
const d = await get('/api/data');
ok('权益不重复记账', d.entitlements.filter(e => e.account === 'notify@qq.com' && e.sku === 'gold').length === 1);
const bad = Object.assign({}, notify, { total_amount: '999.00' });
const br = await fetch(B + '/api/pay/notify', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(bad).toString()
});
ok('篡改金额签名失效 → fail', (await br.text()).trim() === 'fail');
const refund = Object.assign({}, notify, { trade_status: 'TRADE_SUCCESS', gmt_refund: '2026-12-05 22:00:00', refund_fee: '3.00' });
delete refund.sign; refund.sign = sign(refund);
await fetch(B + '/api/pay/notify', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(refund).toString()
});
const cr3 = await post('/api/pay/create', { account: 'refundonly@qq.com', sku: 'bloom' });
const refund2 = Object.assign({}, notify, { out_trade_no: cr3.outTradeNo, total_amount: '1.00', gmt_refund: 'x', refund_fee: '1.00' });
delete refund2.sign; refund2.sign = sign(refund2);
await fetch(B + '/api/pay/notify', {
  method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams(refund2).toString()
});
const e4 = await get('/api/pay/entitlements?me=refundonly@qq.com');
ok('退款通知不会误判为付款成功', !(e4.frames || []).includes('bloom'));

console.log('=== 6. 回跳页与原有功能 ===');
const rp = await fetch(B + '/pay/return?no=' + create.outTradeNo);
const rpText = await rp.text();
ok('回跳页 HTTP 200', rp.status === 200);
ok('回跳页不直接判定成功', rpText.includes('正在确认支付结果') && rpText.includes('/api/pay/status'));
const data = await get('/api/data');
ok('原有数据结构完好', Array.isArray(data.posts) && Array.isArray(data.users) && Array.isArray(data.friends));
ok('订单已标记 PAID', (data.orders || []).some(o => o.outTradeNo === create.outTradeNo && o.status === 'PAID'));
const fr = await get('/api/friends?me=test@qq.com');
ok('好友接口未受影响', Array.isArray(fr.friends), JSON.stringify(fr));
const adm = await get('/api/admin/session');
ok('管理后台未受影响', adm.ok === false);

console.log('\n结果: ' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);

/* 本地模拟支付宝网关：校验请求签名 + 返回带签名的查单响应 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const priv = fs.readFileSync(path.join(__dirname, 'test_private.pem'), 'utf8');
const pub  = fs.readFileSync(path.join(__dirname, 'test_public.pem'), 'utf8');
const PORT = 3502;

function signStr(params) {
  return Object.keys(params)
    .filter(k => k !== 'sign' && k !== 'sign_type' && params[k] !== '' && params[k] != null)
    .sort().map(k => k + '=' + params[k]).join('&');
}

const server = http.createServer((req, res) => {
  let raw = '';
  req.on('data', c => raw += c);
  req.on('end', () => {
    const p = {};
    new URLSearchParams(raw).forEach((v, k) => { p[k] = v; });
    let reqVerify = false;
    try {
      reqVerify = crypto.createVerify('RSA-SHA256').update(signStr(p), 'utf8')
        .verify(pub, String(p.sign || ''), 'base64');
    } catch (e) {}
    console.log('[mock] method=' + p.method + ' 请求验签=' + (reqVerify ? 'OK' : 'FAIL') + ' biz=' + (p.biz_content || ''));

    let response;
    const biz = (() => { try { return JSON.parse(p.biz_content || '{}'); } catch (e) { return {}; } })();
    if (p.method === 'alipay.trade.query') {
      const paid = process.env.MOCK_PAID !== '0';
      response = paid ? {
        code: '10000', msg: 'Success', trade_no: 'MOCK_TRADE_2026',
        out_trade_no: biz.out_trade_no, trade_status: 'TRADE_SUCCESS',
        total_amount: process.env.MOCK_AMOUNT || '1.00',
        seller_id: '2088000000000001', buyer_logon_id: 'test***@qq.com'
      } : { code: '10000', msg: 'Success', out_trade_no: biz.out_trade_no, trade_status: 'WAIT_BUYER_PAY' };
    } else {
      response = { code: '40004', msg: 'Unsupported method', sub_code: 'mock' };
    }
    const node = JSON.stringify(response);
    let sign = '';
    if (process.env.MOCK_BAD_SIGN === '1') sign = 'BADSIGNATURE';
    else sign = crypto.createSign('RSA-SHA256').update(node, 'utf8').sign(priv, 'base64');
    const body = '{"alipay_trade_query_response":' + node + ',"sign":"' + sign + '"}';
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(body);
  });
});
server.listen(PORT, () => console.log('模拟支付宝网关已启动: http://127.0.0.1:' + PORT));

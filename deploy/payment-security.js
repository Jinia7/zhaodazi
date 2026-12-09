'use strict';
const crypto = require('node:crypto');

// OpenAPI 请求签名包含 sign_type；异步通知验签排除 sign 和 sign_type。
function canonical(params, notification = false) {
  return Object.keys(params).filter(k => k !== 'sign' && (!notification || k !== 'sign_type')
    && params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .sort().map(k => k + '=' + params[k]).join('&');
}
function cents(value) {
  const s = String(value);
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return null;
  const [whole, fraction = ''] = s.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
function matches(order, params, cfg, notification) {
  return !!order && order.appId === cfg.appId && order.sandbox === cfg.sandbox
    && params.out_trade_no === order.outTradeNo
    && typeof params.trade_no === 'string' && params.trade_no.length > 0
    && (!order.tradeNo || order.tradeNo === params.trade_no)
    && cents(params.total_amount) !== null && cents(params.total_amount) === cents(order.amount)
    && (!notification || params.app_id === cfg.appId)
    && (!cfg.sellerId || params.seller_id === cfg.sellerId);
}
function issueSession(account, secret) {
  const data = Buffer.from(JSON.stringify({account, exp: Date.now() + 7 * 86400000})).toString('base64url');
  return data + '.' + crypto.createHmac('sha256', secret).update('pay-session:' + data).digest('base64url');
}
function sessionAccount(authorization, secret) {
  try {
    const [data, sign, extra] = String(authorization || '').replace(/^Bearer /, '').split('.');
    if (!data || !sign || extra || data.length > 2048) return '';
    const expected = crypto.createHmac('sha256', secret).update('pay-session:' + data).digest();
    const actual = Buffer.from(sign, 'base64url');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) return '';
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString());
    return payload.exp > Date.now() && typeof payload.account === 'string' ? payload.account : '';
  } catch { return ''; }
}
function validatedConfig(cfg) {
  if (!['alipay.trade.page.pay', 'alipay.trade.wap.pay'].includes(cfg.method)) return '请选择已签约的网站支付产品';
  if (cfg.nowpay.enabled) return '即刻收需单独核验商品与权益契约，请先关闭即刻收并配置网站支付';
  const gateway = cfg.sandbox ? 'https://openapi-sandbox.dl.alipaydev.com/gateway.do' : 'https://openapi.alipay.com/gateway.do';
  if (cfg.gateway !== gateway) return '网关地址与沙箱/正式环境不匹配';
  if (!cfg.appId || !cfg.privateKey || !cfg.alipayPublicKey) return '请配置应用 ID、应用私钥和支付宝公钥';
  if (!cfg.sandbox && !cfg.sellerId) return '正式收款需配置收款账号 sellerId';
  for (const key of ['notifyUrl', 'returnUrl']) {
    try {
      const url = new URL(cfg[key]);
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash
        || (!cfg.sandbox && url.protocol !== 'https:')) return '请配置有效的通知与回跳地址，正式环境使用 HTTPS';
      if (key === 'notifyUrl' && url.pathname !== '/api/pay/notify') return '通知地址路径必须为 /api/pay/notify';
      if (key === 'returnUrl' && url.pathname !== '/pay/return') return '回跳地址路径必须为 /pay/return';
    } catch { return '请配置完整的通知与回跳地址'; }
  }
  return '';
}
module.exports = {canonical, cents, matches, issueSession, sessionAccount, validatedConfig};

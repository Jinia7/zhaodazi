# -*- coding: utf-8 -*-
"""按支付宝 AI 付 Vibe Pay 官方契约，给 server.js 注入网页收款能力。"""
import io, sys, hashlib

P = '管理端口发布/server.js'
h = io.open(P, encoding='utf-8').read()
orig = h
calls = []
def rep(a, b, tag, count=1):
    global h
    n = h.count(a)
    if n != count:
        raise SystemExit('FAIL[%s] count=%d expect=%d :: %s' % (tag, n, count, a[:70]))
    h = h.replace(a, b, count)
    calls.append(tag)

# ---------- 1) https 依赖 ----------
rep("const crypto = require('crypto');",
    "const crypto = require('crypto');\nconst https = require('https');", 'https')

# ---------- 2) SEED 增加订单与权益 ----------
rep("  friends: []           // 好友关系：{pair,b,a,time}，pair 为两账号排序后拼接\n};",
    "  friends: [],           // 好友关系：{pair,b,a,time}，pair 为两账号排序后拼接\n"
    "  orders: [],            // 收款订单：{outTradeNo,account,sku,subject,amount,status,time}\n"
    "  entitlements: []       // 已解锁权益：{account,sku,outTradeNo,tradeNo,time}\n};", 'seed')

# ---------- 3) load() 补齐字段 ----------
rep("    if (!Array.isArray(d.friends)) d.friends = [];\n    return d;",
    "    if (!Array.isArray(d.friends)) d.friends = [];\n"
    "    if (!Array.isArray(d.orders)) d.orders = [];\n"
    "    if (!Array.isArray(d.entitlements)) d.entitlements = [];\n"
    "    return d;", 'load')

# ---------- 4) 支付核心模块 ----------
PAY_MODULE = r'''
/* ========== 支付宝 AI 付 · Vibe Pay（AI 网页应用收款） ==========
   官方契约（@alipay/alipay-aipay v2.0.3）：
     · 下单 alipay.trade.page.pay —— 必须页面表单跳转，product_code=FAST_INSTANT_TRADE_PAY
     · 支付结果依据：验签通过的异步通知 或 alipay.trade.query 主动查单
     · 查单状态：TRADE_SUCCESS / TRADE_FINISHED 才算已支付
   本实现零第三方依赖，仅用 Node 内置 crypto / https。
*/
const PAY_GW_PROD = 'https://openapi.alipay.com/gateway.do';
const PAY_GW_SANDBOX = 'https://openapi-sandbox.dl.alipaydev.com/gateway.do';

// 商品与价格由服务端定义，前端传入的金额一律不采信
const FRAME_SKUS = {
  aurora: {name:'极光流光', price:'1.00', desc:'双色光环缓缓流动'},
  galaxy: {name:'星河碎钻', price:'2.00', desc:'细闪星点环绕'},
  gold:   {name:'鎏金细边', price:'3.00', desc:'暖金描边与柔光'},
  neon:   {name:'霓虹脉冲', price:'2.00', desc:'冷暖渐变呼吸光'},
  bloom:  {name:'花信风',   price:'1.00', desc:'柔粉花瓣轻环'}
};

function payCfg(){
  let c = {};
  try { c = (loadConfig().alipay) || {}; } catch(e){}
  const env = process.env;
  const pick = (k,f) => {
    const v = env[k];
    if (v !== undefined && String(v).trim() !== '') return String(v).trim();
    if (f !== undefined && f !== null && String(f).trim() !== '') return String(f).trim();
    return '';
  };
  const sandboxRaw = pick('ALIPAY_SANDBOX', c.sandbox);
  const sandbox = sandboxRaw ? /^(1|true|yes)$/i.test(sandboxRaw) : true;
  const appId = pick('AIPAY_APP_ID', c.appId);
  const privateKey = pick('AIPAY_PRIVATE_KEY', c.privateKey);
  const alipayPublicKey = pick('AIPAY_ALIPAY_PUBLIC_KEY', c.alipayPublicKey);
  return {
    appId, privateKey, alipayPublicKey,
    sellerId: pick('ALIPAY_SELLER_ID', c.sellerId),
    sandbox,
    gateway: sandbox ? PAY_GW_SANDBOX : PAY_GW_PROD,
    notifyUrl: pick('ALIPAY_NOTIFY_URL', c.notifyUrl),
    returnUrl: pick('ALIPAY_RETURN_URL', c.returnUrl),
    ready: !!(appId && privateKey && alipayPublicKey)
  };
}
function payKeyPem(raw, kind){
  const s = String(raw||'').trim();
  if (s.indexOf('-----BEGIN ') === 0) return s.replace(/\r/g,'');
  const clean = s.replace(/\s+/g,'');
  const lines = clean.match(/.{1,64}/g) || [];
  const label = kind === 'public' ? 'PUBLIC KEY' : (kind === 'pkcs1' ? 'RSA PRIVATE KEY' : 'PRIVATE KEY');
  return '-----BEGIN '+label+'-----\n'+lines.join('\n')+'\n-----END '+label+'-----\n';
}
function payPrivatePem(raw){
  const s = String(raw||'').trim();
  if (s.indexOf('-----BEGIN ') === 0) return s.replace(/\r/g,'');
  for (const kind of ['pkcs8','pkcs1']) {
    const p = payKeyPem(s, kind);
    try { crypto.createPrivateKey(p); return p; } catch(e){}
  }
  return payKeyPem(s, 'pkcs1');
}
function payPublicPem(raw){
  const s = String(raw||'').trim();
  if (s.indexOf('-----BEGIN ') === 0) return s.replace(/\r/g,'');
  return payKeyPem(s, 'public');
}
function paySignString(params){
  return Object.keys(params)
    .filter(k => k !== 'sign' && k !== 'sign_type' && params[k] !== '' && params[k] !== undefined && params[k] !== null)
    .sort().map(k => k + '=' + params[k]).join('&');
}
function paySign(params, cfg){
  return crypto.createSign('RSA-SHA256').update(paySignString(params),'utf8')
    .sign(payPrivatePem(cfg.privateKey),'base64');
}
function payVerifySign(params, cfg){
  try {
    return crypto.createVerify('RSA-SHA256').update(paySignString(params),'utf8')
      .verify(payPublicPem(cfg.alipayPublicKey), String(params.sign||''), 'base64');
  } catch(e){ return false; }
}
function payTimestamp(){
  return new Date(Date.now() + 8*3600*1000).toISOString().replace('T',' ').slice(0,19);
}
function payCommon(cfg, method, biz, extra){
  const p = {
    app_id: cfg.appId, method: method, format: 'JSON', charset: 'utf-8',
    sign_type: 'RSA2', timestamp: payTimestamp(), version: '1.0',
    biz_content: JSON.stringify(biz)
  };
  Object.assign(p, extra || {});
  p.sign = paySign(p, cfg);
  return p;
}
const payEsc = s => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function payPageForm(cfg, order, returnUrl, notifyUrl){
  const extra = {};
  if (returnUrl) extra.return_url = returnUrl;
  if (notifyUrl) extra.notify_url = notifyUrl;   // 无公网通知地址时省略，靠主动查单兜底
  const p = payCommon(cfg, 'alipay.trade.page.pay', {
    out_trade_no: order.outTradeNo,
    total_amount: order.amount,
    subject: order.subject,
    product_code: 'FAST_INSTANT_TRADE_PAY'
  }, extra);
  const q = Object.keys(p).filter(k => k !== 'biz_content')
    .map(k => encodeURIComponent(k)+'='+encodeURIComponent(p[k])).join('&');
  return '<form id="alipaySubmitForm" name="punchout_form" method="post" action="'+payEsc(cfg.gateway+'?'+q)+'">'
       + '<input type="hidden" name="biz_content" value="'+payEsc(p.biz_content)+'">'
       + '<input type="submit" value="立即支付" style="display:none"></form>';
}
// 主动查单：响应节点原文验签，避免 JSON 重新序列化破坏签名内容
function payGatewayRequest(cfg, method, biz){
  return new Promise((resolve, reject) => {
    let body;
    try { const p = payCommon(cfg, method, biz);
      body = Object.keys(p).map(k => encodeURIComponent(k)+'='+encodeURIComponent(p[k])).join('&'); }
    catch(e){ return reject(e); }
    const g = new URL(cfg.gateway);
    const req = https.request({
      hostname: g.hostname, port: 443, path: g.pathname + g.search, method: 'POST',
      headers: {'Content-Type':'application/x-www-form-urlencoded;charset=utf-8','Content-Length':Buffer.byteLength(body)}
    }, res => {
      let raw = ''; res.setEncoding('utf8');
      res.on('data', c => raw += c);
      res.on('end', () => {
        try {
          const outer = JSON.parse(raw);
          const key = method.replace(/\./g,'_') + '_response';
          const marker = '"'+key+'"';
          const idx = raw.indexOf(marker);
          let node = null;
          if (idx >= 0) {
            let st = raw.indexOf('{', idx + marker.length);
            if (st >= 0) {
              let depth=0, inStr=false, esc=false, end=-1;
              for (let i=st; i<raw.length; i++){
                const ch = raw[i];
                if (inStr) { if (esc) esc=false; else if (ch==='\\') esc=true; else if (ch==='"') inStr=false; continue; }
                if (ch === '"') { inStr = true; continue; }
                if (ch === '{') depth++;
                else if (ch === '}') { depth--; if (depth === 0) { end = i+1; break; } }
              }
              if (end > 0) node = raw.slice(st, end);
            }
          }
          let verified = false;
          if (node && outer.sign) {
            try { verified = crypto.createVerify('RSA-SHA256').update(node,'utf8')
              .verify(payPublicPem(cfg.alipayPublicKey), String(outer.sign), 'base64'); } catch(e){}
          }
          resolve({ response: outer[key] || {}, verified: verified, sign: outer.sign || '' });
        } catch(e){ reject(e); }
      });
    });
    req.on('error', reject);
    req.setTimeout(12000, () => req.destroy(new Error('gateway timeout')));
    req.write(body); req.end();
  });
}
function payOrderNo(){
  return 'SF' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(3).toString('hex').toUpperCase();
}
function payGrant(data, order, tradeNo){
  const acc = normAccount(order.account);
  if (!(data.entitlements||[]).some(e => e && normAccount(e.account) === acc && e.sku === order.sku)) {
    data.entitlements.push({account:acc, sku:order.sku, outTradeNo:order.outTradeNo, tradeNo:tradeNo||'', time:Date.now()});
  }
  if (order.status !== 'PAID') { order.status = 'PAID'; order.paidAt = Date.now(); order.tradeNo = tradeNo||''; }
}
function paidStatus(tradeStatus){
  return tradeStatus === 'TRADE_SUCCESS' || tradeStatus === 'TRADE_FINISHED';
}
function readFormBody(req, cb){
  let body = '';
  req.on('data', c => { body += c; if (body.length > 1e6) req.destroy(); });
  req.on('end', () => {
    const out = {};
    try { new URLSearchParams(body).forEach((v,k) => { out[k] = v; }); } catch(e){}
    cb(out);
  });
}
// 同步回跳页：只作支付结束提示，绝不据此判定成功；结果一律由服务端查单确认
function payReturnPage(){
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
    + '<meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<title>支付结果确认 · 同频</title><style>'
    + '*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;'
    + 'background:#FBFAF8;color:#24211F;font:15px/1.7 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif}'
    + '.c{width:min(92vw,420px);background:#fff;border:1px solid #EAE2D8;border-radius:24px;padding:34px 28px;'
    + 'text-align:center;box-shadow:0 8px 30px rgba(60,40,20,.06)}'
    + '.b{display:inline-block;font-size:12px;font-weight:800;color:#6B4FD8;background:#EFEAFF;border-radius:99px;padding:6px 13px}'
    + 'h1{font-size:23px;margin:18px 0 6px}p{color:#8C7A67;font-size:13px;margin:0 0 22px}'
    + '.s{font-size:14px;font-weight:700;margin:14px 0}a{display:block;margin-top:18px;text-decoration:none;'
    + 'background:#24211F;color:#fff;border-radius:99px;padding:13px;font-weight:700}'
    + '</style></head><body><div class="c"><span class="b">✦ 同频 · 头像装扮</span>'
    + '<h1>正在确认支付结果</h1><p>付款结果以支付宝的交易状态为准，请稍候几秒。</p>'
    + '<div class="s" id="st">查询中…</div><a href="/">返回同频 ↗</a></div>'
    + '<script>(function(){var q=new URLSearchParams(location.search);var no=q.get("no");'
    + 'if(!no){document.getElementById("st").textContent="未找到订单，可返回同频重新选择";return;}'
    + 'var n=0;function tick(){fetch("/api/pay/status?no="+encodeURIComponent(no)).then(function(r){return r.json();})'
    + '.then(function(d){if(d.status==="PAID"){document.getElementById("st").textContent="✓ 已解锁，回到同频就能用啦";return;}'
    + 'if(++n<40){setTimeout(tick,2000);}else{document.getElementById("st").textContent="还没查到付款记录，稍后回同频再看看";}})'
    + '.catch(function(){if(++n<40)setTimeout(tick,2000);});}tick();})();<\/script></body></html>';
}
'''

rep("const MIME = {'.html':'text/html; charset=utf-8'", PAY_MODULE + "\nconst MIME = {'.html':'text/html; charset=utf-8'", 'module')

# ---------- 5) 路由 ----------
ROUTES = r'''
  // ===== 支付宝 AI 付 · 收款 =====
  if (urlPath === '/api/pay/config' && req.method === 'GET') {
    const cfg = payCfg();
    return json(res, 200, {
      ok: true, configured: cfg.ready, sandbox: cfg.sandbox,
      skus: Object.keys(FRAME_SKUS).map(k => Object.assign({id:k}, FRAME_SKUS[k]))
    });
  }
  if (urlPath === '/api/pay/entitlements' && req.method === 'GET') {
    const me = normAccount(u.searchParams.get('me') || '');
    const data = load();
    return json(res, 200, {ok:true, frames: (data.entitlements||[])
      .filter(e => e && normAccount(e.account) === me).map(e => e.sku)});
  }
  if (urlPath === '/api/pay/create' && req.method === 'POST') {
    return readBody(req, obj => {
      const cfg = payCfg();
      const me = normAccount(obj && (obj.account || obj.me));
      const sku = String(obj && obj.sku || '');
      if (!me || !FRAME_SKUS[sku]) return json(res,400,{ok:false,error:'参数有误'});
      if (!cfg.ready) return json(res,200,{ok:false,configured:false,error:'收款能力尚未开通'});
      const data = load();
      // 已解锁不重复收费
      if ((data.entitlements||[]).some(e => e && normAccount(e.account)===me && e.sku===sku))
        return json(res,200,{ok:false,already:true,error:'这款已经解锁了'});
      // 同款存在待支付订单时复用，避免重复下单
      let order = (data.orders||[]).find(o => o && normAccount(o.account)===me && o.sku===sku && o.status==='PENDING');
      if (!order) {
        order = {
          outTradeNo: payOrderNo(), account: me, sku: sku,
          subject: '同频 · '+FRAME_SKUS[sku].name+' 头像框',
          amount: FRAME_SKUS[sku].price, status: 'PENDING', time: Date.now()
        };
        data.orders.push(order); save(data);
      }
      const host = String(req.headers.host || '');
      const base = (cfg.returnUrl ? cfg.returnUrl.replace(/\?.*$/,'') : (host ? 'http://'+host+'/pay/return' : ''));
      const returnUrl = base ? base + (base.indexOf('?')>=0 ? '&' : '?') + 'no=' + encodeURIComponent(order.outTradeNo) : '';
      try {
        const html = payPageForm(cfg, order, returnUrl, cfg.notifyUrl);
        return json(res,200,{ok:true, outTradeNo:order.outTradeNo, amount:order.amount,
          sandbox:cfg.sandbox, paymentHtml:html});
      } catch(e) {
        return json(res,200,{ok:false,error:'下单失败：'+e.message});
      }
    });
  }
  if (urlPath === '/api/pay/status' && req.method === 'GET') {
    const no = String(u.searchParams.get('no') || '');
    const data = load();
    const order = (data.orders||[]).find(o => o && o.outTradeNo === no);
    if (!order) return json(res,200,{ok:false,status:'UNKNOWN',error:'订单不存在'});
    if (order.status === 'PAID') return json(res,200,{ok:true,status:'PAID',sku:order.sku});
    const cfg = payCfg();
    if (!cfg.ready) return json(res,200,{ok:true,status:'PENDING'});
    payGatewayRequest(cfg, 'alipay.trade.query', {out_trade_no:no}).then(r => {
      const rp = r.response || {};
      const ok = r.verified && rp.code === '10000' && paidStatus(rp.trade_status)
        && String(rp.total_amount) === String(order.amount)
        && (!rp.seller_id || !cfg.sellerId || String(rp.seller_id) === String(cfg.sellerId));
      if (ok) {
        const d2 = load();
        const o2 = (d2.orders||[]).find(o => o && o.outTradeNo === no);
        if (o2) { payGrant(d2, o2, String(rp.trade_no||'')); save(d2); }
        return json(res,200,{ok:true,status:'PAID',sku:order.sku});
      }
      return json(res,200,{ok:true,status:rp.trade_status==='TRADE_CLOSED'?'CLOSED':'PENDING',
        verified:r.verified, tradeStatus:rp.trade_status||''});
    }).catch(e => json(res,200,{ok:true,status:'UNKNOWN',error:String(e.message||e)}));
    return;
  }
  if (urlPath === '/api/pay/notify' && req.method === 'POST') {
    return readFormBody(req, params => {
      const cfg = payCfg();
      const plain = text => { res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'}); res.end(text); };
      if (!cfg.ready || !payVerifySign(params, cfg)) { console.warn('[pay] 通知验签失败'); return plain('fail'); }
      if (String(params.app_id||'') !== cfg.appId) return plain('fail');
      if (cfg.sellerId && params.seller_id && String(params.seller_id) !== String(cfg.sellerId)) return plain('fail');
      // 退款 / 关单 / 分账通知不得判定为付款成功
      if (!paidStatus(params.trade_status) || params.out_biz_no || params.gmt_refund || params.refund_fee) return plain('success');
      const no = String(params.out_trade_no||'');
      const data = load();
      const order = (data.orders||[]).find(o => o && o.outTradeNo === no);
      if (!order) return plain('success');
      if (String(params.total_amount) !== String(order.amount)) return plain('fail');
      payGrant(data, order, String(params.trade_no||''));   // 幂等
      save(data);
      return plain('success');
    });
  }
  if (urlPath === '/pay/return' && req.method === 'GET') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    return res.end(payReturnPage());
  }
'''
rep("  if(urlPath === '/api/data' && req.method === 'GET') return json(res, 200, load());",
    "  if(urlPath === '/api/data' && req.method === 'GET') return json(res, 200, load());\n" + ROUTES, 'routes')

# ---------- 6) 启动日志 ----------
rep("  logConfig();   // 重启后立即确认环境变量 / config.json 是否正确加载",
    "  logConfig();   // 重启后立即确认环境变量 / config.json 是否正确加载\n"
    "  const _pc = payCfg();\n"
    "  console.log('支付宝 AI 付: ' + (_pc.ready ? ('已配置 · '+(_pc.sandbox?'沙箱':'正式')+'环境') : '未配置密钥 · 头像装扮走体验模式'));", 'log')

io.open(P, 'w', encoding='utf-8').write(h)
print('OK 替换步骤:', ', '.join(calls))
print('字节:', len(orig.encode('utf-8')), '->', len(h.encode('utf-8')))

const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const net = require('node:net');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const security = require('../deploy/payment-security');
const root = path.resolve(__dirname, '..');
const app = crypto.generateKeyPairSync('rsa', {modulusLength:2048});
const alipay = crypto.generateKeyPairSync('rsa', {modulusLength:2048});
const pem = (key, type) => key.export({type, format:'pem'});

test('签名规则、金额与登录令牌', () => {
  const params = {app_id:'test',sign_type:'RSA2',sign:'ignored',empty:'',zero:0};
  assert.equal(security.canonical(params),'app_id=test&sign_type=RSA2&zero=0');
  assert.equal(security.canonical(params,true),'app_id=test&zero=0');
  assert.equal(security.cents('6'),security.cents('6.00'));
  for(const amount of ['6.001','-6','NaN','6e0',''])assert.equal(security.cents(amount),null);
  const token=security.issueSession('buyer@example.com','secret');
  assert.equal(security.sessionAccount('Bearer '+token,'secret'),'buyer@example.com');
  assert.equal(security.sessionAccount('Bearer '+token+'x','secret'),'');
  assert.equal(security.sessionAccount('Bearer '+token,'another-secret'),'');
  const expired=Buffer.from(JSON.stringify({account:'buyer@example.com',exp:1})).toString('base64url');
  const sign=crypto.createHmac('sha256','secret').update('pay-session:'+expired).digest('base64url');
  assert.equal(security.sessionAccount('Bearer '+expired+'.'+sign,'secret'),'');
});

test('所有发布入口脚本有效、价格一致且无手动解锁入口', () => {
  const files=['index.html','deploy/index.html','deploy/mobile/index.html','deploy/admin/admin-src.html'];
  for(const file of files){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(match[1],{filename:file});
    if(file.includes('admin-src'))continue;
    assert.equal((html.match(/price:'6\.00'/g)||[]).length,5);
    assert.ok(!html.includes('avsDemoUnlock'));
    assert.ok(!html.includes('avsCollectConfirm'));
  }
  assert.equal(fs.readFileSync(path.join(root,'index.html'),'utf8'),fs.readFileSync(path.join(root,'deploy/index.html'),'utf8'));
});

async function freePort(){const s=net.createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(r=>s.close(r));return p;}

test('真实 HTTP 路由：登录、签名、下单、通知、权益、查单和隐私隔离（无外部支付请求）',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zhaodazi-alipay-'));
  fs.mkdirSync(path.join(dir,'admin'));
  for(const file of ['server.js','payment-security.js'])fs.copyFileSync(path.join(root,'deploy',file),path.join(dir,file));
  fs.copyFileSync(path.join(root,'deploy/admin/admin-src.html'),path.join(dir,'admin/admin-src.html'));
  fs.writeFileSync(path.join(dir,'index.html'),'<h1>fixture</h1>');
  const port=await freePort(), adminPort=await freePort();
  const cfg={alipay:{appId:'2026000000000001',privateKey:pem(app.privateKey,'pkcs8'),alipayPublicKey:pem(alipay.publicKey,'spki'),
    sandbox:true,sellerId:'2088000000000001',payMethod:'alipay.trade.page.pay',notifyUrl:`http://127.0.0.1:${port}/api/pay/notify`,returnUrl:`http://127.0.0.1:${port}/pay/return`},adminPass:'test-only'};
  const saveCfg=()=>fs.writeFileSync(path.join(dir,'config.json'),JSON.stringify(cfg));saveCfg();
  fs.writeFileSync(path.join(dir,'data.json'),JSON.stringify({posts:[],users:[],messages:[],orders:[],entitlements:[]}));
  const authSecret=crypto.randomBytes(32).toString('base64url'), account='buyer@example.com', code='654321';
  const hmac=text=>crypto.createHmac('sha256',authSecret).update('email-code\0'+text).digest('hex');
  fs.writeFileSync(path.join(dir,'auth.json'),JSON.stringify({secret:authSecret,quotas:{},codes:{
    ['login:'+hmac('key:login\0'+account).slice(0,40)]:{hash:hmac('login\0'+account+'\0'+code),expires:Date.now()+60000,attempts:0}
  }}));
  // 网关只读本地 fixture，仍需通过真实 RSA2 响应验签；禁止测试访问真实支付宝。
  fs.writeFileSync(path.join(dir,'mock-key.pem'),pem(alipay.privateKey,'pkcs8'));
  fs.writeFileSync(path.join(dir,'gateway.cjs'),`
    const https=require('https'),fs=require('fs'),crypto=require('crypto'),{EventEmitter}=require('events');
    https.request=(options,callback)=>{
      if(options.hostname!=='openapi-sandbox.dl.alipaydev.com')throw Error('Unexpected network request');
      const req=new EventEmitter();let body='';req.setTimeout=()=>{};req.write=data=>body+=data;
      req.end=()=>{const params=new URLSearchParams(body),biz=JSON.parse(params.get('biz_content'));
        const fixture=JSON.parse(fs.readFileSync(__dirname+'/gateway.json','utf8'));
        const node=JSON.stringify({...fixture,out_trade_no:fixture.out_trade_no||biz.out_trade_no});
        const sign=fixture.invalidSign?'invalid':crypto.sign('RSA-SHA256',Buffer.from(node),fs.readFileSync(__dirname+'/mock-key.pem')).toString('base64');
        const key=params.get('method').replace(/\\./g,'_')+'_response';
        const raw='{'+JSON.stringify(key)+':'+node+','+JSON.stringify('sign')+':'+JSON.stringify(sign)+'}';
        const res=new EventEmitter();res.setEncoding=()=>{};process.nextTick(()=>{callback(res);res.emit('data',raw);res.emit('end');});
      };return req;
    };`);
  const env={...process.env,PORT:String(port),ADMIN_PORT:String(adminPort)};
  for(const key of Object.keys(env))if(/^(AIPAY_|ALIPAY_|SF_NOWPAY_)/.test(key))delete env[key];
  const child=spawn(process.execPath,['--require',path.join(dir,'gateway.cjs'),path.join(dir,'server.js')],{env,cwd:dir,stdio:['ignore','pipe','pipe']});
  let logs='';child.stdout.on('data',b=>logs+=b);child.stderr.on('data',b=>logs+=b);
  t.after(async()=>{
    if(child.exitCode===null){const stopped=once(child,'exit');child.kill();await stopped;}
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:3,retryDelay:100});
  });
  const base=`http://127.0.0.1:${port}`;
  for(let i=0;i<100;i++){try{await fetch(base+'/api/pay/config');break;}catch{await new Promise(r=>setTimeout(r,30));}}
  assert.equal(child.exitCode,null,logs);
  let token='';
  const get=async url=>{const r=await fetch(base+url,{headers:{Authorization:'Bearer '+token}});return {status:r.status,data:await r.json()};};
  const post=async(url,body)=>{const r=await fetch(base+url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
  const db=()=>JSON.parse(fs.readFileSync(path.join(dir,'data.json'),'utf8'));
  const setGateway=obj=>fs.writeFileSync(path.join(dir,'gateway.json'),JSON.stringify({code:'10000',trade_no:'QUERY-TRADE',total_amount:'6',seller_id:cfg.alipay.sellerId,trade_status:'TRADE_SUCCESS',...obj}));
  await t.test('缺失令牌拒绝下单，验证码校验签发令牌',async()=>{
    assert.equal((await post('/api/pay/create',{account,sku:'aurora'})).status,401);
    const login=await post('/api/verify-code',{account,code});assert.equal(login.data.ok,true);token=login.data.token;assert.ok(token);
    assert.equal((await post('/api/verify-code',{account,code})).data.ok,false);
  });
  let order;
  await t.test('服务端定价 6 元，签名包含 RSA2，同款复用订单',async()=>{
    assert.equal((await get('/api/pay/config')).data.configured,true);
    order=(await post('/api/pay/create',{account:'attacker@example.com',sku:'aurora',amount:'0.01'})).data;
    assert.equal(order.ok,true);assert.equal(order.amount,'6.00');assert.equal(db().orders[0].account,account);
    assert.equal((await post('/api/pay/create',{sku:'aurora'})).data.outTradeNo,order.outTradeNo);
    const action=order.paymentHtml.match(/action="([^"]+)"/)[1].replaceAll('&amp;','&');
    const params=Object.fromEntries(new URL(action).searchParams);
    const biz=order.paymentHtml.match(/name="biz_content" value="([^"]+)"/)[1].replaceAll('&quot;','"').replaceAll('&amp;','&');
    params.biz_content=biz;
    assert.ok(crypto.verify('RSA-SHA256',Buffer.from(security.canonical(params)),app.publicKey,Buffer.from(params.sign,'base64')));
    assert.equal(JSON.parse(biz).product_code,'FAST_INSTANT_TRADE_PAY');
    assert.ok(params.notify_url.endsWith('/api/pay/notify'));
    assert.equal((await post('/api/pay/create',{sku:'__proto__'})).status,400);
  });
  const notify=async(overrides={},valid=true)=>{
    const p={app_id:cfg.alipay.appId,out_trade_no:order.outTradeNo,total_amount:'6',seller_id:cfg.alipay.sellerId,
      trade_no:'TEST-TRADE',trade_status:'TRADE_SUCCESS',sign_type:'RSA2',...overrides};
    p.sign=valid?crypto.sign('RSA-SHA256',Buffer.from(security.canonical(p,true)),alipay.privateKey).toString('base64'):'bad';
    return (await fetch(base+'/api/pay/notify',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(p)})).text();
  };
  await t.test('伪造签名、金额、应用、收款人都不能解锁；回跳不代表成功',async()=>{
    assert.equal(await notify({},false),'fail');
    for(const patch of [{total_amount:'0.01'},{app_id:'another-app'},{seller_id:'another-seller'},{seller_id:''},{trade_no:''}])assert.equal(await notify(patch),'fail');
    await fetch(base+'/pay/return?no='+order.outTradeNo+'&trade_status=TRADE_SUCCESS');
    assert.equal(db().entitlements.length,0);
    assert.equal((await post('/api/collect/confirm',{account,sku:'aurora'})).status,409);
  });
  await t.test('核验后幂等解锁，6 与 6.00 等价，不能再次购买',async()=>{
    assert.equal(await notify(),'success');assert.equal(await notify(),'success');assert.equal(db().entitlements.length,1);
    assert.deepEqual((await get('/api/pay/entitlements')).data.frames,['aurora']);
    assert.equal((await post('/api/pay/create',{sku:'aurora'})).data.already,true);
    assert.equal((await get('/api/pay/status?no='+order.outTradeNo)).data.status,'PAID');
  });
  await t.test('他人无权查订单，公共数据库不返回订单权益，敏感文件不可下载',async()=>{
    const buyer=token;token=security.issueSession('other@example.com',authSecret);
    assert.equal((await get('/api/pay/status?no='+order.outTradeNo)).data.ok,false);token=buyer;
    const data=(await get('/api/data')).data;assert.ok(!Object.hasOwn(data,'orders'));assert.ok(!Object.hasOwn(data,'entitlements'));
    for(const file of ['/config.json','/auth.json','/data.json','/server.js','/payment-security.js','/.env','/admin/admin-src.html','/offline-package/server.js'])assert.equal((await fetch(base+file)).status,404,file);
    assert.equal((await post('/api/reset',{})).status,401);
  });
  await t.test('沙箱权益不能进入正式环境，H5 产品使用对应 product_code',async()=>{
    cfg.alipay.sandbox=false;cfg.alipay.notifyUrl='https://example.com/api/pay/notify';cfg.alipay.returnUrl='https://example.com/pay/return';saveCfg();
    assert.deepEqual((await get('/api/pay/entitlements')).data.frames,[]);
    assert.equal((await get('/api/pay/status?no='+order.outTradeNo)).status,409);
    cfg.alipay.sandbox=true;cfg.alipay.payMethod='alipay.trade.wap.pay';saveCfg();
    const result=(await post('/api/pay/create',{sku:'gold'})).data;assert.ok(result.paymentHtml.includes('QUICK_WAP_WAY'));assert.equal(result.mode,'wap');
    cfg.alipay.payMethod='alipay.trade.page.pay';saveCfg();
  });
  await t.test('查单只接受验签通过且匹配的支付宝交易，丢失通知时补发权益',async()=>{
    const fresh=(await post('/api/pay/create',{sku:'galaxy'})).data;
    const status=()=>get('/api/pay/status?no='+fresh.outTradeNo);
    for(const patch of [{invalidSign:true},{total_amount:'0.01'},{out_trade_no:'other-order'},{seller_id:'wrong'},{trade_status:'WAIT_BUYER_PAY'}]){
      setGateway(patch);assert.notEqual((await status()).data.status,'PAID');
    }
    setGateway({});assert.equal((await status()).data.status,'PAID');assert.equal(db().entitlements.length,2);
  });
  await t.test('关单或全额退款通知撤销权益，延迟的成功通知不能重新解锁',async()=>{
    assert.equal(await notify({trade_status:'TRADE_CLOSED'}),'success');
    assert.equal((await get('/api/pay/status?no='+order.outTradeNo)).data.status,'CLOSED');
    assert.equal(await notify(),'success');
    assert.ok(!(await get('/api/pay/entitlements')).data.frames.includes('aurora'));
  });
});

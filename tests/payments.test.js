const {test, mock}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const vm=require('node:vm');
const temporary=fs.mkdtempSync(path.join(os.tmpdir(),'samefreq-pay-test-'));
process.env.ALIPAY_SANDBOX='true';
process.env.SF_DATA_DIR=temporary;
process.env.SF_ADMIN_PASS='test-only-admin';
// 独立测试密钥，仅验证本地协议，不依赖真实沙箱凭证，也不发起真实支付请求。
const keys=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const keyBody=key=>key.replace(/-----[^\n]+-----|\s/g,'');
process.env.ALIPAY_SANDBOX_CONFIG=path.join(temporary,'sandbox-fixture.json');
fs.writeFileSync(process.env.ALIPAY_SANDBOX_CONFIG,JSON.stringify({appIds:[{
  appId:'2026000000000001',pid:'2088000000000001',
  appPrivatePkcsKey:keyBody(keys.privateKey.export({type:'pkcs1',format:'pem'})),
  alipayPublicKey:keyBody(keys.publicKey.export({type:'spki',format:'pem'}))
}]}));
const {AlipaySdk}=require('alipay-sdk');
const app=require('../deploy/server');

test('payment trust boundaries and order lifecycle',async t=>{
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+app.server.address().port;
  const cfg=app.payCfg();
  const sandboxLogin=await fetch(base+'/pay/sandbox');
  const cookie=sandboxLogin.headers.get('set-cookie').split(';')[0];
  const account='sandbox@samefreq.local';
  const request=async(route,body,auth=cookie)=>{
    const response=await fetch(base+route,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',Cookie:auth},body:body?JSON.stringify(body):undefined});
    return {response,data:await response.json()};
  };
  const adminLogin=await request('/api/admin/login',{password:'test-only-admin'});
  const adminCookie=adminLogin.response.headers.get('set-cookie').split(';')[0];
  let gatewayCalls=0;
  let resultFor=()=>{throw new Error('unexpected gateway call');};
  mock.method(AlipaySdk.prototype,'exec',function(method,params,options){
    assert.equal(options.validateSign,true,'all gateway responses must be verified');
    assert.equal(this.config.gateway,'https://openapi-sandbox.dl.alipaydev.com/gateway.do');
    gatewayCalls++;
    return Promise.resolve(resultFor(method,params.bizContent));
  });
  const create=async sku=>(await request('/api/pay/create',{account,sku})).data;
  const queryResult=(no,status='TRADE_SUCCESS',amount='6.00')=>({
    code:'10000',out_trade_no:no,total_amount:amount,seller_id:cfg.sellerId,
    trade_status:status,trade_no:'TEST-'+no
  });
  let order;
  try{
    await t.test('SDK configuration, signed session and server prices',async()=>{
      assert.equal(app.paySdk(cfg).config.privateKey.includes(cfg.privateKey),true);
      assert.equal((await request('/api/pay/create',{account,sku:'aurora'},'')).response.status,401);
      assert.equal((await request('/api/pay/create',{account:'other@example.invalid',sku:'aurora'})).response.status,401);
      order=(await request('/api/pay/create',{account,sku:'aurora',amount:'0.01'})).data;
      assert.equal(order.ok,true);
      assert.equal(order.amount,'6.00');
      assert.ok(order.paymentHtml.includes('alipay.trade.page.pay'));
      assert.ok(order.paymentHtml.includes('FAST_INSTANT_TRADE_PAY'));
      assert.ok(order.paymentHtml.includes('return_url'));
      assert.equal((await create('aurora')).outTradeNo,order.outTradeNo);
      assert.equal(gatewayCalls,0);
    });
    await t.test('no public order data, self-confirmed grants or unsigned notifications',async()=>{
      const publicData=(await request('/api/data')).data;
      assert.equal('orders' in publicData,false);
      assert.equal('entitlements' in publicData,false);
      assert.equal((await request('/api/pay/status?no='+order.outTradeNo,undefined,'')).response.status,403);
      assert.equal((await request('/api/collect/confirm',{account,sku:'aurora'})).response.status,409);
      const notify=await fetch(base+'/api/pay/notify',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({app_id:cfg.appId,sign:'forged',out_trade_no:order.outTradeNo,trade_status:'TRADE_SUCCESS'})});
      assert.equal(await notify.text(),'fail');
      assert.equal(app.load().entitlements.length,0);
      for(const route of ['/config.json','/auth.json','/data.json','/server.js','/config.json.bak_paydiag','/.alipay-sandbox.json'])
        assert.equal((await fetch(base+route)).status,404);
      assert.equal((await request('/api/reset',{},'')).response.status,401);
      assert.equal((await request('/api/admin/pay/refund',{outTradeNo:order.outTradeNo},'')).response.status,401);
    });
    await t.test('mismatched amount or seller cannot unlock; paid query is idempotent',async()=>{
      resultFor=()=>queryResult(order.outTradeNo,'TRADE_SUCCESS','0.01');
      assert.equal((await request('/api/pay/status?no='+order.outTradeNo)).data.status,'UNKNOWN');
      resultFor=()=>({...queryResult(order.outTradeNo),seller_id:'wrong-seller'});
      assert.equal((await request('/api/pay/status?no='+order.outTradeNo)).data.status,'UNKNOWN');
      resultFor=()=>queryResult(order.outTradeNo);
      assert.equal((await request('/api/pay/status?no='+order.outTradeNo)).data.status,'PAID');
      assert.equal((await request('/api/pay/status?no='+order.outTradeNo)).data.status,'PAID');
      assert.equal(app.load().entitlements.length,1);
    });
    await t.test('refund money limits and repeated request IDs',async()=>{
      const body={outTradeNo:order.outTradeNo,requestId:'refund-test-1',amount:'6.00'};
      assert.equal((await request('/api/admin/pay/refund',{...body,amount:'6.01'},adminCookie)).response.status,400);
      resultFor=(method,biz)=>{
        assert.equal(method,'alipay.trade.refund');
        assert.equal(biz.out_request_no,body.requestId);
        return {code:'10000',out_trade_no:order.outTradeNo,trade_no:'TEST-'+order.outTradeNo,fund_change:'Y',refund_fee:'6.00'};
      };
      const before=gatewayCalls;
      assert.equal((await request('/api/admin/pay/refund',body,adminCookie)).data.status,'REFUND_SUCCESS');
      assert.equal((await request('/api/admin/pay/refund',body,adminCookie)).data.status,'REFUND_SUCCESS');
      assert.equal(gatewayCalls,before+1);
      assert.equal(app.load().entitlements.length,0);
      assert.equal(app.load().orders[0].status,'REFUNDED');
    });
    await t.test('unknown refund is queried, never issued again',async()=>{
      const second=await create('bloom');
      resultFor=()=>queryResult(second.outTradeNo);
      await request('/api/pay/status?no='+second.outTradeNo);
      const body={outTradeNo:second.outTradeNo,requestId:'refund-test-2',amount:'6.00'};
      resultFor=()=>{throw new Error('network timeout');};
      assert.equal((await request('/api/admin/pay/refund',body,adminCookie)).data.status,'UNKNOWN');
      const data=app.load(), current=data.orders.find(o=>o.outTradeNo===second.outTradeNo);
      current.refunds[0].time-=11000;app.save(data);
      resultFor=(method,biz)=>{
        assert.equal(method,'alipay.trade.fastpay.refund.query');
        return {code:'10000',out_trade_no:second.outTradeNo,out_request_no:biz.out_request_no,refund_amount:'6.00',refund_status:'REFUND_SUCCESS'};
      };
      assert.equal((await request('/api/admin/pay/refund',body,adminCookie)).data.status,'REFUND_SUCCESS');
      assert.equal(app.load().orders.find(o=>o.outTradeNo===second.outTradeNo).status,'REFUNDED');
    });
    await t.test('close unpaid orders, verify return route and recover pending orders',async()=>{
      const third=await create('gold');
      resultFor=(method,biz)=>method==='alipay.trade.close'?{code:'10000',out_trade_no:biz.out_trade_no}:queryResult(biz.out_trade_no,'WAIT_BUYER_PAY','6.00');
      assert.equal((await request('/api/admin/pay/close',{outTradeNo:third.outTradeNo},adminCookie)).data.status,'CLOSED');
      assert.equal((await fetch(base+'/pay/return')).status,200);
      assert.equal((await fetch(base+'/pay/return?no='+third.outTradeNo)).status,403);
      assert.equal((await fetch(base+'/pay/return?no='+third.outTradeNo+'&access='+third.accessToken)).status,200);
      const fourth=await create('neon');
      resultFor=(_,biz)=>queryResult(biz.out_trade_no,'TRADE_SUCCESS','6.00');
      await app.payReconcile();
      assert.equal(app.load().orders.find(o=>o.outTradeNo===fourth.outTradeNo).status,'PAID');
    });
    await t.test('verified notifications validate ownership and deduplicate grants',async()=>{
      const fifth=await create('aurora');
      const signatureCheck=mock.method(AlipaySdk.prototype,'checkNotifySignV2',()=>true);
      const params={app_id:cfg.appId,out_trade_no:fifth.outTradeNo,total_amount:'6',seller_id:cfg.sellerId,trade_no:'NOTIFY-TRADE',notify_id:'notify-1',trade_status:'TRADE_SUCCESS',sign:'unit-test-sdk-verifier'};
      const send=async body=>(await fetch(base+'/api/pay/notify',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(body)})).text();
      assert.equal(await send({...params,seller_id:'wrong'}),'fail');
      assert.equal(await send({...params,total_amount:'0.01'}),'fail');
      assert.equal(await send({...params,out_biz_no:'refund-event'}),'success');
      assert.equal(app.load().orders.find(o=>o.outTradeNo===fifth.outTradeNo).status,'PENDING');
      assert.equal(await send(params),'success');
      assert.equal(await send(params),'success');
      const saved=app.load();
      assert.equal(saved.entitlements.filter(e=>e.outTradeNo===fifth.outTradeNo).length,1);
      assert.equal(saved.orders.find(o=>o.outTradeNo===fifth.outTradeNo).notifyIds.length,1);
      signatureCheck.mock.restore();
      const logout=await request('/api/pay/logout',{});
      assert.match(logout.response.headers.get('set-cookie'),/Max-Age=0/);
    });
  }finally{
    mock.restoreAll();
    await new Promise(resolve=>app.server.close(resolve));
    assert.equal(path.dirname(temporary),os.tmpdir());
    assert.ok(path.basename(temporary).startsWith('samefreq-pay-test-'));
    fs.rmSync(temporary,{recursive:true});
  }
});

test('published pages share valid scripts and the agreed 6 yuan pricing',()=>{
  const root=path.resolve(__dirname,'..');
  for(const file of ['index.html','deploy/index.html','deploy/mobile/index.html','用户版页面.html']){
    const html=fs.readFileSync(path.join(root,file),'utf8');
    for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(match[1],{filename:file});
    assert.equal((html.match(/price:'6\.00'/g)||[]).length,5,file);
    assert.ok(!html.includes('avsDemoUnlock'),file);
    assert.ok(!html.includes('avsCollectConfirm'),file);
  }
});

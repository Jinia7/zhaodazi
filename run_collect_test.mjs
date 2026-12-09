import fs from 'fs';
import path from 'path';
import http from 'http';
import { spawn } from 'child_process';

const ROOT = process.cwd();
const DIR = path.join(ROOT, '_collect_test');
fs.rmSync(DIR, {recursive:true, force:true});
fs.mkdirSync(DIR, {recursive:true});
for (const f of ['server.js','data.json','config.json','index.html']) {
  const src = path.join(ROOT, '管理端口发布', f);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(DIR, f));
}
const PORT=3571, BASE='http://127.0.0.1:'+PORT;
const srv = spawn(process.execPath, ['server.js'], {cwd:DIR, env:{...process.env, PORT:String(PORT), ADMIN_PORT:String(PORT+1)}, stdio:['ignore','pipe','pipe']});
let log=''; srv.stdout.on('data',d=>log+=d); srv.stderr.on('data',d=>log+=d);

const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function up(){ for(let i=0;i<40;i++){ try{ const r=await fetch(BASE+'/api/data'); if(r.ok)return; }catch(e){} await wait(250); } throw new Error('server not up\n'+log); }
function req(p, opt={}){ return fetch(BASE+p, opt).then(async r=>({status:r.status, cookie:r.headers.get('set-cookie'), body: await r.json().catch(()=>({}))})); }
const J=(body)=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});

let pass=0, fail=0;
function ck(name, cond, extra=''){ if(cond){pass++;console.log('PASS',name,extra);}else{fail++;console.log('FAIL',name,extra);} }

try{
  await up();
  // 0 未登录读取被拒
  let r=await req('/api/admin/collect-config'); ck('未登录读取收款码被拒 401', r.status===401);
  // 1 登录
  r=await req('/api/admin/login', J({password:'admin2026'}));
  ck('管理登录成功', r.body.ok===true, JSON.stringify(r.body));
  const cookie=(r.cookie||'').split(';')[0];
  const A=(body)=>({method:'POST',headers:{'Content-Type':'application/json','Cookie':cookie},body:JSON.stringify(body||{})});
  const G={headers:{'Cookie':cookie}};

  // 2 初始无收款码
  r=await req('/api/admin/collect-config', G); ck('初始收款码为空', r.body.ok && !r.body.cfg.enabled && !r.body.cfg.qr);

  // 3 保存收款码（含二维码 dataURL）
  const qr='data:image/jpeg;base64,'+Buffer.from('fake-qr-png-bytes').toString('base64');
  r=await req('/api/admin/collect-config', A({enabled:true, code:'x:/M TEST $1', link:'https://example.com/pay', note:'付款后请点确认', qr}));
  ck('保存收款码成功', r.body.ok && r.body.cfg.enabled && r.body.cfg.qr===qr, JSON.stringify(r.body).slice(0,160));

  // 4 公开读取能看到收款码
  r=await req('/api/collect/config'); ck('公开读取收款码可见', r.body.ok && r.body.cfg.enabled && r.body.cfg.qr===qr && r.body.cfg.code==='x:/M TEST $1');

  // 5 前端弹窗文案（静态检查）
  const ui=fs.readFileSync(path.join(ROOT,'用户版页面.html'),'utf8');
  ck('弹窗显示收款码大图', ui.includes('avs-qrbox') && ui.includes('扫一扫'));
  ck('弹窗有确认解锁按钮', ui.includes('avsCollectConfirm()') && ui.includes('我已付款 · 确认解锁'));

  // 6 确认解锁（写入服务端权益）
  r=await req('/api/collect/confirm', J({account:'buyer@test.com', sku:'aurora'}));
  ck('确认解锁成功', r.body.ok && r.body.frames.includes('aurora'), JSON.stringify(r.body));
  r=await req('/api/pay/entitlements?me=buyer%40test.com'); ck('服务端权益已写入', r.body.frames.includes('aurora'));

  // 7 重复确认不重复写
  r=await req('/api/collect/confirm', J({account:'buyer@test.com', sku:'aurora'}));
  const data=JSON.parse(fs.readFileSync(path.join(DIR,'data.json'),'utf8'));
  ck('重复确认不重复写权益', data.entitlements.filter(e=>e.account==='buyer@test.com'&&e.sku==='aurora').length===1);
  ck('订单已记录', data.orders.some(o=>o.method==='collect' && o.sku==='aurora'), JSON.stringify(data.orders).slice(0,140));

  // 8 参数校验
  r=await req('/api/collect/confirm', J({account:'', sku:'aurora'})); ck('空账号拒绝', r.status===400);
  r=await req('/api/collect/confirm', J({account:'x@y.com', sku:'notexist'})); ck('非法SKU拒绝', r.status===400);

  // 9 关闭收款码
  r=await req('/api/admin/collect-config', A({enabled:false, code:'x:/M TEST $1', qr}));
  r=await req('/api/collect/config'); ck('关闭后公开配置 enabled=false', r.body.ok && r.body.cfg.enabled===false);

  // 10 清除
  r=await req('/api/admin/collect-config', A({clear:true}));
  r=await req('/api/collect/config'); ck('清除后收款码为空', r.body.ok && !r.body.cfg.qr && r.body.cfg.enabled===false);

  // 11 原有支付宝配置不受影响
  r=await req('/api/pay/config'); ck('原支付宝配置接口仍正常', r.body.ok===true);
  r=await req('/api/data'); ck('用户数据完好', r.body.posts && r.body.users);

  console.log('\n=== 结果 '+pass+' 通过 / '+fail+' 失败 ===');
}finally{ srv.kill('SIGTERM'); }
process.exit(fail?1:0);

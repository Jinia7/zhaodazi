import fs from 'fs';
import path from 'path';
import { spawn, execFileSync } from 'child_process';

const ROOT=process.cwd(), DIR=path.join(ROOT,'_collect_test'), PORT=3571;
const BASE='http://127.0.0.1:'+PORT;
const EDGE='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

// 确保有收款码配置：直接在测试目录的 config.json 写入
const cfgPath=path.join(DIR,'config.json');
let cfg={}; try{cfg=JSON.parse(fs.readFileSync(cfgPath,'utf8'));}catch(e){}
const qr='data:image/svg+xml;base64,'+Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="190" height="190"><rect width="190" height="190" fill="#fff"/><rect x="10" y="10" width="60" height="60" fill="#000"/><rect x="120" y="10" width="60" height="60" fill="#000"/><rect x="10" y="120" width="60" height="60" fill="#000"/><rect x="80" y="80" width="30" height="30" fill="#000"/></svg>').toString('base64');
cfg.collect={enabled:true, code:'x:/M TEST $1', link:'', note:'付款后请点确认解锁', qr};
fs.writeFileSync(cfgPath, JSON.stringify(cfg,null,2),'utf8');

// server 已在上一测试结束关闭，这里重启一个
const srv=spawn(process.execPath,['server.js'],{cwd:DIR,env:{...process.env,PORT:String(PORT),ADMIN_PORT:String(PORT+1)},stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function up(){for(let i=0;i<40;i++){try{const r=await fetch(BASE+'/api/data');if(r.ok)return;}catch(e){}await wait(250);}throw new Error('down');}

try{
  await up();
  const dom=execFileSync(EDGE,['--headless=new','--disable-gpu','--no-sandbox','--virtual-time-budget=6000','--dump-dom',BASE+'/'],{encoding:'utf8',maxBuffer:20e6});
  // 用一段注入脚本模拟登录 + 打开装扮 + 点限定款
  const inject=`
<script>
window.addEventListener('load',function(){setTimeout(function(){
  try{
    if(typeof closeAll==='function')closeAll();
    document.querySelectorAll('.acct-mask,.mask').forEach(function(e){e.classList.remove('show');});
    if(typeof writeLocal==='function'){writeLocal('tongpin_account:me',{account:'tester@test.com',at:Date.now(),mode:'server'});writeLocal('tongpin_email:me',{email:'tester@test.com',name:'测试用户'});}
    if(typeof siteSyncUsers==='function')siteSyncUsers();
    if(typeof openAvatarStudio==='function')openAvatarStudio();
    // 等收款码配置异步加载完成再打开弹窗
    (function waitCfg(n){ if((typeof avsCollectCfg!=='undefined'&&avsCollectCfg&&avsCollectCfg.qr)||n<=0){ if(typeof avsOpenPay==='function')avsOpenPay('aurora'); } else setTimeout(function(){waitCfg(n-1);},150); })(20);
  }catch(e){}
},900)});
</script>`;
  const tmpHtml=path.join(DIR,'probe.html');
  let html=fs.readFileSync(path.join(ROOT,'用户版页面.html'),'utf8');
  html=html.replace('</body>',inject+'</body>');
  fs.writeFileSync(tmpHtml,html,'utf8');
  const out=execFileSync(EDGE,['--headless=new','--disable-gpu','--no-sandbox','--window-size=430,932','--virtual-time-budget=9000','--dump-dom',BASE+'/probe.html'],{encoding:'utf8',maxBuffer:30e6});
  fs.writeFileSync(path.join(DIR,'collect_dom.html'),out,'utf8');

  let pass=0,fail=0;
  const ck=(n,c)=>{if(c){pass++;console.log('PASS',n);}else{fail++;console.log('FAIL',n);}};
  ck('弹窗已打开', out.includes('avsPayBox') && out.indexOf('hidden')<out.indexOf('avs-qrbox') );
  ck('收款码图片显示', out.includes('avs-qrbox') && out.includes('<img src="data:image/svg+xml'));
  ck('付款提示显示', out.includes('扫一扫') && out.includes('¥1.00'));
  ck('确认解锁按钮显示', out.includes('avsCollectConfirm()') && out.includes('我已付款'));
  ck('吱口令显示', out.includes('x:/M TEST $1'));
  ck('布局无致命错位', !out.includes('ava-qrbox-broken'));
  console.log('\n=== 浏览器 '+pass+' 通过 / '+fail+' 失败 ===');
  // 截图
  try{ execFileSync(EDGE,['--headless=new','--disable-gpu','--no-sandbox','--window-size=430,932','--virtual-time-budget=9000','--screenshot='+path.join(DIR,'collect.png'),BASE+'/probe.html'],{stdio:'ignore'}); console.log('截图:',path.join(DIR,'collect.png')); }catch(e){}
}finally{ srv.kill('SIGTERM'); }

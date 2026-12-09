// SF_WAP_PAY_2026 / SF_NOWPAY_2026 - 支持「手机网站支付」与 Vibe Pay「即刻收」两种收款模式
const http = require('http');
const fs = require('fs');
const path = require('path');
const tls = require('tls');
const crypto = require('crypto');
const { AlipaySdk } = require('alipay-sdk');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SANDBOX_MODE = process.argv.includes('--sandbox') || /^(1|true)$/i.test(process.env.ALIPAY_SANDBOX || '');
const PORT = Number(process.env.PORT || (SANDBOX_MODE ? 3003 : 3000));
const ADMIN_PORT = Number(process.env.ADMIN_PORT || (SANDBOX_MODE ? 3004 : 3001));
const HOST = process.env.HOST || (SANDBOX_MODE ? '127.0.0.1' : undefined);
const ROOT = __dirname;
const DATA_ROOT = process.env.SF_DATA_DIR || (SANDBOX_MODE ? path.join(PROJECT_ROOT, '.sandbox-data') : ROOT);
fs.mkdirSync(DATA_ROOT, {recursive:true});
const DATA_FILE = path.join(DATA_ROOT, 'data.json');
const CONFIG_FILE = path.join(DATA_ROOT, 'config.json');
const AUTH_FILE = path.join(DATA_ROOT, 'auth.json');   // 验证码摘要 + 配额，独立持久化
const SANDBOX_FILE = process.env.ALIPAY_SANDBOX_CONFIG || path.join(PROJECT_ROOT, '.alipay-sandbox.json');

const SEED = {
  posts: [
    {cat:'exhibition',title:'群星璀璨·天津美术书法摄影作品展',meta:'11.24-12.20 · 天津美术馆三层6号厅',join:'免费预约',user:'天津美术馆',tags:['免费','原创作品'],img:'photo-1518998053901-5348d3961a04',av:'photo-1494790108377-be9c29b29330'},
    {cat:'exhibition',title:'灵肖呈祥·赵新立生肖绘画作品展',meta:'11.27-12.25 · 理想云仓艺术馆',join:'免费 10:00-16:00',user:'理想云仓艺术馆',tags:['生肖','国画'],img:'photo-1541961017774-22349e4a1262',av:'photo-1534528741775-53994a69daeb'},
    {cat:'concert',title:'老狼「纯真年代」巡回演唱会天津站',meta:'12.18 周五 19:30 · 天津大剧院歌剧厅',join:'¥280 起',user:'天津大剧院',tags:['民谣','大合唱'],img:'photo-1459749411175-04bf5292ceea',av:'photo-1544005313-94ddf0286df2'},
    {cat:'concert',title:'郁乐队2026「惊恐症」巡演天津站',meta:'12.19 · 天津二十年音乐现场',join:'¥180',user:'二十年音乐现场',tags:['摇滚','Livehouse'],img:'photo-1470229722913-7c0e2dbbafd3',av:'photo-1500648767791-00dcc994a43e'},
    {cat:'music',title:'理查德·克莱德曼新年钢琴音乐会',meta:'12.24 周四 19:30 · 天津大剧院歌剧厅',join:'¥680 起',user:'天津大剧院',tags:['钢琴','平安夜'],img:'photo-1489599849927-2ee91cede3ba',av:'photo-1517841905240-472988babdf9'},
    {cat:'music',title:'维也纳之声2027新年音乐会',meta:'12.19 · 津湾大剧院',join:'¥60 起',user:'津湾大剧院',tags:['交响','新年'],img:'photo-1561214115-f2f134cc4912',av:'photo-1507003211169-0a1dd7228f2d'},
    {cat:'drama',title:'曹禺经典话剧《雷雨》',meta:'12.11-12.12 · 津湾大剧院',join:'¥40 起',user:'津湾大剧院',tags:['话剧','经典'],img:'photo-1577083552431-6e5fd01aa342',av:'photo-1531123897727-8f129e1688ce'},
    {cat:'drama',title:'弗拉门戈舞剧《卡门》',meta:'12.15 · 天津大剧院',join:'¥126 起',user:'天津大剧院',tags:['舞剧','西班牙'],img:'photo-1579783902614-a3fb3927b6a5',av:'photo-1529156069898-49953e39b3ac'},
    {cat:'comedy',title:'名流茶馆相声专场·12月场',meta:'12.04-12.31 · 津湾大剧院',join:'¥60 起',user:'名流茶馆',tags:['相声','天津特色'],img:'photo-1523580494863-6f3031224c94',av:'photo-1517841905240-472988babdf9'},
    {cat:'ballet',title:'俄罗斯国立古典芭蕾《胡桃夹子》',meta:'12.24 · 津湾大剧院',join:'¥60 起',user:'津湾大剧院',tags:['芭蕾','圣诞'],img:'photo-1528909514045-2fa4ac7a08ba',av:'photo-1544005313-94ddf0286df2'},
    {cat:'anime',title:'天津·绮梦星游戏动漫展',meta:'12.19 · 格乐利雅艺术中心',join:'¥29.9 起',user:'格乐利雅艺术中心',tags:['漫展','二次元'],img:'photo-1555400038-63f5ba517a47',av:'photo-1500648767791-00dcc994a43e'}
  ],
  users: [],
  messages: [],
  friendRequests: [],   // 好友申请：{id,from,to,fromName,note,status,time}
  friends: [],           // 好友关系：{pair,b,a,time}，pair 为两账号排序后拼接
  orders: [],            // 收款订单：{outTradeNo,account,sku,subject,amount,status,time}
  entitlements: []       // 已解锁权益：{account,sku,outTradeNo,tradeNo,time}
};

function load() {
  try {
    if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(SEED, null, 2), 'utf8');
    const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (!d.users) d.users = [];
    if (!d.messages) d.messages = [];
    if (!Array.isArray(d.friendRequests)) d.friendRequests = [];
    if (!Array.isArray(d.friends)) d.friends = [];
    if (!Array.isArray(d.orders)) d.orders = [];
    if (!Array.isArray(d.entitlements)) d.entitlements = [];
    return d;
  } catch (e) {
    console.error('读取数据库失败:', e.message);
    return JSON.parse(JSON.stringify(SEED));
  }
}
function save(data) {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, DATA_FILE);
}
// SF_NOTIFY_2026 · 新消息带 readBy:[]；老消息没有该字段，一律视为已读，不会突然冒出历史未读
function msgUnreadFor(m, me){
  return !!(m && Array.isArray(m.readBy) && normAccount(m.to) === me && m.readBy.indexOf(me) < 0);
}
function chatMarkRead(data, me, other){
  let n = 0;
  (data.messages||[]).forEach(m => {
    if (msgUnreadFor(m, me) && (!other || normAccount(m.from) === other)) { m.readBy.push(me); n++; }
  });
  if (n) save(data);
  return n;
}

function loadConfig(){
  try{ return JSON.parse(fs.readFileSync(CONFIG_FILE,'utf8')); }
  catch(e){ return {}; }
}
// 配置来源：环境变量优先，其次 config.json。只读取，绝不写回覆盖已有凭证。
function smtpCfg(){
  const s = loadConfig().smtp || {};
  const env = process.env;
  const pick = (envKey, fileVal, dflt) => {
    const v = env[envKey];
    if (v !== undefined && String(v).trim() !== '') return String(v).trim();
    if (fileVal !== undefined && fileVal !== null && String(fileVal).trim() !== '') return String(fileVal).trim();
    return dflt;
  };
  const user = pick('SMTP_USER', s.user, '');
  const secEnv = env.SMTP_SECURE;
  const secure = (secEnv !== undefined && String(secEnv).trim() !== '')
    ? String(secEnv).trim().toLowerCase() !== 'false'
    : (s.secure !== false);
  return {
    host: pick('SMTP_HOST', s.host, 'smtp.qq.com'),
    port: Number(pick('SMTP_PORT', s.port, 465)),
    secure,
    user,
    pass: pick('SMTP_PASS', s.pass, ''),
    from: pick('SMTP_FROM', s.from, user),
    source: (env.SMTP_USER || env.SMTP_PASS) ? 'environment' : (s.user ? 'config.json' : 'none')
  };
}
function placeholder(v){ return /授权码|你的QQ|填|这里|your|xxxx/i.test(String(v)); }
// QQ 的 SMTP 授权码是 16 位小写字母，不是 QQ 登录密码
function passLooksLikeAuthCode(p){ return /^[a-z]{16}$/.test(String(p)); }
function emailEnabled(){
  const c = loadConfig();
  if (c.email && c.email.enabled === false) return false;
  if (process.env.EMAIL_ENABLED === 'false') return false;
  const s = smtpCfg();
  return !!(s.user && s.pass && !placeholder(s.user) && !placeholder(s.pass));
}
// 管理员用：脱敏打印配置来源，便于确认服务重启后环境变量是否生效
function logConfig(){
  const s = smtpCfg();
  console.log('[配置] 来源=' + s.source + ' host=' + s.host + ' port=' + s.port +
    ' secure=' + s.secure + ' 发件人=' + (s.user ? s.user.slice(0,3)+'***@'+String(s.user.split('@')[1]||'') : '未设置') +
    ' 授权码=' + (s.pass ? (passLooksLikeAuthCode(s.pass) ? '格式正确(16位)' : '格式可疑') : '未设置') +
    ' From一致=' + (s.from === s.user) + ' 邮箱验证=' + (emailEnabled() ? '启用' : '停用'));
}

// ===== 验证码：复刻参考方案，零依赖版 =====
// 只持久化 HMAC 摘要，不存明文验证码、邮箱或 IP
function loadAuth(){
  let a;
  try{
    a = JSON.parse(fs.readFileSync(AUTH_FILE,'utf8'));
  }catch(e){
    a = {secret: crypto.randomBytes(32).toString('base64url'), codes:{}, quotas:{}};
    saveAuth(a);                      // 首次立即落盘，保证密钥稳定
    return a;
  }
  if(!a.codes) a.codes = {};
  if(!a.quotas) a.quotas = {};
  if(!a.secret || a.secret.length < 32){
    a.secret = crypto.randomBytes(32).toString('base64url');
    saveAuth(a);                      // 补全密钥同样落盘
  }
  return a;
}
function saveAuth(a){
  const tmp = AUTH_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(a, null, 2), 'utf8');
  fs.renameSync(tmp, AUTH_FILE);
}
function secret(){
  const fromCfg = loadConfig().email && loadConfig().email.secret;
  if(fromCfg && String(fromCfg).length >= 32) return String(fromCfg);
  const a = loadAuth();
  if(!a.secret || a.secret.length < 32){
    a.secret = crypto.randomBytes(32).toString('base64url');
    saveAuth(a);
  }
  return a.secret;
}
function hmac(text){
  return crypto.createHmac('sha256', secret()).update('email-code\0'+text).digest('hex');
}
function normalizeEmail(input){
  if(typeof input !== 'string') return null;
  const e = input.trim().toLowerCase();
  return e.length <= 254 && /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(e) ? e : null;
}
function clientIp(req){
  return (req.headers['x-real-ip'] || '').toString().trim()
    || (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim()
    || (req.socket && req.socket.remoteAddress) || 'unknown';
}
// 参考方案用 purpose:email 作 key；这里存邮箱摘要，磁盘上不留明文地址
const codeKey = (purpose, email) => purpose+':'+hmac('key:'+purpose+'\0'+email).slice(0,40);
const codeHash = (purpose, email, code) => hmac(purpose+'\0'+email+'\0'+code);

class EmailCodeError extends Error {
  constructor(msg, status){ super(msg); this.status = status; }
}
// 单进程 + 同步文件写入，天然串行，等价于文档里的原子语句
function takeQuota(a, key, seconds, limit){
  const now = Date.now();
  const rec = a.quotas[key];
  if(!rec || rec.expires <= now){
    a.quotas[key] = {count:1, expires: now + seconds*1000};
    return true;
  }
  if(rec.count >= limit) return false;
  rec.count += 1;
  return true;
}
function cleanup(a){
  const now = Date.now();
  for(const k of Object.keys(a.codes)) if(a.codes[k].expires <= now) delete a.codes[k];
  for(const k of Object.keys(a.quotas)) if(a.quotas[k].expires <= now) delete a.quotas[k];
}

// 发送验证码：配额 -> 安全随机码 -> 存摘要 -> 真实发信。
// 发信失败必须删除已存摘要并回退本次配额，保证用户能立刻重试，且不留幽灵验证码。
async function issueCode(email, purpose, ip){
  const a = loadAuth();
  cleanup(a);
  const who  = hmac('email:'+email).slice(0,32);
  const from = hmac('ip:'+ip).slice(0,32);
  const quotas = [
    ['email:'+who+':minute', 60, 1],
    ['email:'+who+':day', 86400, 5],
    ['ip:'+from+':hour', 3600, 10],
    ['site:day', 86400, 200]
  ];
  for(const [k,s,l] of quotas){
    if(!takeQuota(a,k,s,l)){
      saveAuth(a);
      throw new EmailCodeError('发送太频繁，请 60 秒后再试', 429);
    }
  }
  const code = String(crypto.randomInt(0,1000000)).padStart(6,'0');
  const key = codeKey(purpose,email);
  a.codes[key] = {hash: codeHash(purpose,email,code), expires: Date.now()+300000, attempts: 0};
  saveAuth(a);
  try{
    await deliverCode(email, code, purpose);
  }catch(e){
    console.error('[发信失败] 收件人=' + email + ' 原因=' + (e && e.message ? e.message : e));
    const b = loadAuth();
    delete b.codes[key];                       // 删码，杜绝"显示了码却校验不过"
    for(const [k] of quotas){                 // 回退本次配额，允许立即重试
      if(b.quotas[k] && b.quotas[k].count > 0) b.quotas[k].count -= 1;
    }
    saveAuth(b);
    throw new EmailCodeError('验证码邮件发送失败，请稍后重试', 503);
  }
  return;
}

function consumeCode(email, code, purpose){
  const a = loadAuth();
  if(typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) return {ok:false, error:'验证码是 6 位数字'};
  const key = codeKey(purpose,email);
  const rec = a.codes[key];
  if(!rec){
    return {ok:false, error:'请先获取验证码或验证码已使用'};
  }
  if(rec.expires <= Date.now()){
    delete a.codes[key]; saveAuth(a);
    return {ok:false, error:'验证码已过期，请重新获取'};
  }
  if(rec.attempts >= 5){
    delete a.codes[key]; saveAuth(a);
    return {ok:false, error:'错误次数过多，请重新获取验证码'};
  }
  const expected = Buffer.from(rec.hash,'hex');
  const actual = Buffer.from(codeHash(purpose,email,code.trim()),'hex');
  if(expected.length !== actual.length || !crypto.timingSafeEqual(expected,actual)){
    rec.attempts += 1;
    const left = 5 - rec.attempts;
    if(left <= 0) delete a.codes[key];
    saveAuth(a);
    return {ok:false, error: left>0 ? ('验证码错误，还可试 '+left+' 次') : '错误次数过多，请重新获取验证码'};
  }
  delete a.codes[key];
  saveAuth(a);
  return {ok:true};
}

// 测试替身：仅当显式设置 EMAIL_DEV_OUTBOX 且非 production 时写文件不真发信。
// 生产路径始终走真实 SMTP，不提供任何"演示模式"回退。
async function deliverCode(to, code, purpose){
  const outbox = process.env.EMAIL_DEV_OUTBOX;
  if(outbox && process.env.NODE_ENV !== 'production'){
    fs.appendFileSync(outbox, JSON.stringify({to, code, purpose, time:new Date().toISOString()})+'\n', 'utf8');
    return;
  }
  await sendMail(to, code);
}

// 纯 Node 原生 TLS 实现 SMTP 发信（零依赖，等价于 Nodemailer 的 465/TLS 配置）
function sendMail(to, code){
  return new Promise((resolve, reject)=>{
    const cfg = smtpCfg();
    if(!cfg.user || !cfg.pass) return reject(new Error('NO_SMTP_CONFIG'));
    let sock;
    try{ sock = tls.connect({host:cfg.host, port:cfg.port, servername:cfg.host}); }
    catch(e){ return reject(new Error('CONNECT_'+e.message)); }
    sock.setEncoding('utf8');
    const enc = v => Buffer.from(v,'utf8').toString('base64');
    const what = '登录';
    const body = Buffer.from('您的'+what+'验证码为 '+code+'，5 分钟内有效。如非本人操作，请忽略此邮件。\r\nYour verification code is '+code+'. It expires in 5 minutes.','utf8')
      .toString('base64').replace(/(.{76})/g,'$1\r\n');
    const data = [
      'From: =?UTF-8?B?'+enc('同频 SAME FREQ')+'?= <'+cfg.from+'>',
      'To: <'+to+'>',
      'Subject: =?UTF-8?B?'+enc('同频 · '+what+'验证码')+'?=',
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '', body, '.'
    ].join('\r\n');
    const steps = [
      ()=>'EHLO localhost\r\n',
      ()=>'AUTH LOGIN\r\n',
      ()=>enc(cfg.user)+'\r\n',
      ()=>enc(cfg.pass)+'\r\n',
      ()=>'MAIL FROM:<'+cfg.from+'>\r\n',
      ()=>'RCPT TO:<'+to+'>\r\n',
      ()=>'DATA\r\n',
      ()=>data+'\r\n',
      ()=>'QUIT\r\n'
    ];
    let stage=0, acc='', done=false;
    const timer = setTimeout(()=>{ if(!done){ done=true; sock.destroy(); reject(new Error('SMTP_TIMEOUT')); } }, 15000);
    sock.on('error', e=>{ if(!done){ done=true; clearTimeout(timer); reject(e); } });
    sock.on('close', ()=>{ if(!done){ done=true; clearTimeout(timer); if(stage>=steps.length-1) resolve(true); else reject(new Error('SMTP_CLOSED')); } });
    sock.on('data', chunk=>{
      acc += chunk;
      let i;
      while((i=acc.indexOf('\r\n'))>=0){
        const line=acc.slice(0,i); acc=acc.slice(i+2);
        if(!/^\d{3} /.test(line)) continue;   // 忽略多行响应的 "250-XXX"
        const num=parseInt(line.slice(0,3),10);
        if(num>=400){ done=true; clearTimeout(timer); sock.destroy(); reject(new Error('SMTP_'+line)); return; }
        if(stage<steps.length) sock.write(steps[stage++]());
      }
    });
  });
}

// 严格按 SMTP 状态码推进：只有收到 235（认证成功）才算通过。
// 修复旧版误判：之前发出密码就返回成功，导致 535 登录失败也显示 ok:true。
function smtpProbe(cfg){
  return new Promise(resolve=>{
    const enc = v => Buffer.from(v,'utf8').toString('base64');
    let sock;
    try{ sock = tls.connect({host:cfg.host, port:cfg.port, servername:cfg.host}); }
    catch(e){ return resolve({ok:false, error:'CONNECT_'+e.message}); }
    sock.setEncoding('utf8');
    let stage=0, acc='', done=false, lastLine='';
    const finish=(ok,err)=>{ if(done)return; done=true; clearTimeout(timer); try{sock.write('QUIT\r\n')}catch(e){}; try{sock.destroy()}catch(e){}; resolve({ok, error:err||null, lastLine:lastLine||null}); };
    const timer=setTimeout(()=>finish(false,'SMTP_TIMEOUT(15s)'),15000);
    sock.on('error', e=>finish(false,'SOCKET_'+e.message));
    sock.on('close', ()=>{ if(!done) finish(false,'SMTP_CLOSED_BEFORE_AUTH'); });
    sock.on('data', chunk=>{
      acc += chunk;
      let i;
      while((i=acc.indexOf('\r\n'))>=0){
        const line=acc.slice(0,i); acc=acc.slice(i+2);
        // 只认最终响应行（"250 " / "235 " / "535 "），忽略 EHLO 的多行 "250-XXX"
        if(!/^\d{3} /.test(line)) continue;
        const num=parseInt(line.slice(0,3),10);
        lastLine=line;
        if(num===235) return finish(true);                       // 真正认证成功
        if(num>=400 && num!==334) return finish(false,'SMTP_'+line);  // 535 等如实返回
        if(num>=400) continue;
        if(num===334){                                          // AUTH LOGIN 的用户名/密码挑战
          if(stage===1) sock.write(enc(cfg.user)+'\r\n');
          else if(stage===2) sock.write(enc(cfg.pass)+'\r\n');
          stage++;
          continue;
        }
        if(stage===0){ sock.write('EHLO localhost\r\n'); stage=1; }   // 220 greeting
        else if(stage===1){ sock.write('AUTH LOGIN\r\n'); }            // EHLO 完成
      }
    });
  });
}

function cors(res){
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
}
function json(res, code, obj){
  res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(obj));
}
function readBody(req, cb){
  let body='';
  req.on('data', c=>{ body+=c; if(body.length>1e6) req.destroy(); });
  req.on('end', ()=>{ try{ cb(JSON.parse(body||'{}')); }catch(e){ cb(null); } });
}

/* ---- 好友关系工具 ---- */
function normAccount(x){ return String(x||'').trim().toLowerCase(); }
function pairKey(a,b){ const x=normAccount(a),y=normAccount(b); return x<y?(x+'|'+y):(y+'|'+x); }
function isFriend(data,a,b){ const k=pairKey(a,b); return (data.friends||[]).some(f=>f&&f.pair===k); }
function friendName(data,account){
  const u=(data.users||[]).find(x=>normAccount(x.account||x.phone)===normAccount(account));
  return u ? String(u.name||account).slice(0,20) : String(account).split('@')[0].slice(0,20);
}


/* ========== 支付宝网页应用收款 ========== SF_WAP_PAY_2026
   AI 网页应用收款默认使用 page.pay / FAST_INSTANT_TRADE_PAY（PC 与 H5）。
   显式配置的原有 wap.pay、即刻收仍予以保留，不混用对应商品码。
   只有验签和业务校验通过的通知或服务端查单才能更新已支付状态。
*/
const PAY_GW_PROD = 'https://openapi.alipay.com/gateway.do';
const PAY_GW_SANDBOX = 'https://openapi-sandbox.dl.alipaydev.com/gateway.do';

// 商品与价格由服务端定义，前端传入的金额一律不采信
const FRAME_SKUS = {
  aurora: {name:'极光流光', price:'6.00', desc:'双色光环缓缓流动'},
  galaxy: {name:'星河碎钻', price:'6.00', desc:'细闪星点环绕'},
  gold:   {name:'鎏金细边', price:'6.00', desc:'暖金描边与柔光'},
  neon:   {name:'霓虹脉冲', price:'6.00', desc:'冷暖渐变呼吸光'},
  bloom:  {name:'花信风',   price:'6.00', desc:'柔粉花瓣轻环'}
};

function payCfg(){
  if (SANDBOX_MODE) {
    const sandbox = JSON.parse(fs.readFileSync(SANDBOX_FILE, 'utf8'));
    const app = sandbox.appIds && sandbox.appIds[0];
    if (!app || !app.appId || !app.appPrivatePkcsKey || !app.alipayPublicKey || !app.pid)
      throw new Error('支付宝沙箱配置不完整，请重新校验配置');
    return {
      appId:app.appId, privateKey:app.appPrivatePkcsKey, alipayPublicKey:app.alipayPublicKey,
      sellerId:app.pid, sandbox:true, gateway:PAY_GW_SANDBOX,
      method:'alipay.trade.page.pay', notifyUrl:'', returnUrl:'',
      nowpay:{enabled:false, productId:'', skuMap:{}}, ready:true
    };
  }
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
  const sandbox = sandboxRaw ? /^(1|true|yes)$/i.test(sandboxRaw) : false;
  // AI 网页应用收款统一走 page.pay；原有签约产品可显式指定 payMethod。
  const method = pick('ALIPAY_METHOD', c.payMethod) || 'alipay.trade.page.pay';
  const appId = pick('AIPAY_APP_ID', c.appId);
  const privateKey = pick('AIPAY_PRIVATE_KEY', c.privateKey);
  const alipayPublicKey = pick('AIPAY_ALIPAY_PUBLIC_KEY', c.alipayPublicKey);
  // ===== Vibe Pay 即刻收（数字权益收款，不走网站支付）SF_NOWPAY_2026 =====
  // 开启条件：配置里 nowpay.enabled=true 且填了 nowpay.productId
  const nowpayRaw = c.nowpay || {};
  const nowpay = {
    enabled: /^(1|true|yes)$/i.test(String(pick('SF_NOWPAY_ENABLED', nowpayRaw.enabled) || '')),
    productId: pick('SF_NOWPAY_PRODUCT_ID', nowpayRaw.productId),
    skuMap: (nowpayRaw.skuMap && typeof nowpayRaw.skuMap === 'object') ? nowpayRaw.skuMap : {}
  };
  return {
    appId, privateKey, alipayPublicKey, method,
    sellerId: pick('ALIPAY_SELLER_ID', c.sellerId),
    sandbox,
    gateway: pick('ALIPAY_GATEWAY', c.gateway) || (sandbox ? PAY_GW_SANDBOX : PAY_GW_PROD),
    notifyUrl: pick('ALIPAY_NOTIFY_URL', c.notifyUrl),
    returnUrl: pick('ALIPAY_RETURN_URL', c.returnUrl),
    nowpay,
    ready: !!(appId && privateKey && alipayPublicKey && pick('ALIPAY_SELLER_ID', c.sellerId))
  };
}
function paySdk(cfg) {
  return new AlipaySdk({
    appId:cfg.appId, privateKey:cfg.privateKey, alipayPublicKey:cfg.alipayPublicKey,
    gateway:cfg.gateway, signType:'RSA2', keyType:'PKCS1', camelcase:false, timeout:12000
  });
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
function payVerifySign(params, cfg){
  try { return paySdk(cfg).checkNotifySignV2(params); } catch(e){ return false; }
}
const payEsc = s => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function payPageForm(cfg, order, returnUrl, notifyUrl){
  const extra = {};
  if (returnUrl) extra.returnUrl = returnUrl;
  if (notifyUrl) extra.notifyUrl = notifyUrl;
  const isWap = cfg.method === 'alipay.trade.wap.pay';
  const biz = {
    out_trade_no: order.outTradeNo,
    total_amount: order.amount,
    subject: order.subject,
    product_code: isWap ? 'QUICK_WAP_WAY' : 'FAST_INSTANT_TRADE_PAY'
  };
  if (isWap && returnUrl) biz.quit_url = returnUrl;   // 手机网站支付：中途退出返回地址
  return paySdk(cfg).pageExec(cfg.method, 'POST', {...extra, bizContent:biz});
}
// 所有网关响应由官方 SDK 校验原始签名，失败不会进入订单状态更新。
async function payGatewayRequest(cfg, method, biz){
  if (!cfg.ready || !cfg.alipayPublicKey) throw new Error('支付配置未就绪');
  const response = await paySdk(cfg).exec(method, {bizContent:biz}, {validateSign:true});
  return {response, verified:true};
}
function payOrderNo(){
  return 'SF' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(3).toString('hex').toUpperCase();
}
// ===== Vibe Pay 即刻收：获取购买入口 SF_NOWPAY_2026 =====
// 在「即刻收」小程序签约建商品后拿到 productId / sku_id，填进管理页即可
function nowpayBizId(cfg, sku){
  const m = cfg.nowpay && cfg.nowpay.skuMap;
  return (m && (m[sku] || m['*'])) || '';
}
function nowpayCreate(cfg, order, returnUrl){
  const biz = {
    out_request_no: order.outTradeNo,              // 幂等号，与订单号一致，重试不换号
    out_product_id: cfg.nowpay.productId,
    external_buyer_id: normAccount(order.account), // 与登录账号绑定，付款后据此查权益
    callback_url: returnUrl || undefined
  };
  const skuId = nowpayBizId(cfg, order.sku);
  if (skuId) biz.sku_id = skuId;
  Object.keys(biz).forEach(k => { if (biz[k] === undefined) delete biz[k]; });
  // 即刻收固定走正式网关，签名方式与现有 RSA2 一致
  const callCfg = Object.assign({}, cfg, {gateway: PAY_GW_PROD, sandbox: false});
  return payGatewayRequest(callCfg, 'alipay.aipay.nowpaydirect.purchase.create', biz).then(r => {
    const rp = r.response || {};
    if (!r.verified) throw new Error('支付结果校验未通过');
    if (rp.code !== '10000') throw new Error(rp.sub_msg || rp.msg || '下单失败');
    if (!rp.purchase_url && !rp.purchase_qr_code) throw new Error('支付宝未返回购买入口');
    return {purchaseUrl: rp.purchase_url || '', qrCode: rp.purchase_qr_code || '', expireTime: rp.expire_time || ''};
  });
}
// 查权益：decision=ALLOW 才说明用户已购买，付款页返回后必须重新查
function nowpayConsult(cfg, account){
  const biz = {
    out_product_id: cfg.nowpay.productId,
    external_buyer_id: normAccount(account)
  };
  const callCfg = Object.assign({}, cfg, {gateway: PAY_GW_PROD, sandbox: false});
  return payGatewayRequest(callCfg, 'alipay.aipay.nowpaydirect.purchase.consult', biz).then(r => {
    const rp = r.response || {};
    if (!r.verified) return {allowed:false, pending:true};
    if (rp.code !== '10000') return {allowed:false, pending:false, error:rp.sub_msg || rp.msg || ''};
    return {
      allowed: rp.decision === 'ALLOW',
      pending: rp.decision !== 'ALLOW' && rp.decision !== 'DENY',
      decision: rp.decision,
      validUntil: rp.valid_until || ''
    };
  });
}
function payGrant(data, order, tradeNo){
  if (order.status === 'REFUNDED') return;
  const acc = normAccount(order.account);
  if (!(data.entitlements||[]).some(e => e && normAccount(e.account) === acc && e.sku === order.sku)) {
    data.entitlements.push({account:acc, sku:order.sku, outTradeNo:order.outTradeNo, tradeNo:tradeNo||'', time:Date.now()});
  }
  if (order.status !== 'PAID') { order.status = 'PAID'; order.paidAt = Date.now(); order.tradeNo = tradeNo||''; }
}
function paidStatus(tradeStatus){
  return tradeStatus === 'TRADE_SUCCESS' || tradeStatus === 'TRADE_FINISHED';
}
function payAmount(value){
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(String(value ?? ''));
  return m ? BigInt(m[1])*100n + BigInt((m[2]||'').padEnd(2,'0')) : null;
}
function payMac(value){
  return crypto.createHmac('sha256', secret()).update('payment\0'+value).digest('base64url');
}
function payEqual(a, b){
  const x=Buffer.from(String(a||'')), y=Buffer.from(String(b||''));
  return x.length===y.length && crypto.timingSafeEqual(x,y);
}
function paySetSession(res, account){
  const payload=Buffer.from(JSON.stringify({account,expires:Date.now()+7*86400000})).toString('base64url');
  res.setHeader('Set-Cookie','sf_pay='+payload+'.'+payMac(payload)+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800');
}
function payAccount(req){
  try {
    const cookie=/(?:^|;\s*)sf_pay=([^;]+)/.exec(req.headers.cookie||'');
    if(!cookie) return '';
    const [payload,sign]=cookie[1].split('.');
    if(!payEqual(sign,payMac(payload))) return '';
    const session=JSON.parse(Buffer.from(payload,'base64url'));
    return session.expires>Date.now() ? normAccount(session.account) : '';
  } catch(e){ return ''; }
}
function payAccess(order){ return payMac(order.outTradeNo+'\0'+order.account); }
function payCanRead(req, order, access){
  return payAccount(req)===normAccount(order.account) || payEqual(access,payAccess(order));
}
function payMatches(order, response, cfg){
  return order.appId===cfg.appId && order.sandbox===cfg.sandbox
    && response.out_trade_no===order.outTradeNo
    && payAmount(response.total_amount)!==null
    && payAmount(response.total_amount)===payAmount(order.amount)
    && !!cfg.sellerId && response.seller_id===cfg.sellerId
    && (!response.app_id || response.app_id===cfg.appId);
}
async function payRefresh(no){
  const cfg=payCfg(), snapshot=load();
  const order=snapshot.orders.find(o=>o.outTradeNo===no);
  if(!order) return {ok:false,status:'UNKNOWN',error:'订单不存在'};
  if(order.status==='PAID'||order.status==='REFUNDED'||order.status==='CLOSED')
    return {ok:true,status:order.status,sku:order.sku};
  if(!cfg.ready || order.appId!==cfg.appId || order.sandbox!==cfg.sandbox)
    return {ok:false,status:'UNKNOWN',error:'订单与当前支付环境不匹配'};
  if(cfg.nowpay.enabled && cfg.nowpay.productId){
    const result=await nowpayConsult(cfg,order.account);
    if(!result.allowed) return {ok:true,status:result.decision==='DENY'?'CLOSED':'PENDING'};
    const data=load(), current=data.orders.find(o=>o.outTradeNo===no);
    payGrant(data,current,'NOWPAY'); save(data);
    return {ok:true,status:'PAID',sku:order.sku};
  }
  const {response:rp}=await payGatewayRequest(cfg,'alipay.trade.query',{out_trade_no:no});
  if(rp.code==='40004' && rp.sub_code==='ACQ.TRADE_NOT_EXIST') return {ok:true,status:'PENDING'};
  if(rp.code!=='10000'||!payMatches(order,rp,cfg)) return {ok:false,status:'UNKNOWN',error:'交易结果尚未核验'};
  const data=load(), current=data.orders.find(o=>o.outTradeNo===no);
  if(paidStatus(rp.trade_status)){ payGrant(data,current,String(rp.trade_no||'')); save(data); }
  else if(rp.trade_status==='TRADE_CLOSED' && current.status==='PENDING'){ current.status='CLOSED';save(data); }
  return {ok:true,status:paidStatus(rp.trade_status)?current.status:rp.trade_status==='TRADE_CLOSED'?'CLOSED':rp.trade_status==='WAIT_BUYER_PAY'?'PENDING':'UNKNOWN',sku:order.sku};
}
async function payReconcile(){
  const cfg=payCfg();
  if(!cfg.ready) return;
  const due=load().orders.filter(o=>o.status==='PENDING'&&o.appId===cfg.appId&&o.sandbox===cfg.sandbox&&(!o.nextCheckAt||o.nextCheckAt<=Date.now())).slice(0,5);
  for(const order of due){
    const data=load(), current=data.orders.find(o=>o.outTradeNo===order.outTradeNo);
    current.checkAttempts=(current.checkAttempts||0)+1;
    current.nextCheckAt=Date.now()+Math.min(3600000,30000*2**Math.min(current.checkAttempts,7));
    save(data);
    try{await payRefresh(order.outTradeNo);}catch(e){console.warn('[pay] 查单暂不可用，保留待确认订单');}
  }
}
function payRefundSuccess(data, order, refund){
  refund.status='REFUND_SUCCESS';
  refund.completedAt=refund.completedAt||Date.now();
  const total=(order.refunds||[]).filter(r=>r.status==='REFUND_SUCCESS').reduce((n,r)=>n+payAmount(r.amount),0n);
  if(total===payAmount(order.amount)){
    order.status='REFUNDED';
    data.entitlements=data.entitlements.filter(e=>e.outTradeNo!==order.outTradeNo);
  }
}
async function payRefundQuery(no, requestId){
  const data=load(), order=data.orders.find(o=>o.outTradeNo===no);
  const refund=order && (order.refunds||[]).find(r=>r.id===requestId);
  if(!refund) return {ok:false,error:'退款记录不存在'};
  if(refund.status==='REFUND_SUCCESS') return {ok:true,status:refund.status};
  if(Date.now()-refund.time<10000) return {ok:true,status:'PENDING'};
  const cfg=payCfg();
  if(order.appId!==cfg.appId||order.sandbox!==cfg.sandbox) return {ok:false,error:'退款环境不匹配'};
  const {response:rp}=await payGatewayRequest(cfg,'alipay.trade.fastpay.refund.query',{out_trade_no:no,out_request_no:requestId});
  if(rp.code!=='10000'||rp.out_trade_no!==no||rp.out_request_no!==requestId||payAmount(rp.refund_amount)!==payAmount(refund.amount))
    return {ok:false,status:'UNKNOWN',error:'退款结果尚未核验'};
  if(rp.refund_status==='REFUND_SUCCESS'){
    const latest=load(), current=latest.orders.find(o=>o.outTradeNo===no), record=current.refunds.find(r=>r.id===requestId);
    payRefundSuccess(latest,current,record);save(latest);
    return {ok:true,status:'REFUND_SUCCESS'};
  }
  return {ok:true,status:'PENDING'};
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
    + 'var n=0;function tick(){fetch("/api/pay/status?no="+encodeURIComponent(no)+"&access="+encodeURIComponent(q.get("access")||"")).then(function(r){return r.json();})'
    + '.then(function(d){if(d.status==="PAID"){document.getElementById("st").textContent="✓ 已解锁，回到同频就能用啦";return;}'
    + 'if(++n<40){setTimeout(tick,2000);}else{document.getElementById("st").textContent="还没查到付款记录，稍后回同频再看看";}})'
    + '.catch(function(){if(++n<40)setTimeout(tick,2000);});}tick();})();<\/script></body></html>';
}

const MIME = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};

const server = http.createServer((req, res) => {
  cors(res);
  if(req.method === 'OPTIONS'){ res.writeHead(204); res.end(); return; }
  const u = new URL(req.url, 'http://x');
  const urlPath = u.pathname;

  // 页面据此决定是否显示"验证码已发到邮箱"，不泄露任何设置
  if(urlPath === '/api/auth/email' && req.method === 'GET'){
    return json(res, 200, {enabled: emailEnabled(), resendAfterSeconds: 60});
  }

  if(urlPath === '/api/data' && req.method === 'GET'){
    const {orders, entitlements, ...publicData}=load();
    return json(res,200,publicData);
  }
  if(urlPath === '/pay/sandbox' && req.method === 'GET'){
    if(!SANDBOX_MODE || !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)){
      res.writeHead(404);return res.end('Not found');
    }
    paySetSession(res,'sandbox@samefreq.local');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    return res.end('<!doctype html><meta charset="utf-8"><title>同频 · 支付宝沙箱</title><p>正在进入本地沙箱，使用沙箱资金，不发生真实收款。</p><a href="/">进入网站</a><script>localStorage.setItem("tongpin_account:me",JSON.stringify({account:"sandbox@samefreq.local",at:Date.now(),mode:"server"}));location.replace("/");</script>');
  }
  if(urlPath === '/api/pay/logout' && req.method === 'POST'){
    res.setHeader('Set-Cookie','sf_pay=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    return json(res,200,{ok:true});
  }


  // ===== SF_COLLECT_QR_2026 · 收款码方案（个人收款码 / 吱口令，无需签约） =====
  function collectCfg(){
    let c={}; try{ c=(loadConfig().collect)||{}; }catch(e){}
    return {
      enabled: c.enabled === true && !!(c.qr || c.code || c.link),
      code: String(c.code||''), link: String(c.link||''),
      qr: String(c.qr||''), note: String(c.note||''),
      amountNote: String(c.amountNote||'')
    };
  }
  if (urlPath === '/api/collect/config' && req.method === 'GET') {
    return json(res, 200, {ok:true, cfg:collectCfg(),
      skus:Object.keys(FRAME_SKUS).map(k=>Object.assign({id:k}, FRAME_SKUS[k]))});
  }
  if (urlPath === '/api/collect/confirm' && req.method === 'POST') {
    return json(res,409,{ok:false,error:'需要支付宝核验到账后才能解锁，请使用网站支付'});
  }
  // ===== 支付宝 AI 付 · 收款 =====
  if (urlPath === '/api/pay/config' && req.method === 'GET') {
    const cfg = payCfg();
    return json(res, 200, {
      ok: true, configured: cfg.ready, sandbox: cfg.sandbox,
      skus: Object.keys(FRAME_SKUS).map(k => Object.assign({id:k}, FRAME_SKUS[k]))
    });
  }
  if (urlPath === '/api/pay/entitlements' && req.method === 'GET') {
    const me = payAccount(req);
    if(!me) return json(res,401,{ok:false,reauth:true,error:'请先通过邮箱验证码重新登录'});
    const data = load();
    return json(res, 200, {ok:true, frames: (data.entitlements||[])
      .filter(e => e && normAccount(e.account) === me).map(e => e.sku)});
  }
  if (urlPath === '/api/pay/create' && req.method === 'POST') {
    return readBody(req, obj => {
      const cfg = payCfg();
      const me = normAccount(obj && (obj.account || obj.me));
      const sku = String(obj && obj.sku || '');
      if(!payAccount(req)||payAccount(req)!==me) return json(res,401,{ok:false,reauth:true,error:'请先通过邮箱验证码重新登录'});
      if (!me || !FRAME_SKUS[sku]) return json(res,400,{ok:false,error:'参数有误'});
      if (!cfg.ready) return json(res,200,{ok:false,configured:false,error:'收款能力尚未开通'});
      const data = load();
      // 已解锁不重复收费
      if ((data.entitlements||[]).some(e => e && normAccount(e.account)===me && e.sku===sku))
        return json(res,200,{ok:false,already:true,error:'这款已经解锁了'});
      // 同款存在待支付订单时复用，避免重复下单
      let order = (data.orders||[]).find(o => o && normAccount(o.account)===me && o.sku===sku && o.status==='PENDING'&&o.appId===cfg.appId&&o.sandbox===cfg.sandbox);
      if (!order) {
        order = {
          outTradeNo: payOrderNo(), account: me, sku: sku,
          subject: '同频 · '+FRAME_SKUS[sku].name+' 头像框',
          amount: FRAME_SKUS[sku].price, status: 'PENDING', time: Date.now(),
          appId:cfg.appId, sandbox:cfg.sandbox
        };
        data.orders.push(order); save(data);
      }
      const host = String(req.headers.host || '');
      const base = cfg.returnUrl || new URL('/pay/return',process.env.SITE_ORIGIN || 'http://'+host).href;
      const returnTarget=new URL(base);
      returnTarget.searchParams.set('no',order.outTradeNo);
      returnTarget.searchParams.set('access',payAccess(order));
      const returnUrl=returnTarget.href;
      // 即刻收模式：返回购买链接/二维码，由前端跳转支付宝托管购买页
      if (cfg.nowpay && cfg.nowpay.enabled && cfg.nowpay.productId) {
        if (!cfg.ready) return json(res,200,{ok:false,configured:false,error:'即刻收还缺应用密钥，请先在收款设置里填好'});
        return nowpayCreate(cfg, order, returnUrl).then(r => {
          return json(res,200,{ok:true, mode:'nowpay', outTradeNo:order.outTradeNo,
            amount:order.amount, sandbox:false, purchaseUrl:r.purchaseUrl,
            qrCode:r.qrCode, expireTime:r.expireTime});
        }).catch(e => {
          return json(res,200,{ok:false,error:'即刻收下单失败：'+e.message});
        });
      }
      try {
        const html = payPageForm(cfg, order, returnUrl, cfg.notifyUrl);
        return json(res,200,{ok:true, mode:cfg.method==='alipay.trade.page.pay'?'web':'wap', outTradeNo:order.outTradeNo, amount:order.amount,
          sandbox:cfg.sandbox, accessToken:payAccess(order), paymentHtml:html});
      } catch(e) {
        console.warn('[pay] 支付表单生成失败，请检查支付配置');
        return json(res,503,{ok:false,error:'支付服务暂不可用，请联系管理员'});
      }
    });
  }
  if (urlPath === '/api/pay/status' && req.method === 'GET') {
    const no = String(u.searchParams.get('no') || '');
    const data = load();
    const order = (data.orders||[]).find(o => o && o.outTradeNo === no);
    if (!order) return json(res,200,{ok:false,status:'UNKNOWN',error:'订单不存在'});
    if(!payCanRead(req,order,u.searchParams.get('access'))) return json(res,403,{ok:false,status:'UNKNOWN',error:'无权查看该订单'});
    payRefresh(no).then(result=>json(res,200,result))
      .catch(()=>json(res,200,{ok:true,status:'UNKNOWN',error:'支付宝暂未返回可核验结果，请稍后重试'}));
    return;
  }
  if (urlPath === '/api/admin/pay/refund' && req.method === 'POST') {
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    return readBody(req,async obj=>{
      const cfg=payCfg(), data=load(), no=String(obj&&obj.outTradeNo||''), id=String(obj&&obj.requestId||'');
      const order=data.orders.find(o=>o.outTradeNo===no);
      if(!order||!['PAID','REFUNDED'].includes(order.status)||order.appId!==cfg.appId||order.sandbox!==cfg.sandbox)
        return json(res,400,{ok:false,error:'只能退款当前支付环境内已付款的订单'});
      const amount=payAmount(obj.amount);
      if(!/^[A-Za-z0-9_-]{1,64}$/.test(id)||amount===null||amount<=0n)
        return json(res,400,{ok:false,error:'请填写有效的退款金额与唯一 requestId，重试须复用该编号'});
      order.refunds=order.refunds||[];
      const existing=order.refunds.find(r=>r.id===id), reason=String(obj.reason||'用户申请退款').slice(0,80);
      if(existing){
        if(payAmount(existing.amount)!==amount||existing.reason!==reason) return json(res,409,{ok:false,error:'退款编号已使用，不能修改原退款参数'});
        try{return json(res,200,await payRefundQuery(no,id));}
        catch(e){return json(res,202,{ok:true,status:'UNKNOWN',requestId:id,error:'退款结果待确认，请使用原编号查询'});}
      }
      if(data.orders.some(o=>(o.refunds||[]).some(r=>r.id===id))) return json(res,409,{ok:false,error:'退款编号已用于其他订单'});
      const reserved=order.refunds.reduce((n,r)=>n+payAmount(r.amount),0n);
      if(reserved+amount>payAmount(order.amount)) return json(res,400,{ok:false,error:'累计退款不能超过实付金额'});
      const amountText=String(amount/100n)+'.'+String(amount%100n).padStart(2,'0');
      order.refunds.push({id,amount:amountText,reason,status:'UNKNOWN',time:Date.now()});
      save(data);
      try{
        const {response:rp}=await payGatewayRequest(cfg,'alipay.trade.refund',{out_trade_no:no,refund_amount:amountText,refund_reason:reason,out_request_no:id});
        const latest=load(), current=latest.orders.find(o=>o.outTradeNo===no), refund=current.refunds.find(r=>r.id===id);
        if(rp.code==='10000'&&rp.out_trade_no===no&&rp.trade_no===current.tradeNo&&rp.fund_change==='Y'&&payAmount(rp.refund_fee)===amount){
          payRefundSuccess(latest,current,refund);save(latest);
          return json(res,200,{ok:true,status:'REFUND_SUCCESS',requestId:id});
        }
        return json(res,202,{ok:true,status:'PENDING',requestId:id,error:'退款资金结果待确认，请稍后使用原编号查询'});
      }catch(e){return json(res,202,{ok:true,status:'UNKNOWN',requestId:id,error:'退款结果未知，请勿更换编号再次退款'});}
    });
  }
  if(urlPath==='/api/admin/pay/refund-query'&&req.method==='GET'){
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    payRefundQuery(u.searchParams.get('no'),u.searchParams.get('requestId')).then(r=>json(res,200,r))
      .catch(()=>json(res,200,{ok:true,status:'UNKNOWN',error:'退款结果待确认'}));
    return;
  }
  if(urlPath==='/api/admin/pay/close'&&req.method==='POST'){
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    return readBody(req,async obj=>{
      const no=String(obj&&obj.outTradeNo||''), cfg=payCfg();
      const order=load().orders.find(o=>o.outTradeNo===no);
      if(!order||order.appId!==cfg.appId||order.sandbox!==cfg.sandbox) return json(res,400,{ok:false,error:'订单环境不匹配'});
      if(order.status==='CLOSED') return json(res,200,{ok:true,status:'CLOSED'});
      try{
        const state=await payRefresh(no);
        if(state.status==='PAID'||state.status==='REFUNDED') return json(res,409,{ok:false,error:'已付款订单不能关闭'});
        if(state.status==='CLOSED') return json(res,200,state);
        if(state.status!=='PENDING') return json(res,409,{ok:false,error:'交易状态未知，请先查单'});
        const {response:rp}=await payGatewayRequest(cfg,'alipay.trade.close',{out_trade_no:no});
        if(rp.code!=='10000'||rp.out_trade_no!==no) return json(res,409,{ok:false,error:'关单结果尚未确认'});
        const data=load(), current=data.orders.find(o=>o.outTradeNo===no);
        if(current.status!=='PENDING') return json(res,409,{ok:false,error:'订单状态已变化，请重新查询'});
        current.status='CLOSED';save(data);
        return json(res,200,{ok:true,status:'CLOSED'});
      }catch(e){return json(res,503,{ok:false,error:'关单结果未知，请通过原订单号重新查询'});}
    });
  }
  if (urlPath === '/api/pay/notify' && req.method === 'POST') {
    return readFormBody(req, params => {
      const cfg = payCfg();
      const plain = text => { res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'}); res.end(text); };
      if (!cfg.ready || !payVerifySign(params, cfg)) { console.warn('[pay] 通知验签失败'); return plain('fail'); }
      if (String(params.app_id||'') !== cfg.appId) return plain('fail');
      // 退款 / 关单 / 分账通知不得判定为付款成功
      if (!paidStatus(params.trade_status) || params.out_biz_no || params.gmt_refund || params.refund_fee) return plain('success');
      const no = String(params.out_trade_no||'');
      const data = load();
      const order = (data.orders||[]).find(o => o && o.outTradeNo === no);
      if (!order || !payMatches(order,params,cfg) || !params.trade_no || !params.notify_id) return plain('fail');
      if(order.notifyIds && order.notifyIds.includes(params.notify_id)) return plain('success');
      order.notifyIds=[...(order.notifyIds||[]),params.notify_id].slice(-100);
      payGrant(data, order, String(params.trade_no||''));   // 幂等
      save(data);
      return plain('success');
    });
  }
  if (urlPath === '/pay/return' && req.method === 'GET') {
    if(u.searchParams.has('no')){
      const order=load().orders.find(o=>o.outTradeNo===u.searchParams.get('no'));
      if(!order||!payCanRead(req,order,u.searchParams.get('access'))){
        res.writeHead(403,{'Content-Type':'text/plain; charset=utf-8'});return res.end('订单信息无法核验，请返回网站查看自己的订单');
      }
    }
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    return res.end(payReturnPage());
  }


  // 网页保存发信配置（setup.html 用），立即生效，无需重启
  if(urlPath === '/api/set-smtp' && req.method === 'POST'){
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    return readBody(req, obj => {
      const user = normalizeEmail(obj && obj.user);
      const pass = obj && String(obj.pass || '').trim();
      if(!user) return json(res,200,{ok:false,error:'邮箱格式不对'});
      if(!pass || pass.length < 16) return json(res,200,{ok:false,error:'授权码应是 16 位'});
      // 环境变量优先级更高；若管理员已用环境变量配置，拒绝在网页覆盖
      if(process.env.SMTP_USER || process.env.SMTP_PASS){
        return json(res,200,{ok:false,error:'当前使用环境变量配置，请到服务器修改'});
      }
      let cfg = {};
      try{ cfg = loadConfig(); }catch(e){}
      cfg.email = cfg.email || {};
      cfg.email.enabled = true;
      cfg.smtp = {
        host:'smtp.qq.com', port:465, secure:true,
        user, pass, from:user          // QQ 要求 From 与登录地址一致
      };
      try{
        const tmp = CONFIG_FILE + '.tmp';
        fs.writeFileSync(tmp, JSON.stringify(cfg,null,2),'utf8');
        fs.renameSync(tmp, CONFIG_FILE);
        console.log('[配置] 发信设置已更新，发件人=' + user.slice(0,3) + '***');
        return json(res,200,{ok:true});
      }catch(e){
        console.error('[配置] 写入失败', e);
        return json(res,200,{ok:false,error:'保存失败，请稍后重试'});
      }
    });
  }

  // 真实发信自测：只回通用结果，SMTP 原始响应写入服务器日志
  if(urlPath === '/api/mail-test' && req.method === 'GET'){
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    const to = normalizeEmail(u.searchParams.get('to') || '') || smtpCfg().user;
    return sendMail(to, '000000').then(()=>{
      json(res,200,{ok:true, message:'测试邮件已被邮件服务器接受，请查收（含垃圾箱）'});
    }).catch(e=>{
      console.error('[mail-test] 失败', e && e.message ? e.message : e);
      json(res,200,{ok:false, error:'邮件发送失败，请检查发信配置'});
    });
  }

  // 诊断：只回状态位与分类结论，不返回绝对路径、授权码或服务商原始报文
  if(urlPath === '/api/mail-diagnose' && req.method === 'GET'){
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    const cfg = smtpCfg();
    const info = {
      emailEnabled: emailEnabled(),
      source: cfg.source,
      configured: !!(cfg.user && cfg.pass),
      passFormat: cfg.pass ? (passLooksLikeAuthCode(cfg.pass) ? 'ok' : 'suspicious') : 'missing',
      fromMatchesUser: cfg.from === cfg.user,
      hostMatchesQQ: cfg.host === 'smtp.qq.com',
      portMatchesTLS: cfg.port === 465 && cfg.secure === true
    };
    if(!cfg.user || !cfg.pass){ info.probe={ok:false, reason:'NOT_CONFIGURED'}; return json(res,200,info); }
    return smtpProbe(cfg).then(r=>{
      // 将具体 SMTP 错误归类，避免外泄服务商报文与账号状态
      info.probe = {ok:r.ok, reason: r.ok ? 'AUTH_OK' : (String(r.error||'').includes('535') ? 'AUTH_REJECTED' : 'CONNECTION_FAILED')};
      return json(res,200,info);
    });
  }

  // 发送验证码：只有邮件真正被 SMTP 接受才返回成功。
  // 禁止降级演示模式、禁止返回验证码、禁止把内部错误文本发给客户端。
  if(urlPath === '/api/send-code' && req.method === 'POST'){
    return readBody(req, async obj => {
      const email = normalizeEmail(obj && obj.account);
      if(!email) return json(res,400,{ok:false,error:'请填写有效的邮箱地址'});
      if(!emailEnabled()){
        return json(res,503,{ok:false,error:'邮箱验证服务暂不可用，请联系管理员'});
      }
      try{
        await issueCode(email, 'login', clientIp(req));
        return json(res,200,{ok:true, resendAfterSeconds:60});
      }catch(e){
        if(e instanceof EmailCodeError) return json(res,e.status,{ok:false,error:e.message});
        console.error('[send-code] 未处理异常', e);
        return json(res,500,{ok:false,error:'验证码发送失败，请稍后重试'});
      }
    });
  }

  // 校验验证码
  if(urlPath === '/api/verify-code' && req.method === 'POST'){
    return readBody(req, obj => {
      const email = normalizeEmail(obj && obj.account);
      if(!email) return json(res,200,{ok:false,error:'请先填写有效邮箱'});
      const r = consumeCode(email, obj && obj.code, 'login');
      if(r.ok) paySetSession(res,email);
      return json(res,200,r);
    });
  }

  if(urlPath === '/api/user' && req.method === 'POST'){
    return readBody(req, obj => {
      const account = obj && (obj.account || obj.phone);
      if(!account) return json(res,400,{ok:false});
      const data = load();
      let user = data.users.find(x => (x.account||x.phone) === account);
      if(!user){
        user = {phone:account, account, type:obj.type || (account.includes('@')?'email':'phone'),
          name:obj.name || ('用户 '+account), lastSeen:Date.now()};
        data.users.push(user); save(data);
        console.log('新用户注册:', account);
      }else{
        user.lastSeen = Date.now();
        if(obj.name) user.name = obj.name;
        if(obj.type) user.type = obj.type;
        if(!user.account) user.account = user.phone;
        save(data);
      }
      return json(res,200,{ok:true,user});
    });
  }

  if(urlPath === '/api/users' && req.method === 'GET'){
    const me = u.searchParams.get('me')||'';
    const users = load().users.filter(x=>(x.account||x.phone)!==me)
      .map(x=>({phone:x.account||x.phone,account:x.account||x.phone,type:x.type||'phone',name:x.name,lastSeen:x.lastSeen}));
    return json(res,200,{users});
  }

  if(urlPath === '/api/chat' && req.method === 'GET'){
    const me=normAccount(u.searchParams.get('me')||''), other=normAccount(u.searchParams.get('other')||'');
    const data=load();
    const msgs=data.messages.filter(m=>m&&((normAccount(m.from)===me&&normAccount(m.to)===other)
      ||(normAccount(m.from)===other&&normAccount(m.to)===me)));
    chatMarkRead(data, me, other);   // 打开某个会话 = 已读该会话，不影响其他会话
    return json(res,200,{messages:msgs});
  }

  if(urlPath === '/api/chat/send' && req.method === 'POST'){
    return readBody(req, obj => {
      if(!obj||!obj.from||!obj.to||!obj.text) return json(res,400,{ok:false});
      const from=normAccount(obj.from), to=normAccount(obj.to), text=String(obj.text).slice(0,1000);
      if(from===to) return json(res,200,{ok:false,error:'不能给自己发消息'});
      const data=load();
      // 只有互为好友才能发送，避免"发给陌生人、对方却收不到"的假消息
      if(!isFriend(data,from,to)) return json(res,200,{ok:false,error:'你们还不是好友，请先发送好友申请并等待对方同意'});
      const msg={from,to,text,time:Date.now(),readBy:[]};
      data.messages.push(msg); save(data);
      return json(res,200,{ok:true,message:msg});
    });
  }

  // ===== 消息提醒：全局未读数 / 每个好友的未读数 / 待处理好友申请数 =====
  if(urlPath === '/api/chat/unread' && req.method === 'GET'){
    const me = normAccount(u.searchParams.get('me')||'');
    const data = load();
    const per = {}, lastText = {};
    let total = 0, latest = null;
    (data.messages||[]).forEach(m => {
      if (!msgUnreadFor(m, me)) return;
      const other = normAccount(m.from), t = Number(m.time)||0;
      per[other] = (per[other]||0) + 1; total++;
      const txt = String(m.text||'').slice(0,60);
      if (!lastText[other] || t >= (lastText[other].time||0)) lastText[other] = {text:txt, time:t};
      if (!latest || t >= (latest.time||0)) latest = {from:other, text:txt, time:t};
    });
    const inbox = (data.friendRequests||[]).filter(r => r && r.status==='pending' && normAccount(r.to)===me).length;
    return json(res,200,{ok:true, total, per, lastText, inbox, latest});
  }
  if(urlPath === '/api/chat/read' && req.method === 'POST'){
    return readBody(req, obj => {
      const me = normAccount(obj && obj.me), other = normAccount(obj && obj.other);
      if (!me) return json(res,200,{ok:false});
      const n = chatMarkRead(load(), me, other);
      return json(res,200,{ok:true, cleared:n});
    });
  }

  if(urlPath === '/api/conversations' && req.method === 'GET'){
    const me=u.searchParams.get('me')||'';
    const map={};
    load().messages.forEach(m=>{
      const other=(m.from===me)?m.to:(m.to===me?m.from:null);
      if(!other) return;
      if(!map[other]||m.time>map[other].time) map[other]={phone:other,last:m.text,time:m.time,from:m.from};
    });
    return json(res,200,{conversations:Object.values(map).sort((a,b)=>b.time-a.time)});
  }

  /* ---- 好友申请 / 好友关系 ---- */

  // 发起申请：from → to
  if(urlPath === '/api/friend/request' && req.method === 'POST'){
    return readBody(req, obj => {
      const from=normAccount(obj&&obj.from||obj&&obj.account), to=normAccount(obj&&obj.to);
      if(!from||!to) return json(res,200,{ok:false,error:'请填写有效的对方账号'});
      if(from===to) return json(res,200,{ok:false,error:'不能添加自己'});
      const data=load();
      if(isFriend(data,from,to)) return json(res,200,{ok:false,error:'你们已经是好友了',already:true});
      // 已有待处理申请（任一方向）则不重复
      const dup=(data.friendRequests||[]).some(r=>r.status==='pending'
        && ((normAccount(r.from)===from&&normAccount(r.to)===to)||(normAccount(r.from)===to&&normAccount(r.to)===from)));
      if(dup) return json(res,200,{ok:true,already:true});
      const reqObj={id:'fr-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),
        from,to,fromName:String(obj.fromName||'').slice(0,20),
        note:String(obj.note||'').slice(0,80),status:'pending',time:Date.now()};
      data.friendRequests.push(reqObj);
      // 保证双方账号都存在于用户表，方便对方登录后能看到申请
      [from,to].forEach(a=>{
        if(!(data.users||[]).some(x=>normAccount(x.account||x.phone)===a)){
          data.users.push({phone:a,account:a,type:a.includes('@')?'email':'phone',name:friendName(data,a),lastSeen:Date.now()});
        }
      });
      save(data);
      console.log('好友申请:',from,'→',to);
      return json(res,200,{ok:true,request:reqObj});
    });
  }

  // 我的好友申请收件箱：收到的 pending + 我发出的 pending
  if(urlPath === '/api/friend/inbox' && req.method === 'GET'){
    const me=normAccount(u.searchParams.get('me'));
    const data=load();
    const incoming=(data.friendRequests||[]).filter(r=>r.status==='pending'&&normAccount(r.to)===me)
      .map(r=>({id:r.id,from:r.from,name:r.fromName||friendName(data,r.from),note:r.note||'',time:r.time}))
      .sort((a,b)=>b.time-a.time);
    const outgoing=(data.friendRequests||[]).filter(r=>r.status==='pending'&&normAccount(r.from)===me)
      .map(r=>({id:r.id,to:r.to,name:friendName(data,r.to),time:r.time}))
      .sort((a,b)=>b.time-a.time);
    return json(res,200,{incoming,outgoing});
  }

  // 处理申请：accept=true 同意并建立双向好友关系
  if(urlPath === '/api/friend/handle' && req.method === 'POST'){
    return readBody(req, obj => {
      const me=normAccount(obj&&obj.me), id=String(obj&&obj.id||''), accept=!!(obj&&obj.accept);
      if(!me||!id) return json(res,200,{ok:false,error:'参数不完整'});
      const data=load();
      const r=(data.friendRequests||[]).find(x=>x.id===id&&normAccount(x.to)===me&&x.status==='pending');
      if(!r) return json(res,200,{ok:false,error:'申请不存在或已处理'});
      r.status=accept?'accepted':'rejected'; r.handled=Date.now();
      if(accept && !isFriend(data,r.from,r.to)){
        data.friends.push({pair:pairKey(r.from,r.to),a:r.from,b:r.to,time:Date.now()});
      }
      save(data);
      console.log('好友申请处理:',id,'=>',accept?'同意':'拒绝');
      return json(res,200,{ok:true,accepted:accept,friend:r.from});
    });
  }

  // 我的好友列表
  if(urlPath === '/api/friends' && req.method === 'GET'){
    const me=normAccount(u.searchParams.get('me'));
    const data=load();
    const list=(data.friends||[]).filter(f=>f&&normAccount(f.a)===me||f&&normAccount(f.b)===me)
      .map(f=>{
        const other=normAccount(f.a)===me?normAccount(f.b):normAccount(f.a);
        return {account:other,name:friendName(data,other),since:f.time||Date.now()};
      }).sort((a,b)=>b.since-a.since);
    return json(res,200,{friends:list});
  }

  // 解除好友
  if(urlPath === '/api/friend/remove' && req.method === 'POST'){
    return readBody(req, obj => {
      const me=normAccount(obj&&obj.me), other=normAccount(obj&&obj.other);
      if(!me||!other) return json(res,200,{ok:false});
      const data=load(), k=pairKey(me,other);
      data.friends=(data.friends||[]).filter(f=>f&&f.pair!==k);
      save(data);
      return json(res,200,{ok:true});
    });
  }

  // 一次性迁移本机旧好友标记到服务器（仅本人账号，仅已注册账号）
  if(urlPath === '/api/friend/migrate' && req.method === 'POST'){
    return readBody(req, obj => {
      const from=normAccount(obj&&obj.from);
      const list=Array.isArray(obj&&obj.list)?obj.list.map(normAccount).filter(Boolean):[];
      if(!from) return json(res,200,{ok:false});
      const data=load(); let n=0;
      list.forEach(to=>{
        if(to!==from && !isFriend(data,from,to)
          && (data.users||[]).some(x=>normAccount(x.account||x.phone)===to)){
          data.friends.push({pair:pairKey(from,to),a:from,b:to,time:Date.now()-n}); n++;
        }
      });
      if(n) save(data);
      return json(res,200,{ok:true,added:n});
    });
  }

  if(urlPath === '/api/posts' && req.method === 'POST'){
    return readBody(req, obj => {
      if(!obj) return json(res,400,{ok:false});
      const data=load(); data.posts.unshift(obj); save(data);
      return json(res,200,{ok:true});
    });
  }

  if(urlPath === '/api/messages' && req.method === 'POST'){
    return readBody(req, obj => {
      if(!obj) return json(res,400,{ok:false});
      const data=load(); if(obj && !Array.isArray(obj.readBy)) obj.readBy=[]; data.messages.push(obj); save(data);
      return json(res,200,{ok:true});
    });
  }

  if(urlPath === '/api/reset' && req.method === 'POST'){
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED,null,2),'utf8');
    return json(res,200,{ok:true,posts:SEED.posts.length});
  }

  if(urlPath === '/api/delete' && req.method === 'POST'){
    if(!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理后台'});
    return readBody(req, obj => {
      const data=load(); const before=data.posts.length;
      data.posts=data.posts.filter(p=>p.title!==obj.title); save(data);
      return json(res,200,{ok:true,removed:before-data.posts.length});
    });
  }

  // ===== 管理后台：也挂在 3000 端口，无需单独放行 3001 =====
  if (urlPath === '/admin.html' && req.method === 'GET') {
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    return res.end(ADMIN_HTML);
  }
  if (urlPath === '/api/admin/login' && req.method === 'POST') {
    const ip = String(req.socket.remoteAddress||'').slice(-40);
    const a = adminAttempts.get(ip) || {n:0,at:Date.now()};
    if (Date.now()-a.at > 15*60*1000){a.n=0;a.at=Date.now();}
    if (a.n>=8){adminAttempts.set(ip,a);return json(res,429,{ok:false,error:'尝试次数过多，请 15 分钟后再试'});}
    return readBody(req, obj => {
      if (obj && String(obj.password||'')===adminPass()){
        a.n=0;a.at=Date.now();adminAttempts.set(ip,a);
        const tok=crypto.randomBytes(24).toString('base64url');
        adminSessions.set(tok,Date.now()+ADMIN_TOKEN_TTL);
        res.setHeader('Set-Cookie','sf_admin='+tok+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+Math.floor(ADMIN_TOKEN_TTL/1000));
        return json(res,200,{ok:true});
      }
      a.n++;a.at=Date.now();adminAttempts.set(ip,a);
      return json(res,200,{ok:false,error:'密码错误'});
    });
  }
  if (urlPath === '/api/admin/logout' && req.method === 'POST') {
    const t=adminCookie(req); if(t) adminSessions.delete(t);
    res.setHeader('Set-Cookie','sf_admin=; Path=/; HttpOnly; Max-Age=0');
    return json(res,200,{ok:true});
  }
  if (urlPath === '/api/admin/session' && req.method === 'GET') {
    return json(res,200,{ok:adminOK(req)});
  }
  if (urlPath === '/api/admin/data' && req.method === 'GET') {
    if (!adminOK(req)) return json(res,401,{ok:false,error:'未登录或会话已过期'});
    return json(res,200,{ok:true,data:load()});
  }


  // ===== 收款码设置：管理端读取 / 保存自己的收款码（不受支付宝密钥影响） =====
  if (urlPath === '/api/admin/collect-config' && req.method === 'GET') {
    if (!adminOK(req)) return json(res,401,{ok:false,error:'请先登录'});
    return json(res,200,{ok:true, cfg:collectCfg()});
  }
  if (urlPath === '/api/admin/collect-config' && req.method === 'POST') {
    if (!adminOK(req)) return json(res,401,{ok:false,error:'请先登录'});
    return readBody(req, obj => {
      const cfgFile = loadConfig();
      const c = Object.assign({}, cfgFile.collect||{});
      if (obj && obj.clear) { delete cfgFile.collect; }
      else {
        if (obj && obj.enabled!==undefined) c.enabled = !!obj.enabled;
        ['code','link','qr','note','amountNote'].forEach(k=>{
          if (obj && obj[k]!==undefined) c[k]=String(obj[k]||'').trim();
        });
        if (c.qr && c.qr.length > 2000000) return json(res,200,{ok:false,error:'收款码图片太大，请换一张更小的'});
        cfgFile.collect = c;
      }
      try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfgFile,null,2),'utf8'); }
      catch(e){ return json(res,200,{ok:false,error:'写入失败：'+e.message}); }
      return json(res,200,{ok:true, cfg:collectCfg()});
    });
  }
  // ===== 收款设置：管理端读取 / 保存支付宝密钥，保存后立即生效，不重启、不动邮箱与密码 =====
  if (urlPath === '/api/admin/pay-config' && req.method === 'GET') {
    if (!adminOK(req)) return json(res,401,{ok:false,error:'请先登录'});
    const cfg = payCfg();
    const envLocked = ['AIPAY_APP_ID','AIPAY_PRIVATE_KEY','AIPAY_ALIPAY_PUBLIC_KEY']
      .some(k => process.env[k] && String(process.env[k]).trim());
    return json(res,200,{ok:true, configured:cfg.ready, sandbox:cfg.sandbox,
      appId:cfg.appId, hasPrivateKey:!!cfg.privateKey, hasPublicKey:!!cfg.alipayPublicKey,
      sellerId:cfg.sellerId, notifyUrl:cfg.notifyUrl, returnUrl:cfg.returnUrl,
      gateway:cfg.gateway, envLocked,
      nowpay:{enabled:!!(cfg.nowpay&&cfg.nowpay.enabled),
        productId:(cfg.nowpay&&cfg.nowpay.productId)||'',
        skuMap:(cfg.nowpay&&cfg.nowpay.skuMap)||{}}});
  }
  if (urlPath === '/api/admin/pay-config' && req.method === 'POST') {
    if (!adminOK(req)) return json(res,401,{ok:false,error:'请先登录'});
    return readBody(req, obj => {
      const cfgFile = loadConfig();
      if (obj && obj.clear) {
        delete cfgFile.alipay;
        try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfgFile,null,2),'utf8'); }
        catch(e){ return json(res,200,{ok:false,error:'写入失败：'+e.message}); }
        return json(res,200,{ok:true,configured:false});
      }
      const al = Object.assign({}, cfgFile.alipay||{});
      const put = (k,v) => { if (v!==undefined && String(v).trim()!=='') al[k]=String(v).trim(); };
      put('appId', obj&&obj.appId);
      put('privateKey', obj&&obj.privateKey);
      put('alipayPublicKey', obj&&obj.alipayPublicKey);
      if (obj && obj.sellerId!==undefined) al.sellerId = String(obj.sellerId||'').trim();
      if (obj && obj.sandbox!==undefined) al.sandbox = !!obj.sandbox;
      if (obj && obj.gateway!==undefined) al.gateway = String(obj.gateway||'').trim();
      if (obj && obj.notifyUrl!==undefined) al.notifyUrl = String(obj.notifyUrl||'').trim();
      if (obj && obj.returnUrl!==undefined) al.returnUrl = String(obj.returnUrl||'').trim();
      // 即刻收配置：商品 ID + 每个头像框对应的 sku_id
      if (obj && obj.nowpay) {
        const np = Object.assign({}, al.nowpay||{});
        np.enabled = !!obj.nowpay.enabled;
        np.productId = String(obj.nowpay.productId||'').trim();
        const sm = {};
        Object.keys(obj.nowpay.skuMap||{}).forEach(k=>{
          const v = String(obj.nowpay.skuMap[k]||'').trim();
          if (v) sm[k] = v;
        });
        np.skuMap = sm;
        al.nowpay = np;
      }
      if (al.privateKey) {
        try { crypto.createPrivateKey(payPrivatePem(al.privateKey)); }
        catch(e){ return json(res,200,{ok:false,error:'应用私钥格式不对，请检查是否复制完整'}); }
      }
      if (al.alipayPublicKey) {
        try { crypto.createPublicKey(payPublicPem(al.alipayPublicKey)); }
        catch(e){ return json(res,200,{ok:false,error:'支付宝公钥格式不对，请检查是否复制完整'}); }
      }
      cfgFile.alipay = al;
      try { fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfgFile,null,2),'utf8'); }
      catch(e){ return json(res,200,{ok:false,error:'写入失败：'+e.message}); }
      const ready = payCfg().ready;
      console.log('[pay] 收款配置已保存, ready =', ready);
      return json(res,200,{ok:true, configured:ready,
        message: ready ? '真实收款已开启' : '还缺密钥，目前仍是体验模式'});
    });
  }

  let file = urlPath==='/' ? 'index.html' : decodeURIComponent(urlPath).replace(/^\//,'');
  const fp=file==='index.html'&&fs.existsSync(path.join(PROJECT_ROOT,'package.json')) ? path.join(PROJECT_ROOT,'index.html') : path.resolve(ROOT,file);
  const relative=path.relative(ROOT,fp);
  const homepage=fp===path.join(PROJECT_ROOT,'index.html')&&file==='index.html';
  const sensitive=/^(?:config|auth|data|server)(?:[._-]|$)/i.test(path.basename(file))||/\.(?:pem|key|b64|log|bak|tmp)(?:[._-]|$)/i.test(file);
  if((!homepage&&(relative.startsWith('..')||path.isAbsolute(relative)))||sensitive||/(^|\/)\./.test(file)||/\.(?:json)$/i.test(file)&&file!=='manifest.json'||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream'});
  fs.createReadStream(fp).pipe(res);
});


// ===== 管理端口（3001）：独立页面 + 密码会话 + 只读数据，与用户端口完全隔离 =====
const ADMIN_HTML = Buffer.from('PCFET0NUWVBFIGh0bWw+CjxodG1sIGxhbmc9InpoLUNOIj4KPGhlYWQ+CjxtZXRhIGNoYXJzZXQ9InV0Zi04Ij4KPG1ldGEgbmFtZT0idmlld3BvcnQiIGNvbnRlbnQ9IndpZHRoPWRldmljZS13aWR0aCxpbml0aWFsLXNjYWxlPTEsdmlld3BvcnQtZml0PWNvdmVyIj4KPHRpdGxlPuWQjOmikSDCtyDnrqHnkIblkI7lj7A8L3RpdGxlPgo8c3R5bGU+Cjpyb290ey0tYmc6I0ZCRkFGODstLWNhcmQ6I2ZmZjstLWluazojMjQyMTFGOy0tc3ViOiM4QzdBNjc7LS1saW5lOiNFQUUyRDg7LS1wdXI6IzZCNEZEODstLWNvcmFsOiNGQzYzNUE7LS1vazojMUU2QjNBOy0tc2hhZG93OjAgOHB4IDMwcHggcmdiYSg2MCw0MCwyMCwuMDYpfQoqe2JveC1zaXppbmc6Ym9yZGVyLWJveDstd2Via2l0LXRhcC1oaWdobGlnaHQtY29sb3I6dHJhbnNwYXJlbnR9CmJvZHl7bWFyZ2luOjA7YmFja2dyb3VuZDp2YXIoLS1iZyk7Y29sb3I6dmFyKC0taW5rKTtmb250OjE1cHgvMS42IC1hcHBsZS1zeXN0ZW0sQmxpbmtNYWNTeXN0ZW1Gb250LCJQaW5nRmFuZyBTQyIsIk1pY3Jvc29mdCBZYUhlaSIsc2Fucy1zZXJpZn0KYnV0dG9uLGlucHV0e2ZvbnQ6aW5oZXJpdH0KLmhpZGV7ZGlzcGxheTpub25lIWltcG9ydGFudH0KLyog55m75b2VICovCiNsb2dpbnttaW4taGVpZ2h0OjEwMGR2aDtkaXNwbGF5OmZsZXg7YWxpZ24taXRlbXM6Y2VudGVyO2p1c3RpZnktY29udGVudDpjZW50ZXI7cGFkZGluZzoyNHB4fQoubG9naW4tY2FyZHt3aWR0aDptaW4oMTAwJSw0MDBweCk7YmFja2dyb3VuZDp2YXIoLS1jYXJkKTtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxpbmUpO2JvcmRlci1yYWRpdXM6MjRweDtwYWRkaW5nOjM0cHggMjhweDtib3gtc2hhZG93OnZhcigtLXNoYWRvdyl9Ci5sb2dpbi1iYWRnZXtkaXNwbGF5OmlubGluZS1mbGV4O2FsaWduLWl0ZW1zOmNlbnRlcjtnYXA6OHB4O2ZvbnQtc2l6ZToxMnB4O2ZvbnQtd2VpZ2h0OjgwMDtjb2xvcjp2YXIoLS1wdXIpO2JhY2tncm91bmQ6I0VGRUFGRjtib3JkZXItcmFkaXVzOjk5OXB4O3BhZGRpbmc6NnB4IDEzcHg7bGV0dGVyLXNwYWNpbmc6LjVweH0KLmxvZ2luLWNhcmQgaDF7Zm9udC1zaXplOjI3cHg7bGV0dGVyLXNwYWNpbmc6LS44cHg7bWFyZ2luOjE4cHggMCA0cHh9Ci5sb2dpbi1jYXJkIHAuc3Vie2NvbG9yOnZhcigtLXN1Yik7Zm9udC1zaXplOjEzcHg7bWFyZ2luOjAgMCAyNnB4fQoubG9naW4tY2FyZCBsYWJlbHtkaXNwbGF5OmJsb2NrO2ZvbnQtc2l6ZToxMnB4O2ZvbnQtd2VpZ2h0OjcwMDttYXJnaW46MCAwIDhweH0KLmxvZ2luLWNhcmQgaW5wdXRbdHlwZT1wYXNzd29yZF17d2lkdGg6MTAwJTtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxpbmUpO2JvcmRlci1yYWRpdXM6MTJweDtiYWNrZ3JvdW5kOiNGRkZDRjc7cGFkZGluZzoxM3B4IDE0cHg7b3V0bGluZTowO2NvbG9yOnZhcigtLWluayl9Ci5sb2dpbi1jYXJkIGlucHV0W3R5cGU9cGFzc3dvcmRdOmZvY3Vze2JvcmRlci1jb2xvcjp2YXIoLS1wdXIpfQoubG9naW4tY2FyZCBidXR0b257d2lkdGg6MTAwJTttYXJnaW4tdG9wOjE4cHg7Ym9yZGVyOjA7Ym9yZGVyLXJhZGl1czo5OTlweDtiYWNrZ3JvdW5kOnZhcigtLWluayk7Y29sb3I6I2ZmZjtmb250LXdlaWdodDo3MDA7cGFkZGluZzoxNHB4O2N1cnNvcjpwb2ludGVyfQoubG9naW4tbXNne2NvbG9yOnZhcigtLWNvcmFsKTtmb250LXNpemU6MTJweDttaW4taGVpZ2h0OjE4cHg7bWFyZ2luLXRvcDoxMHB4fQoubG9naW4tZm9vdHtmb250LXNpemU6MTFweDtjb2xvcjp2YXIoLS1zdWIpO21hcmdpbi10b3A6MjJweDtsaW5lLWhlaWdodDoxLjh9Ci8qIOmdouadvyAqLwojcGFuZWx7bWF4LXdpZHRoOjk0MHB4O21hcmdpbjowIGF1dG87cGFkZGluZzoyNnB4IDE4cHggNjBweH0KLnRvcHtkaXNwbGF5OmZsZXg7YWxpZ24taXRlbXM6Y2VudGVyO2p1c3RpZnktY29udGVudDpzcGFjZS1iZXR3ZWVuO2dhcDoxMnB4O2ZsZXgtd3JhcDp3cmFwO21hcmdpbi1ib3R0b206MjJweH0KLmJyYW5ke2Rpc3BsYXk6ZmxleDthbGlnbi1pdGVtczpjZW50ZXI7Z2FwOjExcHh9Ci5icmFuZCAub3Jie3dpZHRoOjQwcHg7aGVpZ2h0OjQwcHg7Ym9yZGVyLXJhZGl1czoxM3B4O2JhY2tncm91bmQ6bGluZWFyLWdyYWRpZW50KDEzNWRlZywjNkI0RkQ4LCM5QjdCRkYpO2Rpc3BsYXk6Z3JpZDtwbGFjZS1pdGVtczpjZW50ZXI7Y29sb3I6I2ZmZjtmb250LXNpemU6MjBweDtib3gtc2hhZG93OjAgNnB4IDE4cHggcmdiYSgxMDcsNzksMjE2LC4yOCl9Ci5icmFuZCBoMXtmb250LXNpemU6MjBweDttYXJnaW46MDtsZXR0ZXItc3BhY2luZzotLjRweH0KLmJyYW5kIHNtYWxse2Rpc3BsYXk6YmxvY2s7Zm9udC1zaXplOjExcHg7Y29sb3I6dmFyKC0tc3ViKTtmb250LXdlaWdodDo1MDB9Ci50b3AtYWN0aW9uc3tkaXNwbGF5OmZsZXg7Z2FwOjhweH0KLmJ0bntib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxpbmUpO2JhY2tncm91bmQ6dmFyKC0tY2FyZCk7Ym9yZGVyLXJhZGl1czo5OTlweDtwYWRkaW5nOjlweCAxNXB4O2ZvbnQtc2l6ZToxMnB4O2ZvbnQtd2VpZ2h0OjcwMDtjdXJzb3I6cG9pbnRlcjtjb2xvcjp2YXIoLS1pbmspfQouYnRuOmFjdGl2ZXt0cmFuc2Zvcm06c2NhbGUoLjk3KX0KLmJ0bi5kYW5nZXJ7Y29sb3I6dmFyKC0tY29yYWwpO2JvcmRlci1jb2xvcjojRjVEMkNFfQouc3RhdHN7ZGlzcGxheTpncmlkO2dyaWQtdGVtcGxhdGUtY29sdW1uczpyZXBlYXQoMywxZnIpO2dhcDoxMnB4O21hcmdpbi1ib3R0b206MjJweH0KLnN0YXR7YmFja2dyb3VuZDp2YXIoLS1jYXJkKTtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxpbmUpO2JvcmRlci1yYWRpdXM6MThweDtwYWRkaW5nOjE4cHg7Ym94LXNoYWRvdzp2YXIoLS1zaGFkb3cpfQouc3RhdCBzbWFsbHtkaXNwbGF5OmJsb2NrO2NvbG9yOnZhcigtLXN1Yik7Zm9udC1zaXplOjExcHg7Zm9udC13ZWlnaHQ6NzAwO21hcmdpbi1ib3R0b206NnB4fQouc3RhdCBie2ZvbnQtc2l6ZTozMHB4O2xldHRlci1zcGFjaW5nOi0xcHg7bGluZS1oZWlnaHQ6MX0KLnN0YXQucHVyIGJ7Y29sb3I6dmFyKC0tcHVyKX0uc3RhdC5jb3JhbCBie2NvbG9yOnZhcigtLWNvcmFsKX0KLnRhYnN7ZGlzcGxheTpmbGV4O2dhcDo2cHg7YmFja2dyb3VuZDojRjFFQkUzO2JvcmRlci1yYWRpdXM6MTRweDtwYWRkaW5nOjVweDttYXJnaW4tYm90dG9tOjE2cHg7b3ZlcmZsb3cteDphdXRvfQoudGFicyBidXR0b257ZmxleDoxO21pbi13aWR0aDo3NnB4O2JvcmRlcjowO2JhY2tncm91bmQ6dHJhbnNwYXJlbnQ7Ym9yZGVyLXJhZGl1czoxMHB4O3BhZGRpbmc6MTBweCA4cHg7Zm9udC1zaXplOjEzcHg7Zm9udC13ZWlnaHQ6NzAwO2NvbG9yOnZhcigtLXN1Yik7Y3Vyc29yOnBvaW50ZXI7d2hpdGUtc3BhY2U6bm93cmFwfQoudGFicyBidXR0b24ub257YmFja2dyb3VuZDp2YXIoLS1jYXJkKTtjb2xvcjp2YXIoLS1pbmspO2JveC1zaGFkb3c6MCAycHggOHB4IHJnYmEoNjAsNDAsMjAsLjA3KX0KLmxpc3R7ZGlzcGxheTpmbGV4O2ZsZXgtZGlyZWN0aW9uOmNvbHVtbjtnYXA6MTBweH0KLml0ZW17YmFja2dyb3VuZDp2YXIoLS1jYXJkKTtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxpbmUpO2JvcmRlci1yYWRpdXM6MTZweDtwYWRkaW5nOjE1cHggMTdweDtib3gtc2hhZG93OnZhcigtLXNoYWRvdyl9Ci5pdGVtIGgze21hcmdpbjowIDAgNXB4O2ZvbnQtc2l6ZToxNXB4O2xpbmUtaGVpZ2h0OjEuNDtvdmVyZmxvdy13cmFwOmFueXdoZXJlfQouaXRlbSAubWV0YXtmb250LXNpemU6MTEuNXB4O2NvbG9yOnZhcigtLXN1Yik7ZGlzcGxheTpmbGV4O2dhcDoxMHB4O2ZsZXgtd3JhcDp3cmFwfQouaXRlbSAuY29udGVudHtmb250LXNpemU6MTIuNXB4O2NvbG9yOiM1QTUxNDk7bWFyZ2luLXRvcDo5cHg7cGFkZGluZzoxMHB4IDEycHg7YmFja2dyb3VuZDojRkFGN0YyO2JvcmRlci1yYWRpdXM6MTBweDt3aGl0ZS1zcGFjZTpwcmUtd3JhcDtvdmVyZmxvdy13cmFwOmFueXdoZXJlfQoudGFne2Rpc3BsYXk6aW5saW5lLWJsb2NrO2ZvbnQtc2l6ZToxMHB4O2ZvbnQtd2VpZ2h0OjgwMDtwYWRkaW5nOjNweCA5cHg7Ym9yZGVyLXJhZGl1czo5OTlweDtiYWNrZ3JvdW5kOiNFRkVBRkY7Y29sb3I6dmFyKC0tcHVyKX0KLnRhZy5jb3JhbHtiYWNrZ3JvdW5kOiNGRkVERUI7Y29sb3I6dmFyKC0tY29yYWwpfQoudGFnLm9re2JhY2tncm91bmQ6I0U0RjRFOTtjb2xvcjp2YXIoLS1vayl9Ci5lbXB0eXt0ZXh0LWFsaWduOmNlbnRlcjtjb2xvcjp2YXIoLS1zdWIpO3BhZGRpbmc6NTBweCAyMHB4O2ZvbnQtc2l6ZToxM3B4fQouZW1wdHkgYntkaXNwbGF5OmJsb2NrO2ZvbnQtc2l6ZToxNXB4O2NvbG9yOnZhcigtLWluayk7bWFyZ2luLWJvdHRvbTo2cHh9Ci5lcnJ7YmFja2dyb3VuZDojRkZFREVCO2NvbG9yOiNBMzNCMzE7Ym9yZGVyOjFweCBzb2xpZCAjRjVEMkNFO2JvcmRlci1yYWRpdXM6MTJweDtwYWRkaW5nOjEycHggMTRweDtmb250LXNpemU6MTIuNXB4O21hcmdpbi1ib3R0b206MTZweH0KLnRvYXN0e3Bvc2l0aW9uOmZpeGVkO2xlZnQ6NTAlO2JvdHRvbToyNnB4O3RyYW5zZm9ybTp0cmFuc2xhdGVYKC01MCUpO2JhY2tncm91bmQ6dmFyKC0taW5rKTtjb2xvcjojZmZmO3BhZGRpbmc6MTFweCAyMHB4O2JvcmRlci1yYWRpdXM6OTk5cHg7Zm9udC1zaXplOjEzcHg7ei1pbmRleDo5O2JveC1zaGFkb3c6MCA4cHggMjRweCByZ2JhKDAsMCwwLC4yKX0KQG1lZGlhKG1heC13aWR0aDo2MDBweCl7LnN0YXRze2dhcDo4cHh9LnN0YXR7cGFkZGluZzoxNHB4fS5zdGF0IGJ7Zm9udC1zaXplOjI0cHh9LnRvcHtwYWRkaW5nOjAgMnB4fX0KLyog5pS25qy+6K6+572uICovCi5wYXlmb3Jte2JhY2tncm91bmQ6dmFyKC0tY2FyZCk7Ym9yZGVyOjFweCBzb2xpZCB2YXIoLS1saW5lKTtib3JkZXItcmFkaXVzOjE4cHg7cGFkZGluZzoyMHB4O2JveC1zaGFkb3c6dmFyKC0tc2hhZG93KTttYXgtd2lkdGg6NzIwcHh9Ci5wYXlmb3JtIGgze21hcmdpbjowIDAgNnB4O2ZvbnQtc2l6ZToxNnB4fQoucGF5Zm9ybSBwLnRpcHtjb2xvcjp2YXIoLS1zdWIpO2ZvbnQtc2l6ZToxMnB4O21hcmdpbjowIDAgMTRweDtsaW5lLWhlaWdodDoxLjc1fQoucGF5Zm9ybSBsYWJlbHtkaXNwbGF5OmJsb2NrO2ZvbnQtc2l6ZToxMnB4O2ZvbnQtd2VpZ2h0OjcwMDttYXJnaW46MTJweCAwIDZweH0KLnBheWZvcm0gaW5wdXRbdHlwZT10ZXh0XSwucGF5Zm9ybSB0ZXh0YXJlYXt3aWR0aDoxMDAlO2JvcmRlcjoxcHggc29saWQgdmFyKC0tbGluZSk7Ym9yZGVyLXJhZGl1czoxMnB4O2JhY2tncm91bmQ6I0ZGRkRGOTtwYWRkaW5nOjExcHggMTNweDtvdXRsaW5lOjA7Y29sb3I6dmFyKC0taW5rKTtmb250LXNpemU6MTIuNXB4fQoucGF5Zm9ybSB0ZXh0YXJlYXttaW4taGVpZ2h0OjcycHg7cmVzaXplOnZlcnRpY2FsO2ZvbnQtZmFtaWx5OnVpLW1vbm9zcGFjZSxDb25zb2xhcyxtb25vc3BhY2U7d29yZC1icmVhazpicmVhay1hbGx9Ci5wYXlmb3JtIGlucHV0W3R5cGU9dGV4dF06Zm9jdXMsLnBheWZvcm0gdGV4dGFyZWE6Zm9jdXN7Ym9yZGVyLWNvbG9yOnZhcigtLXB1cil9Ci5wYXlmb3JtIC5yb3d7ZGlzcGxheTpmbGV4O2dhcDoxMHB4O2FsaWduLWl0ZW1zOmNlbnRlcjtmbGV4LXdyYXA6d3JhcDttYXJnaW4tdG9wOjE2cHh9Ci5wYXlmb3JtIC5yb3cgbGFiZWx7bWFyZ2luOjA7ZGlzcGxheTpmbGV4O2FsaWduLWl0ZW1zOmNlbnRlcjtnYXA6NnB4O2ZvbnQtd2VpZ2h0OjYwMH0KLnBheWZvcm0gYnV0dG9ue2JvcmRlcjowO2JvcmRlci1yYWRpdXM6OTk5cHg7YmFja2dyb3VuZDp2YXIoLS1pbmspO2NvbG9yOiNmZmY7Zm9udC13ZWlnaHQ6NzAwO3BhZGRpbmc6MTFweCAyMHB4O2N1cnNvcjpwb2ludGVyO2ZvbnQtc2l6ZToxM3B4fQoucGF5Zm9ybSBidXR0b24uZ2hvc3R7YmFja2dyb3VuZDojRUZFQUY2O2NvbG9yOnZhcigtLWluayl9Ci5wYXlzdGF0ZXttYXJnaW46NHB4IDAgMTRweDtwYWRkaW5nOjExcHggMTRweDtib3JkZXItcmFkaXVzOjEycHg7Zm9udC1zaXplOjEyLjVweDtsaW5lLWhlaWdodDoxLjZ9Ci5wYXlzdGF0ZS5vbntiYWNrZ3JvdW5kOiNFNEY0RTk7Y29sb3I6IzFFNkIzQX0ucGF5c3RhdGUub2Zme2JhY2tncm91bmQ6I0ZGRURFQjtjb2xvcjojQTMzQjMxfQo8L3N0eWxlPgo8L2hlYWQ+Cjxib2R5Pgo8ZGl2IGlkPSJsb2dpbiI+CiAgPGRpdiBjbGFzcz0ibG9naW4tY2FyZCI+CiAgICA8c3BhbiBjbGFzcz0ibG9naW4tYmFkZ2UiPuKXjyDnrqHnkIblkI7lj7Agwrcg5LuF6ZmQ566h55CG5ZGYPC9zcGFuPgogICAgPGgxPuWQjOmikeaJvuaQreWtkDwvaDE+CiAgICA8cCBjbGFzcz0ic3ViIj7mlbDmja7nrqHnkIblhaXlj6Mgwrcg5LiO55So5oi3572R56uZ5YiG56a7PC9wPgogICAgPGZvcm0gaWQ9ImxvZ2luRm9ybSI+CiAgICAgIDxsYWJlbCBmb3I9InB3Ij7nrqHnkIblr4bnoIE8L2xhYmVsPgogICAgICA8aW5wdXQgaWQ9InB3IiB0eXBlPSJwYXNzd29yZCIgYXV0b2NvbXBsZXRlPSJjdXJyZW50LXBhc3N3b3JkIiBwbGFjZWhvbGRlcj0i6L6T5YWl566h55CG5ZGY5a+G56CBIj4KICAgICAgPGRpdiBjbGFzcz0ibG9naW4tbXNnIiBpZD0ibG9naW5Nc2ciPjwvZGl2PgogICAgICA8YnV0dG9uIHR5cGU9InN1Ym1pdCI+6L+b5YWl5ZCO5Y+wIOKGkjwvYnV0dG9uPgogICAgPC9mb3JtPgogICAgPHAgY2xhc3M9ImxvZ2luLWZvb3QiPuatpOerr+WPo+S7heS+m+euoeeQhuWRmOafpeeci+ermeeCueaVsOaNruOAgjxicj7ov57nu63ovpPplJnkvJrmmoLml7bplIHlrprvvIzor7fli7/lnKjlhazlhbHorr7lpIfnmbvlvZXjgII8L3A+CiAgPC9kaXY+CjwvZGl2PgoKPGRpdiBpZD0icGFuZWwiIGNsYXNzPSJoaWRlIj4KICA8ZGl2IGNsYXNzPSJ0b3AiPgogICAgPGRpdiBjbGFzcz0iYnJhbmQiPgogICAgICA8ZGl2IGNsYXNzPSJvcmIiPuKcpjwvZGl2PgogICAgICA8ZGl2PjxoMT7mlbDmja7mpoLop4g8L2gxPjxzbWFsbCBpZD0ic2l0ZUluZm8iPuWQjOmikeaJvuaQreWtkCDCtyDnrqHnkIblkI7lj7A8L3NtYWxsPjwvZGl2PgogICAgPC9kaXY+CiAgICA8ZGl2IGNsYXNzPSJ0b3AtYWN0aW9ucyI+CiAgICAgIDxidXR0b24gY2xhc3M9ImJ0biIgb25jbGljaz0ibG9hZERhdGEoKSI+5Yi35paw5pWw5o2uPC9idXR0b24+CiAgICAgIDxidXR0b24gY2xhc3M9ImJ0biBkYW5nZXIiIG9uY2xpY2s9ImxvZ291dCgpIj7pgIDlh7rnmbvlvZU8L2J1dHRvbj4KICAgIDwvZGl2PgogIDwvZGl2PgogIDxkaXYgaWQ9ImVyckJveCI+PC9kaXY+CiAgPGRpdiBjbGFzcz0ic3RhdHMiPgogICAgPGRpdiBjbGFzcz0ic3RhdCBwdXIiPjxzbWFsbD7luJblrZDmgLvmlbA8L3NtYWxsPjxiIGlkPSJzdFBvc3RzIj7igJQ8L2I+PC9kaXY+CiAgICA8ZGl2IGNsYXNzPSJzdGF0Ij48c21hbGw+5rOo5YaM55So5oi3PC9zbWFsbD48YiBpZD0ic3RVc2VycyI+4oCUPC9iPjwvZGl2PgogICAgPGRpdiBjbGFzcz0ic3RhdCBjb3JhbCI+PHNtYWxsPuengeS/oea2iOaBrzwvc21hbGw+PGIgaWQ9InN0TXNncyI+4oCUPC9iPjwvZGl2PgogIDwvZGl2PgogIDxkaXYgY2xhc3M9InRhYnMiPgogICAgPGJ1dHRvbiBjbGFzcz0ib24iIGRhdGEtdD0icG9zdHMiIG9uY2xpY2s9InN3aXRjaFRhYigncG9zdHMnKSI+5biW5a2QPC9idXR0b24+CiAgICA8YnV0dG9uIGRhdGEtdD0idXNlcnMiIG9uY2xpY2s9InN3aXRjaFRhYigndXNlcnMnKSI+55So5oi3PC9idXR0b24+CiAgICA8YnV0dG9uIGRhdGEtdD0ibXNncyIgb25jbGljaz0ic3dpdGNoVGFiKCdtc2dzJykiPua2iOaBrzwvYnV0dG9uPgogICAgPGJ1dHRvbiBkYXRhLXQ9InBheSIgb25jbGljaz0ic3dpdGNoVGFiKCdwYXknKSI+5pS25qy+6K6+572uPC9idXR0b24+CiAgICA8YnV0dG9uIGRhdGEtdD0iY29sbGVjdCIgb25jbGljaz0ic3dpdGNoVGFiKCdjb2xsZWN0JykiPuaUtuasvueggTwvYnV0dG9uPgogIDwvZGl2PgogIDxkaXYgY2xhc3M9Imxpc3QiIGlkPSJsaXN0Ij48L2Rpdj4KICA8ZGl2IGlkPSJwYXlQYW5lbCIgY2xhc3M9InBheWZvcm0gaGlkZSI+CiAgICA8aDM+4pymIOaUtuasvuiuvue9rjwvaDM+CiAgICA8cCBjbGFzcz0idGlwIj7loavlpb3kuIvpnaLkuInpobnvvIznvZHnq5nkuIrnmoTjgIznlKjmlK/ku5jlrp3ku5jmrL7jgI3lsLHkvJrnnJ/mraPot7PliLDmlK/ku5jlrp3mlLbpk7blj7DvvJvmsqHloavkuYvliY3mmK/kvZPpqozmqKHlvI/vvIzkuI3kvJrmiaPpkrHjgII8YnI+5oOz5YWI6LeR6YCa5rWB56iL77yM5Y+v5Yu+6YCJ44CM5rKZ566x44CN77yM55So5pSv5LuY5a6d5byA5pS+5bmz5Y+w5o+Q5L6b55qE5rKZ566x5bqU55So5ZKM5a+G6ZKl5rWL6K+V77yM5LiN5raJ5Y+K55yf6ZKx44CCPC9wPgogICAgPGRpdiBpZD0icGF5U3RhdGUiIGNsYXNzPSJwYXlzdGF0ZSBvZmYiPuato+WcqOivu+WPluW9k+WJjeeKtuaAgeKApjwvZGl2PgogICAgPGxhYmVsPuW6lOeUqCBJRO+8iGFwcElk77yJPC9sYWJlbD4KICAgIDxpbnB1dCB0eXBlPSJ0ZXh0IiBpZD0icGF5QXBwSWQiIHBsYWNlaG9sZGVyPSLkvovlpoIgMjAyMTAwMDAwMDAwMDAwMCIgYXV0b2NvbXBsZXRlPSJvZmYiPgogICAgPGxhYmVsPuW6lOeUqOengemSpe+8iFJTQTLvvIk8L2xhYmVsPgogICAgPHRleHRhcmVhIGlkPSJwYXlQcml2IiBwbGFjZWhvbGRlcj0i57KY6LS05bqU55So56eB6ZKl77yM5Y+v5bimIC0tLS0tQkVHSU4gUFJJVkFURSBLRVktLS0tLSDlpLTlsL7vvJvnlZnnqbrooajnpLrmsr/nlKjlt7Lkv53lrZjnmoQiPjwvdGV4dGFyZWE+CiAgICA8bGFiZWw+5pSv5LuY5a6d5YWs6ZKl77yI55So5LqO5qCh6aqM5LuY5qy+57uT5p6c77yJPC9sYWJlbD4KICAgIDx0ZXh0YXJlYSBpZD0icGF5UHViIiBwbGFjZWhvbGRlcj0i57KY6LS05pSv5LuY5a6d5YWs6ZKl77yb55WZ56m66KGo56S65rK/55So5bey5L+d5a2Y55qEIj48L3RleHRhcmVhPgogICAgPGxhYmVsPuaUtuasvui0puWPtyBJRO+8iHNlbGxlcklk77yM5Y+v55WZ56m677yJPC9sYWJlbD4KICAgIDxpbnB1dCB0eXBlPSJ0ZXh0IiBpZD0icGF5U2VsbGVyIiBwbGFjZWhvbGRlcj0i5Y+v55WZ56m6Ij4KICAgIDxkaXYgY2xhc3M9InJvdyI+CiAgICAgIDxsYWJlbD48aW5wdXQgdHlwZT0iY2hlY2tib3giIGlkPSJwYXlTYW5kYm94Ij4g5L2/55So5rKZ566x546v5aKDPC9sYWJlbD4KICAgICAgPGJ1dHRvbiB0eXBlPSJidXR0b24iIG9uY2xpY2s9InNhdmVQYXlDZmcoKSI+5L+d5a2Y5bm25ZCv55SoPC9idXR0b24+CiAgICAgIDxidXR0b24gdHlwZT0iYnV0dG9uIiBjbGFzcz0iZ2hvc3QiIG9uY2xpY2s9ImNsZWFyUGF5Q2ZnKCkiPuWFs+mXreecn+WunuaUtuasvjwvYnV0dG9uPgogICAgPC9kaXY+CiAgICA8cCBjbGFzcz0idGlwIiBzdHlsZT0ibWFyZ2luOjE2cHggMCAwIj7mraPlvI/mlLbmrL7pnIDopoHkvaDnmoTmlK/ku5jlrp3otKblj7flnKjlvIDmlL7lubPlj7DliJvlu7rlupTnlKjlubblrozmiJDjgIzmiYvmnLrnvZHnq5nmlK/ku5jjgI3nrb7nuqbjgILkv53lrZjlkI7nq4vljbPnlJ/mlYjvvIzkuI3nlKjph43lkK/vvIzkuZ/kuI3kvJrmlLnliqjpgq7nrrHphY3nva7lkoznrqHnkIblr4bnoIHjgII8L3A+CgogICAgPGhyIHN0eWxlPSJib3JkZXI6MDtib3JkZXItdG9wOjFweCBzb2xpZCB2YXIoLS1saW5lKTttYXJnaW46MjBweCAwIj4KICAgIDxoMyBzdHlsZT0ibWFyZ2luLXRvcDowIj7inKYgVmliZSBQYXkg5Y2z5Yi75pS277yI5Y2W5pWw5a2X5p2D55uK77yM5peg6ZyA572R56uZ5aSH5qGI77yJPC9oMz4KICAgIDxwIGNsYXNzPSJ0aXAiPuWcqOaUr+S7mOWunSBBcHAg5pCc57Si44CMPGI+5Y2z5Yi75pS2PC9iPuOAjeWwj+eoi+W6j++8jOWujOaIkOiupOivgeetvue6puOAgeWIm+W7uuWVhuWTgeWQju+8jOS7juWVhuWTgeivpuaDheWkjeWItuWVhuWTgSBJRCDlkozmoaPkvY0gSUQg5aGr5Zyo5LiL6Z2i44CC5ZCv55So5ZCO55So5oi35LuY5qy+5Lya6Lez5pSv5LuY5a6d5omY566h6LSt5Lmw6aG177yM5LuY5qy+5Zue5p2l6Ieq5Yqo5p+l5p2D55uK6Kej6ZSB44CCPGJyPjxiPui/meS4gOatpeW/hemhu+acrOS6uuaTjeS9nDwvYj7vvIzllYblk4EgSUQg55Sx5L2g55qE5pSv5LuY5a6d6LSm5Y+355Sf5oiQ77yM5Yir5Lq65ou/5LiN5Yiw44CCPC9wPgogICAgPGRpdiBjbGFzcz0icm93Ij48bGFiZWw+PGlucHV0IHR5cGU9ImNoZWNrYm94IiBpZD0ibm93cGF5RW5hYmxlZCI+IOWQr+eUqOWNs+WIu+aUtu+8iOS8mOWFiOS6juaZrumAmuaUr+S7mO+8iTwvbGFiZWw+PC9kaXY+CiAgICA8bGFiZWw+5ZWG5ZOBIElE77yIb3V0X3Byb2R1Y3RfaWTvvIk8L2xhYmVsPgogICAgPGlucHV0IHR5cGU9InRleHQiIGlkPSJub3dwYXlQcm9kdWN0IiBwbGFjZWhvbGRlcj0i5L6L5aaCIG5wX2RfZjgzYTdjOTEiIGF1dG9jb21wbGV0ZT0ib2ZmIj4KICAgIDxwIGNsYXNzPSJ0aXAiIHN0eWxlPSJtYXJnaW46MTBweCAwIDE0cHgiPuS6lOS4quWktOWDj+ahhueahOaho+S9jSBJRO+8iHNrdV9pZO+8ie+8jOS7juWNs+WIu+aUtuWVhuWTgeivpuaDhemHjOWkjeWItu+8m+eVmeepuueahOaho+S9jeS8muiuqeeUqOaIt+WcqOi0reS5sOmhteiHquW3semAieOAgjwvcD4KICAgIDxsYWJlbD7mnoHlhYnmtYHlhYkg5qGj5L2NIElEPC9sYWJlbD48aW5wdXQgdHlwZT0idGV4dCIgaWQ9Im5wQXVyb3JhIiBwbGFjZWhvbGRlcj0i5Y+v55WZ56m6Ij4KICAgIDxsYWJlbD7mmJ/msrPnoo7pkrsg5qGj5L2NIElEPC9sYWJlbD48aW5wdXQgdHlwZT0idGV4dCIgaWQ9Im5wR2FsYXh5IiBwbGFjZWhvbGRlcj0i5Y+v55WZ56m6Ij4KICAgIDxsYWJlbD7pjo/ph5Hnu4bovrkg5qGj5L2NIElEPC9sYWJlbD48aW5wdXQgdHlwZT0idGV4dCIgaWQ9Im5wR29sZCIgcGxhY2Vob2xkZXI9IuWPr+eVmeepuiI+CiAgICA8bGFiZWw+6ZyT6Jm56ISJ5YayIOaho+S9jSBJRDwvbGFiZWw+PGlucHV0IHR5cGU9InRleHQiIGlkPSJucE5lb24iIHBsYWNlaG9sZGVyPSLlj6/nlZnnqboiPgogICAgPGxhYmVsPuiKseS/oemjjiDmoaPkvY0gSUQ8L2xhYmVsPjxpbnB1dCB0eXBlPSJ0ZXh0IiBpZD0ibnBCbG9vbSIgcGxhY2Vob2xkZXI9IuWPr+eVmeepuiI+CiAgICA8YnV0dG9uIHR5cGU9ImJ1dHRvbiIgb25jbGljaz0ic2F2ZU5vd3BheUNmZygpIj7kv53lrZjljbPliLvmlLborr7nva48L2J1dHRvbj4KICA8L2Rpdj4KICA8ZGl2IGlkPSJjb2xsZWN0UGFuZWwiIGNsYXNzPSJwYXlmb3JtIGhpZGUiPgogICAgPGgzPuKcpiDmiJHnmoTmlLbmrL7noIE8L2gzPgogICAgPHAgY2xhc3M9InRpcCI+5oqK5L2g55qE5pSv5LuY5a6d5pS25qy+56CB5Zu+54mH5Lyg5LiK5p2l77yM55So5oi354K56ZmQ5a6a5aS05YOP5qGG5pe25Lya55yL5Yiw5a6D77yM5omr56CB5LuY5qy+5ZCO54K544CM5oiR5bey5LuY5qy+44CN5Y2z5Y+v6Kej6ZSB44CCPGJyPui/meS4quaWueW8jzxzdHJvbmc+5LiN6ZyA6KaB562+57qm44CB5LiN6ZyA6KaB5Z+f5ZCN5aSH5qGI44CB5LuK5aSp5bCx6IO955SoPC9zdHJvbmc+77yb5L2G57O757uf5peg5rOV6Ieq5Yqo56Gu6K6k6ZKx5piv5ZCm5Yiw6LSm77yM6ZyA6KaB5L2g6Ieq5bex55WZ5oSP5pS25qy+6K6w5b2V44CCPC9wPgogICAgPGRpdiBpZD0iY29sbGVjdFN0YXRlIiBjbGFzcz0icGF5c3RhdGUgb2ZmIj7mraPlnKjor7vlj5bigKY8L2Rpdj4KICAgIDxsYWJlbD7lkK/nlKjmlLbmrL7noIHvvIjlhbPmjonliJnlm57liLDkvZPpqozmqKHlvI/vvIk8L2xhYmVsPgogICAgPGRpdiBjbGFzcz0icm93Ij48bGFiZWw+PGlucHV0IHR5cGU9ImNoZWNrYm94IiBpZD0iY29sRW5hYmxlZCI+IOWQr+eUqDwvbGFiZWw+PC9kaXY+CiAgICA8bGFiZWw+5pS25qy+56CB5Zu+54mH77yI5pSv5LuY5a6dIEFwcCDihpIg5pS25LuY5qy+IOKGkiDmlLbmrL7noIHvvIzmiKrlm77lkI7kuIrkvKDvvIk8L2xhYmVsPgogICAgPGlucHV0IHR5cGU9ImZpbGUiIGlkPSJjb2xRckZpbGUiIGFjY2VwdD0iaW1hZ2UvKiIgb25jaGFuZ2U9ImNvbFBpY2tRcih0aGlzKSIgc3R5bGU9ImZvbnQtc2l6ZToxMnB4O21hcmdpbi1ib3R0b206OHB4Ij4KICAgIDxkaXYgaWQ9ImNvbFFyUHJldmlldyIgc3R5bGU9Im1hcmdpbjo2cHggMCAxMnB4Ij48L2Rpdj4KICAgIDxsYWJlbD7lkLHlj6Pku6TmiJbmlLbmrL7pk77mjqXvvIjlj6/pgInvvIznlKjmiLflj6/lpI3liLbljrvmlK/ku5jlrp3vvIk8L2xhYmVsPgogICAgPGlucHV0IHR5cGU9InRleHQiIGlkPSJjb2xDb2RlIiBwbGFjZWhvbGRlcj0i5L6L5aaCIHg6L00gTUY3NzE2ICQxMzQiIGF1dG9jb21wbGV0ZT0ib2ZmIj4KICAgIDxpbnB1dCB0eXBlPSJ0ZXh0IiBpZD0iY29sTGluayIgcGxhY2Vob2xkZXI9IuWPr+mAie+8muaUtuasvumTvuaOpSBodHRwczovLy4uLiIgYXV0b2NvbXBsZXRlPSJvZmYiIHN0eWxlPSJtYXJnaW4tdG9wOjhweCI+CiAgICA8bGFiZWw+57uZ5LuY5qy+55So5oi355qE5o+Q56S677yI5Y+v6YCJ77yJPC9sYWJlbD4KICAgIDxpbnB1dCB0eXBlPSJ0ZXh0IiBpZD0iY29sTm90ZSIgcGxhY2Vob2xkZXI9IuS+i+Wmgu+8muS7mOasvuWQjuaIquWbvuWPkeaIke+8jOaIluebtOaOpeWcqOmhtemdoueCueaIkeW3suS7mOasviIgYXV0b2NvbXBsZXRlPSJvZmYiPgogICAgPGRpdiBjbGFzcz0icm93IiBzdHlsZT0ibWFyZ2luLXRvcDoxNnB4Ij4KICAgICAgPGJ1dHRvbiB0eXBlPSJidXR0b24iIG9uY2xpY2s9InNhdmVDb2xsZWN0Q2ZnKCkiPuS/neWtmOaUtuasvueggTwvYnV0dG9uPgogICAgICA8YnV0dG9uIHR5cGU9ImJ1dHRvbiIgY2xhc3M9Imdob3N0IiBvbmNsaWNrPSJjbGVhckNvbGxlY3RDZmcoKSI+5riF6Zmk5pS25qy+56CBPC9idXR0b24+CiAgICA8L2Rpdj4KICAgIDxwIGNsYXNzPSJ0aXAiIHN0eWxlPSJtYXJnaW46MTZweCAwIDAiPuS/neWtmOWQjueri+WNs+eUn+aViO+8jOS4jeeUqOmHjeWQr+OAgui/memHjOWPquWtmOaUtuasvueggeWbvueJh+WSjOaWh+Wtl++8jOS4jeeisOaUr+S7mOWuneWvhumSpeOAgemCrueuseWSjOeuoeeQhuWvhueggeOAgjwvcD4KICA8L2Rpdj4KPC9kaXY+CjxkaXYgaWQ9InRvYXN0IiBjbGFzcz0idG9hc3QgaGlkZSI+PC9kaXY+Cgo8c2NyaXB0Pgp2YXIgY3VyVGFiPSdwb3N0cycsY2FjaGU9e3Bvc3RzOltdLHVzZXJzOltdLG1lc3NhZ2VzOltdfTsKZnVuY3Rpb24gJChpZCl7cmV0dXJuIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTt9CmZ1bmN0aW9uIGVzYyhzKXtyZXR1cm4gU3RyaW5nKHM9PW51bGw/Jyc6cykucmVwbGFjZSgvWyY8PiInXS9nLGZ1bmN0aW9uKGMpe3JldHVybiB7JyYnOicmYW1wOycsJzwnOicmbHQ7JywnPic6JyZndDsnLCciJzonJnF1b3Q7JywiJyI6JyYjMzk7J31bY107fSk7fQpmdW5jdGlvbiB0b2FzdChtc2cpe3ZhciB0PSQoJ3RvYXN0Jyk7dC50ZXh0Q29udGVudD1tc2c7dC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRlJyk7Y2xlYXJUaW1lb3V0KHQuX3QpO3QuX3Q9c2V0VGltZW91dChmdW5jdGlvbigpe3QuY2xhc3NMaXN0LmFkZCgnaGlkZScpO30sMTgwMCk7fQoKJCgnbG9naW5Gb3JtJykuYWRkRXZlbnRMaXN0ZW5lcignc3VibWl0JyxmdW5jdGlvbihlKXsKICBlLnByZXZlbnREZWZhdWx0KCk7dmFyIG1zZz0kKCdsb2dpbk1zZycpO21zZy50ZXh0Q29udGVudD0n5q2j5Zyo6aqM6K+B4oCmJzsKICBmZXRjaCgnL2FwaS9hZG1pbi9sb2dpbicse21ldGhvZDonUE9TVCcsaGVhZGVyczp7J0NvbnRlbnQtVHlwZSc6J2FwcGxpY2F0aW9uL2pzb24nfSxib2R5OkpTT04uc3RyaW5naWZ5KHtwYXNzd29yZDokKCdwdycpLnZhbHVlfSl9KQogICAgLnRoZW4oZnVuY3Rpb24ocil7cmV0dXJuIHIuanNvbigpLnRoZW4oZnVuY3Rpb24oZCl7cmV0dXJuIHtjb2RlOnIuc3RhdHVzLGQ6ZH07fSk7fSkKICAgIC50aGVuKGZ1bmN0aW9uKG8pewogICAgICBpZihvLmQub2spe3Nob3dQYW5lbCgpO2xvYWREYXRhKCk7fQogICAgICBlbHNle21zZy50ZXh0Q29udGVudD1vLmQuZXJyb3J8fCflr4bnoIHplJnor6/vvIzor7fph43or5UnOyQoJ3B3JykudmFsdWU9Jyc7JCgncHcnKS5mb2N1cygpO30KICAgIH0pLmNhdGNoKGZ1bmN0aW9uKCl7bXNnLnRleHRDb250ZW50PSfov57mjqXlpLHotKXvvIzor7fliLfmlrDph43or5UnO30pOwp9KTsKCmZ1bmN0aW9uIHNob3dQYW5lbCgpeyQoJ2xvZ2luJykuY2xhc3NMaXN0LmFkZCgnaGlkZScpOyQoJ3BhbmVsJykuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZScpO30KZnVuY3Rpb24gbG9nb3V0KCl7CiAgZmV0Y2goJy9hcGkvYWRtaW4vbG9nb3V0Jyx7bWV0aG9kOidQT1NUJ30pLnRoZW4oZnVuY3Rpb24oKXtsb2NhdGlvbi5yZWxvYWQoKTt9KTsKfQpmdW5jdGlvbiBjaGVja1Nlc3Npb24oKXsKICBmZXRjaCgnL2FwaS9hZG1pbi9zZXNzaW9uJykudGhlbihmdW5jdGlvbihyKXtyZXR1cm4gci5qc29uKCk7fSkudGhlbihmdW5jdGlvbihkKXsKICAgIGlmKGQub2spe3Nob3dQYW5lbCgpO2xvYWREYXRhKCk7fQogIH0pLmNhdGNoKGZ1bmN0aW9uKCl7fSk7Cn0KZnVuY3Rpb24gc3dpdGNoVGFiKHQpewogIGN1clRhYj10OwogIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy50YWJzIGJ1dHRvbicpLmZvckVhY2goZnVuY3Rpb24oYil7Yi5jbGFzc0xpc3QudG9nZ2xlKCdvbicsYi5kYXRhc2V0LnQ9PT10KTt9KTsKICAkKCdwYXlQYW5lbCcpLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGUnLHQhPT0ncGF5Jyk7CiAgJCgnY29sbGVjdFBhbmVsJykuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZScsdCE9PSdjb2xsZWN0Jyk7CiAgJCgnbGlzdCcpLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGUnLCh0PT09J3BheSd8fHQ9PT0nY29sbGVjdCcpKTsKICBpZih0PT09J3BheScpe2xvYWRQYXlDZmcoKTtyZXR1cm47fQogIGlmKHQ9PT0nY29sbGVjdCcpe2xvYWRDb2xsZWN0Q2ZnKCk7cmV0dXJuO30KICByZW5kZXJMaXN0KCk7Cn0KZnVuY3Rpb24gcGF5U3RhdGUob24sbXNnKXt2YXIgZT0kKCdwYXlTdGF0ZScpO2UuY2xhc3NOYW1lPSdwYXlzdGF0ZSAnKyhvbj8nb24nOidvZmYnKTtlLnRleHRDb250ZW50PW1zZzt9CmZ1bmN0aW9uIGxvYWRQYXlDZmcoKXsKICBmZXRjaCgnL2FwaS9hZG1pbi9wYXktY29uZmlnJykudGhlbihmdW5jdGlvbihyKXtyZXR1cm4gci5qc29uKCk7fSkudGhlbihmdW5jdGlvbihkKXsKICAgIGlmKCFkLm9rKXtwYXlTdGF0ZShmYWxzZSwn6K+75Y+W5aSx6LSl77yM6K+36YeN5paw55m75b2VJyk7cmV0dXJuO30KICAgICQoJ3BheUFwcElkJykudmFsdWU9ZC5hcHBJZHx8Jyc7CiAgICAkKCdwYXlTZWxsZXInKS52YWx1ZT1kLnNlbGxlcklkfHwnJzsKICAgICQoJ3BheVNhbmRib3gnKS5jaGVja2VkPSEhZC5zYW5kYm94OwogICAgdmFyIG5wPWQubm93cGF5fHx7fTsKICAgICQoJ25vd3BheUVuYWJsZWQnKS5jaGVja2VkPSEhbnAuZW5hYmxlZDsKICAgICQoJ25vd3BheVByb2R1Y3QnKS52YWx1ZT1ucC5wcm9kdWN0SWR8fCcnOwogICAgdmFyIHNtPW5wLnNrdU1hcHx8e307CiAgICAkKCducEF1cm9yYScpLnZhbHVlPXNtLmF1cm9yYXx8Jyc7JCgnbnBHYWxheHknKS52YWx1ZT1zbS5nYWxheHl8fCcnOwogICAgJCgnbnBHb2xkJykudmFsdWU9c20uZ29sZHx8Jyc7JCgnbnBOZW9uJykudmFsdWU9c20ubmVvbnx8Jyc7JCgnbnBCbG9vbScpLnZhbHVlPXNtLmJsb29tfHwnJzsKICAgIGlmKGQuZW52TG9ja2VkKXBheVN0YXRlKGQuY29uZmlndXJlZCwn5b2T5YmN5a+G6ZKl55Sx5pyN5Yqh5Zmo546v5aKD5Y+Y6YeP5o+Q5L6b77yM572R6aG15L+u5pS55LiN5Lya6KaG55uW5a6D44CCJyk7CiAgICBlbHNlIGlmKGQuY29uZmlndXJlZClwYXlTdGF0ZSh0cnVlLCfinJMg55yf5a6e5pS25qy+5bey5byA5ZCv77yIJysoZC5zYW5kYm94PyfmspnnrrEnOifmraPlvI8nKSsn546v5aKD77yJ44CC55So5oi354K55LuY5qy+5Lya6Lez6L2s5pSv5LuY5a6d5pS26ZO25Y+w44CCJyk7CiAgICBlbHNlIHBheVN0YXRlKGZhbHNlLCfil4sg5b2T5YmN5piv5L2T6aqM5qih5byP77ya5LuY5qy+5oyJ6ZKu5Y+q5YGa6aKE6KeI77yM5LiN5Lya55yf55qE5omj6ZKx44CC6KGl6b2QIGFwcElk44CB5bqU55So56eB6ZKl44CB5pSv5LuY5a6d5YWs6ZKl5Y2z5Y+v5byA5ZCv44CCJyk7CiAgfSkuY2F0Y2goZnVuY3Rpb24oKXtwYXlTdGF0ZShmYWxzZSwn6K+75Y+W5aSx6LSl77yM6K+35Yi35paw6YeN6K+VJyk7fSk7Cn0KZnVuY3Rpb24gc2F2ZVBheUNmZygpewogIHZhciBib2R5PXthcHBJZDokKCdwYXlBcHBJZCcpLnZhbHVlLnRyaW0oKSxwcml2YXRlS2V5OiQoJ3BheVByaXYnKS52YWx1ZS50cmltKCksCiAgICBhbGlwYXlQdWJsaWNLZXk6JCgncGF5UHViJykudmFsdWUudHJpbSgpLHNlbGxlcklkOiQoJ3BheVNlbGxlcicpLnZhbHVlLnRyaW0oKSwKICAgIHNhbmRib3g6JCgncGF5U2FuZGJveCcpLmNoZWNrZWR9OwogIHBheVN0YXRlKGZhbHNlLCfmraPlnKjkv53lrZjigKYnKTsKICBmZXRjaCgnL2FwaS9hZG1pbi9wYXktY29uZmlnJyx7bWV0aG9kOidQT1NUJyxoZWFkZXJzOnsnQ29udGVudC1UeXBlJzonYXBwbGljYXRpb24vanNvbid9LGJvZHk6SlNPTi5zdHJpbmdpZnkoYm9keSl9KQogICAgLnRoZW4oZnVuY3Rpb24ocil7cmV0dXJuIHIuanNvbigpO30pLnRoZW4oZnVuY3Rpb24oZCl7CiAgICAgIGlmKCFkLm9rKXtwYXlTdGF0ZShmYWxzZSxkLmVycm9yfHwn5L+d5a2Y5aSx6LSlJyk7cmV0dXJuO30KICAgICAgJCgncGF5UHJpdicpLnZhbHVlPScnOyQoJ3BheVB1YicpLnZhbHVlPScnOwogICAgICBwYXlTdGF0ZShkLmNvbmZpZ3VyZWQsZC5jb25maWd1cmVkPyfinJMg5bey5L+d5a2Y77yM55yf5a6e5pS25qy+5bey5byA5ZCv44CC5Zue5Yiw572R56uZ5Yi35paw5Y2z5Y+v55yL5Yiw5LuY5qy+5oyJ6ZKu44CCJzon4pyTIOW3suS/neWtmO+8jOS9hui/mOe8uuWvhumSpe+8jOebruWJjeS7jeaYr+S9k+mqjOaooeW8j+OAgicpOwogICAgICB0b2FzdCgn5pS25qy+6K6+572u5bey5L+d5a2YJyk7CiAgICB9KS5jYXRjaChmdW5jdGlvbigpe3BheVN0YXRlKGZhbHNlLCfkv53lrZjlpLHotKXvvIzor7fph43or5UnKTt9KTsKfQpmdW5jdGlvbiBzYXZlTm93cGF5Q2ZnKCl7CiAgdmFyIGJvZHk9e25vd3BheTp7ZW5hYmxlZDokKCdub3dwYXlFbmFibGVkJykuY2hlY2tlZCwKICAgIHByb2R1Y3RJZDokKCdub3dwYXlQcm9kdWN0JykudmFsdWUudHJpbSgpLAogICAgc2t1TWFwOnthdXJvcmE6JCgnbnBBdXJvcmEnKS52YWx1ZS50cmltKCksZ2FsYXh5OiQoJ25wR2FsYXh5JykudmFsdWUudHJpbSgpLAogICAgICBnb2xkOiQoJ25wR29sZCcpLnZhbHVlLnRyaW0oKSxuZW9uOiQoJ25wTmVvbicpLnZhbHVlLnRyaW0oKSxibG9vbTokKCducEJsb29tJykudmFsdWUudHJpbSgpfX19OwogIHBheVN0YXRlKGZhbHNlLCfmraPlnKjkv53lrZjljbPliLvmlLborr7nva7igKYnKTsKICBmZXRjaCgnL2FwaS9hZG1pbi9wYXktY29uZmlnJyx7bWV0aG9kOidQT1NUJyxoZWFkZXJzOnsnQ29udGVudC1UeXBlJzonYXBwbGljYXRpb24vanNvbid9LGJvZHk6SlNPTi5zdHJpbmdpZnkoYm9keSl9KQogICAgLnRoZW4oZnVuY3Rpb24ocil7cmV0dXJuIHIuanNvbigpO30pLnRoZW4oZnVuY3Rpb24oZCl7CiAgICAgIGlmKCFkLm9rKXtwYXlTdGF0ZShmYWxzZSxkLmVycm9yfHwn5L+d5a2Y5aSx6LSlJyk7cmV0dXJuO30KICAgICAgdmFyIG9uPWJvZHkubm93cGF5LmVuYWJsZWQmJmJvZHkubm93cGF5LnByb2R1Y3RJZDsKICAgICAgcGF5U3RhdGUodHJ1ZSxvbj8n4pyTIOWNs+WIu+aUtuW3suWQr+eUqOOAgueUqOaIt+S7mOasvuS8mui3s+aUr+S7mOWuneaJmOeuoei0reS5sOmhte+8jOWbnuadpeiHquWKqOafpeadg+ebiuino+mUgeOAgic6J+KckyDlt7Lkv53lrZjjgILli77pgInlkK/nlKjlubbloavllYblk4EgSUQg5ZCO55Sf5pWI44CCJyk7CiAgICAgIHRvYXN0KCfljbPliLvmlLborr7nva7lt7Lkv53lrZgnKTsKICAgIH0pLmNhdGNoKGZ1bmN0aW9uKCl7cGF5U3RhdGUoZmFsc2UsJ+S/neWtmOWksei0pe+8jOivt+mHjeivlScpO30pOwp9CmZ1bmN0aW9uIGNsZWFyUGF5Q2ZnKCl7CiAgaWYoIWNvbmZpcm0oJ+ehruWumuWFs+mXreecn+WunuaUtuasvuOAgeWbnuWIsOS9k+mqjOaooeW8j+WQl++8nycpKXJldHVybjsKICBmZXRjaCgnL2FwaS9hZG1pbi9wYXktY29uZmlnJyx7bWV0aG9kOidQT1NUJyxoZWFkZXJzOnsnQ29udGVudC1UeXBlJzonYXBwbGljYXRpb24vanNvbid9LGJvZHk6SlNPTi5zdHJpbmdpZnkoe2NsZWFyOnRydWV9KX0pCiAgICAudGhlbihmdW5jdGlvbihyKXtyZXR1cm4gci5qc29uKCk7fSkudGhlbihmdW5jdGlvbihkKXsKICAgICAgcGF5U3RhdGUoZmFsc2UsZC5vaz8n5bey5YWz6Zet55yf5a6e5pS25qy+77yM546w5Zyo5piv5L2T6aqM5qih5byP44CCJzooZC5lcnJvcnx8J+aTjeS9nOWksei0pScpKTsKICAgIH0pOwp9CmZ1bmN0aW9uIGxvYWREYXRhKCl7CiAgJCgnZXJyQm94JykuaW5uZXJIVE1MPScnOwogIGZldGNoKCcvYXBpL2FkbWluL2RhdGEnKS50aGVuKGZ1bmN0aW9uKHIpewogICAgaWYoci5zdGF0dXM9PT00MDEpe2xvY2F0aW9uLnJlbG9hZCgpO3Rocm93IG5ldyBFcnJvcigndW5hdXRob3JpemVkJyk7fQogICAgcmV0dXJuIHIuanNvbigpOwogIH0pLnRoZW4oZnVuY3Rpb24oZCl7CiAgICBpZighZHx8IWQub2spdGhyb3cgbmV3IEVycm9yKChkJiZkLmVycm9yKXx8J+ivu+WPluWksei0pScpOwogICAgY2FjaGU9ZC5kYXRhfHx7fTsKICAgICQoJ3N0UG9zdHMnKS50ZXh0Q29udGVudD0oY2FjaGUucG9zdHN8fFtdKS5sZW5ndGg7CiAgICAkKCdzdFVzZXJzJykudGV4dENvbnRlbnQ9KGNhY2hlLnVzZXJzfHxbXSkubGVuZ3RoOwogICAgJCgnc3RNc2dzJykudGV4dENvbnRlbnQ9KGNhY2hlLm1lc3NhZ2VzfHxbXSkubGVuZ3RoOwogICAgJCgnc2l0ZUluZm8nKS50ZXh0Q29udGVudD0n5ZCM6aKR5om+5pCt5a2QIMK3IOaVsOaNruivu+WPluaXtumXtCAnK25ldyBEYXRlKCkudG9Mb2NhbGVUaW1lU3RyaW5nKCd6aC1DTicse2hvdXIxMjpmYWxzZX0pOwogICAgcmVuZGVyTGlzdCgpOwogIH0pLmNhdGNoKGZ1bmN0aW9uKGUpe2lmKGUubWVzc2FnZSE9PSd1bmF1dGhvcml6ZWQnKSQoJ2VyckJveCcpLmlubmVySFRNTD0nPGRpdiBjbGFzcz0iZXJyIj7or7vlj5blpLHotKXvvJonK2VzYyhlLm1lc3NhZ2UpKyc8L2Rpdj4nO30pOwp9CmZ1bmN0aW9uIHJlbmRlckxpc3QoKXsKICB2YXIgYm94PSQoJ2xpc3QnKSxodG1sPScnLGFycj1jYWNoZVtjdXJUYWJdfHxbXTsKICBpZihjdXJUYWI9PT0ncG9zdHMnKXsKICAgIGlmKCFhcnIubGVuZ3RoKWh0bWw9ZW1wdHlCb3goJ+i/mOayoeacieW4luWtkCcpOwogICAgYXJyLnNsaWNlKCkucmV2ZXJzZSgpLmZvckVhY2goZnVuY3Rpb24ocCxpKXsKICAgICAgdmFyIHRhZz1wLmNhdD8oJzxzcGFuIGNsYXNzPSJ0YWciPicrZXNjKHAuY2F0KSsnPC9zcGFuPicpOicnOwogICAgICBodG1sKz0nPGRpdiBjbGFzcz0iaXRlbSI+PGgzPicrZXNjKHAudGl0bGV8fCfvvIjml6DmoIfpopjvvIknKSsnICcrdGFnKyc8L2gzPicKICAgICAgICArJzxkaXYgY2xhc3M9Im1ldGEiPjxzcGFuPuS9nOiAhe+8micrZXNjKHAudXNlcnx8J+WMv+WQjScpKyc8L3NwYW4+PHNwYW4+Jytlc2MocC5tZXRhfHwnJykrJzwvc3Bhbj48L2Rpdj4nCiAgICAgICAgKyhwLnRwJiZwLnRwLmNvbnRlbnQ/JzxkaXYgY2xhc3M9ImNvbnRlbnQiPicrZXNjKHAudHAuY29udGVudCkrJzwvZGl2Pic6JycpKyc8L2Rpdj4nOwogICAgfSk7CiAgfWVsc2UgaWYoY3VyVGFiPT09J3VzZXJzJyl7CiAgICBpZighYXJyLmxlbmd0aClodG1sPWVtcHR5Qm94KCfov5jmsqHmnInms6jlhoznlKjmiLcnKTsKICAgIGFyci5mb3JFYWNoKGZ1bmN0aW9uKHUpewogICAgICBodG1sKz0nPGRpdiBjbGFzcz0iaXRlbSI+PGgzPicrZXNjKHUubmFtZXx8J+acquWRveWQjeeUqOaItycpKycgPHNwYW4gY2xhc3M9InRhZyBvayI+JysodS50eXBlPT09J2VtYWlsJz8n6YKu566xJzon5omL5py6JykrJzwvc3Bhbj48L2gzPicKICAgICAgICArJzxkaXYgY2xhc3M9Im1ldGEiPjxzcGFuPui0puWPt++8micrZXNjKHUuYWNjb3VudHx8dS5waG9uZXx8J+KAlCcpKyc8L3NwYW4+PHNwYW4+5rS76LeD77yaJytlc2ModS5sYXN0U2Vlbj9uZXcgRGF0ZSh1Lmxhc3RTZWVuKS50b0xvY2FsZVN0cmluZygnemgtQ04nKTon4oCUJykrJzwvc3Bhbj48L2Rpdj48L2Rpdj4nOwogICAgfSk7CiAgfWVsc2V7CiAgICBpZighYXJyLmxlbmd0aClodG1sPWVtcHR5Qm94KCfov5jmsqHmnInnp4Hkv6EnKTsKICAgIGFyci5zbGljZSgpLnJldmVyc2UoKS5mb3JFYWNoKGZ1bmN0aW9uKG0pewogICAgICBodG1sKz0nPGRpdiBjbGFzcz0iaXRlbSI+PGgzPicrZXNjKG0uZnJvbXx8Jz8nKSsnIOKGkiAnK2VzYyhtLnRvfHwnPycpKyc8L2gzPicKICAgICAgICArJzxkaXYgY2xhc3M9Im1ldGEiPjxzcGFuPicrZXNjKG0udGltZT9uZXcgRGF0ZShtLnRpbWUpLnRvTG9jYWxlU3RyaW5nKCd6aC1DTicpOifigJQnKSsnPC9zcGFuPjwvZGl2PicKICAgICAgICArJzxkaXYgY2xhc3M9ImNvbnRlbnQiPicrZXNjKG0udGV4dHx8JycpKyc8L2Rpdj48L2Rpdj4nOwogICAgfSk7CiAgfQogIGJveC5pbm5lckhUTUw9aHRtbDsKfQpmdW5jdGlvbiBlbXB0eUJveCh0KXtyZXR1cm4gJzxkaXYgY2xhc3M9ImVtcHR5Ij48Yj4nK2VzYyh0KSsnPC9iPuaaguaXoOaVsOaNrjwvZGl2Pic7fQoKLyogPT09PT0gU0ZfQ09MTEVDVF9RUl8yMDI2IMK3IOaUtuasvueggeiuvue9riA9PT09PSAqLwp2YXIgY29sUXJEYXRhPScnOwpmdW5jdGlvbiBjb2xQaWNrUXIoaW5wdXQpewogIHZhciBmPWlucHV0JiZpbnB1dC5maWxlcyYmaW5wdXQuZmlsZXNbMF07IGlmKCFmKXJldHVybjsKICBpZighL15pbWFnZVwvLy50ZXN0KGYudHlwZSkpe3RvYXN0KCfor7fpgInmi6nlm77niYcnKTtyZXR1cm47fQogIHZhciByPW5ldyBGaWxlUmVhZGVyKCk7CiAgci5vbmxvYWQ9ZnVuY3Rpb24oZSl7CiAgICB2YXIgaW09bmV3IEltYWdlKCk7CiAgICBpbS5vbmxvYWQ9ZnVuY3Rpb24oKXsKICAgICAgdmFyIG1heD01MjAsIHM9TWF0aC5taW4oMSxtYXgvTWF0aC5tYXgoaW0ud2lkdGgsaW0uaGVpZ2h0KSk7CiAgICAgIHZhciBjPWRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO2Mud2lkdGg9TWF0aC5yb3VuZChpbS53aWR0aCpzKTtjLmhlaWdodD1NYXRoLnJvdW5kKGltLmhlaWdodCpzKTsKICAgICAgYy5nZXRDb250ZXh0KCcyZCcpLmRyYXdJbWFnZShpbSwwLDAsYy53aWR0aCxjLmhlaWdodCk7CiAgICAgIGNvbFFyRGF0YT1jLnRvRGF0YVVSTCgnaW1hZ2UvanBlZycsMC44Mik7CiAgICAgICQoJ2NvbFFyUHJldmlldycpLmlubmVySFRNTD0nPGltZyBzcmM9IicrY29sUXJEYXRhKyciIHN0eWxlPSJtYXgtd2lkdGg6MTgwcHg7bWF4LWhlaWdodDoxODBweDtib3JkZXI6MXB4IHNvbGlkIHZhcigtLWxpbmUpO2JvcmRlci1yYWRpdXM6MTBweCI+JzsKICAgICAgdG9hc3QoJ+aUtuasvueggeW3sumAieWlve+8jOiusOW+l+eCueS/neWtmCcpOwogICAgfTsKICAgIGltLnNyYz1lLnRhcmdldC5yZXN1bHQ7CiAgfTsKICByLnJlYWRBc0RhdGFVUkwoZik7IGlucHV0LnZhbHVlPScnOwp9CmZ1bmN0aW9uIGNvbFN0YXRlKG9uLG1zZyl7dmFyIGU9JCgnY29sbGVjdFN0YXRlJyk7ZS5jbGFzc05hbWU9J3BheXN0YXRlICcrKG9uPydvbic6J29mZicpO2UudGV4dENvbnRlbnQ9bXNnO30KZnVuY3Rpb24gbG9hZENvbGxlY3RDZmcoKXsKICBmZXRjaCgnL2FwaS9hZG1pbi9jb2xsZWN0LWNvbmZpZycpLnRoZW4oZnVuY3Rpb24ocil7cmV0dXJuIHIuanNvbigpO30pLnRoZW4oZnVuY3Rpb24oZCl7CiAgICBpZighZC5vayl7Y29sU3RhdGUoZmFsc2UsJ+ivu+WPluWksei0pe+8jOivt+mHjeivlScpO3JldHVybjt9CiAgICB2YXIgYz1kLmNmZ3x8e307CiAgICAkKCdjb2xFbmFibGVkJykuY2hlY2tlZD0hIWMuZW5hYmxlZDsKICAgICQoJ2NvbENvZGUnKS52YWx1ZT1jLmNvZGV8fCcnOyAkKCdjb2xMaW5rJykudmFsdWU9Yy5saW5rfHwnJzsgJCgnY29sTm90ZScpLnZhbHVlPWMubm90ZXx8Jyc7CiAgICBjb2xRckRhdGE9Yy5xcnx8Jyc7CiAgICAkKCdjb2xRclByZXZpZXcnKS5pbm5lckhUTUw9Yy5xcj8nPGltZyBzcmM9IicrYy5xcisnIiBzdHlsZT0ibWF4LXdpZHRoOjE4MHB4O21heC1oZWlnaHQ6MTgwcHg7Ym9yZGVyOjFweCBzb2xpZCB2YXIoLS1saW5lKTtib3JkZXItcmFkaXVzOjEwcHgiPic6JzxzcGFuIHN0eWxlPSJmb250LXNpemU6MTJweDtjb2xvcjp2YXIoLS1zdWIpIj7ov5jmsqHkuIrkvKDmlLbmrL7noIE8L3NwYW4+JzsKICAgIGNvbFN0YXRlKCEhYy5lbmFibGVkLCBjLmVuYWJsZWQgPyAn4pyFIOaUtuasvueggeW3suWQr+eUqCcgOiAn4qycIOaUtuasvueggeacquWQr+eUqO+8iOW9k+WJjeaYr+S9k+mqjOaooeW8j++8iScpOwogIH0pLmNhdGNoKGZ1bmN0aW9uKCl7Y29sU3RhdGUoZmFsc2UsJ+i/nuaOpeWksei0pScpO30pOwp9CmZ1bmN0aW9uIHNhdmVDb2xsZWN0Q2ZnKCl7CiAgdmFyIGJvZHk9e2VuYWJsZWQ6JCgnY29sRW5hYmxlZCcpLmNoZWNrZWQsIGNvZGU6JCgnY29sQ29kZScpLnZhbHVlLnRyaW0oKSwKICAgIGxpbms6JCgnY29sTGluaycpLnZhbHVlLnRyaW0oKSwgbm90ZTokKCdjb2xOb3RlJykudmFsdWUudHJpbSgpLCBxcjpjb2xRckRhdGF9OwogIGNvbFN0YXRlKGZhbHNlLCfkv53lrZjkuK3igKYnKTsKICBmZXRjaCgnL2FwaS9hZG1pbi9jb2xsZWN0LWNvbmZpZycse21ldGhvZDonUE9TVCcsaGVhZGVyczp7J0NvbnRlbnQtVHlwZSc6J2FwcGxpY2F0aW9uL2pzb24nfSxib2R5OkpTT04uc3RyaW5naWZ5KGJvZHkpfSkKICAgIC50aGVuKGZ1bmN0aW9uKHIpe3JldHVybiByLmpzb24oKTt9KS50aGVuKGZ1bmN0aW9uKGQpewogICAgICBpZighZC5vayl7Y29sU3RhdGUoZmFsc2UsZC5lcnJvcnx8J+S/neWtmOWksei0pScpO3JldHVybjt9CiAgICAgIGNvbFN0YXRlKCEhZC5jZmcuZW5hYmxlZCwgZC5jZmcuZW5hYmxlZD8n4pyFIOW3suS/neWtmOW5tuWQr+eUqO+8jOeUqOaIt+S7mOasvuW8ueeql+S8muaYvuekuuaUtuasvueggSc6J+W3suS/neWtmO+8jOS9huacquWQr+eUqCcpOwogICAgICB0b2FzdCgn5pS25qy+56CB5bey5L+d5a2YJyk7CiAgICB9KS5jYXRjaChmdW5jdGlvbigpe2NvbFN0YXRlKGZhbHNlLCfov57mjqXlpLHotKUnKTt9KTsKfQpmdW5jdGlvbiBjbGVhckNvbGxlY3RDZmcoKXsKICBpZighY29uZmlybSgn56Gu5a6a5riF6Zmk5pS25qy+56CB5ZCX77yfJykpcmV0dXJuOwogIGZldGNoKCcvYXBpL2FkbWluL2NvbGxlY3QtY29uZmlnJyx7bWV0aG9kOidQT1NUJyxoZWFkZXJzOnsnQ29udGVudC1UeXBlJzonYXBwbGljYXRpb24vanNvbid9LGJvZHk6SlNPTi5zdHJpbmdpZnkoe2NsZWFyOnRydWV9KX0pCiAgICAudGhlbihmdW5jdGlvbihyKXtyZXR1cm4gci5qc29uKCk7fSkudGhlbihmdW5jdGlvbihkKXsgbG9hZENvbGxlY3RDZmcoKTsgdG9hc3QoJ+W3sua4hemZpCcpOyB9KTsKfQoKY2hlY2tTZXNzaW9uKCk7Cjwvc2NyaXB0Pgo8L2JvZHk+CjwvaHRtbD4K', 'base64').toString('utf8');
const adminSessions = new Map();
const ADMIN_TOKEN_TTL = 12 * 3600 * 1000;
const adminAttempts = new Map();
function adminPass(){
  try { const c = loadConfig(); if (c.adminPass) return String(c.adminPass); } catch (e) {}
  // 公开仓库不写死默认密码：优先环境变量，否则每次启动生成不可猜的随机值
  return process.env.SF_ADMIN_PASS || ('unset-' + require('crypto').randomBytes(12).toString('hex'));
}
function adminCookie(req){
  const raw = req.headers.cookie || '';
  const m = raw.match(/(?:^|;)\s*sf_admin=([a-zA-Z0-9_-]+)/);
  return m ? m[1] : '';
}
function adminOK(req){
  const t = adminCookie(req); if (!t) return false;
  const exp = adminSessions.get(t);
  if (!exp) return false;
  if (Date.now() > exp) { adminSessions.delete(t); return false; }
  return true;
}
const adminServer = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // 管理页面（静态，无需登录；数据接口才校验会话）
  if (req.method === 'GET' && (p === '/' || p === '/admin.html')) {
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
    return res.end(ADMIN_HTML);
  }
  // 登录：密码正确则下发 HttpOnly Cookie 会话
  if (p === '/api/admin/login' && req.method === 'POST') {
    const ip = String(req.socket.remoteAddress || '').slice(-40);
    const a = adminAttempts.get(ip) || { n: 0, at: Date.now() };
    if (Date.now() - a.at > 15 * 60 * 1000) { a.n = 0; a.at = Date.now(); }
    if (a.n >= 8) { adminAttempts.set(ip, a); return json(res, 429, {ok: false, error: '尝试次数过多，请 15 分钟后再试'}); }
    return readBody(req, obj => {
      if (obj && String(obj.password || '') === adminPass()) {
        a.n = 0; a.at = Date.now(); adminAttempts.set(ip, a);
        const tok = crypto.randomBytes(24).toString('base64url');
        adminSessions.set(tok, Date.now() + ADMIN_TOKEN_TTL);
        res.setHeader('Set-Cookie', 'sf_admin=' + tok + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' + Math.floor(ADMIN_TOKEN_TTL / 1000));
        return json(res, 200, {ok: true});
      }
      a.n++; a.at = Date.now(); adminAttempts.set(ip, a);
      return json(res, 200, {ok: false, error: '密码错误'});
    });
  }
  if (p === '/api/admin/logout' && req.method === 'POST') {
    const t = adminCookie(req); if (t) adminSessions.delete(t);
    res.setHeader('Set-Cookie', 'sf_admin=; Path=/; HttpOnly; Max-Age=0');
    return json(res, 200, {ok: true});
  }
  if (p === '/api/admin/session' && req.method === 'GET') {
    return json(res, 200, {ok: adminOK(req)});
  }
  // 只读数据接口：必须已登录。管理端口不提供任何写入/删除接口。
  if (p === '/api/admin/data' && req.method === 'GET') {
    if (!adminOK(req)) return json(res, 401, {ok: false, error: '未登录或会话已过期'});
    return json(res, 200, {ok: true, data: load()});
  }
  res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'});
  return res.end('Not found');
});

if (require.main===module) {
adminServer.listen(ADMIN_PORT, HOST, ()=>{
  console.log('管理后台已启动: http://localhost:'+ADMIN_PORT+'  (密码在 config.json 的 adminPass 里设置；未设置则随机生成，见启动日志)');
});
server.listen(PORT, HOST, ()=>{
  console.log('用户网站已启动: http://localhost:'+PORT);
  logConfig();   // 重启后立即确认环境变量 / config.json 是否正确加载
  const _pc = payCfg();
  console.log('支付宝 AI 付: ' + (_pc.ready ? ('已配置 · '+(_pc.sandbox?'沙箱':'正式')+'环境') : '未配置密钥 · 头像装扮走体验模式'));
  if(SANDBOX_MODE) console.log('本地沙箱入口：http://127.0.0.1:'+PORT+'/pay/sandbox');
});
const paymentTimer=setInterval(()=>payReconcile().catch(()=>console.warn('[pay] 补偿查单暂不可用')),30000);
paymentTimer.unref();
payReconcile().catch(()=>console.warn('[pay] 等待补偿查单'));
}
module.exports={server,adminServer,payCfg,paySdk,payRefresh,payReconcile,payAmount,payMatches,paySetSession,payAccount,load,save,FRAME_SKUS};

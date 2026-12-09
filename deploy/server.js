// 支付宝网页收款：电脑网站支付 / 手机网站支付，服务端核验后发放头像框权益。
const http = require('http');
const fs = require('fs');
const path = require('path');
const tls = require('tls');
const crypto = require('crypto');
const https = require('https');
const paymentSecurity = require('./payment-security');

const PORT = Number(process.env.PORT || 3000);
const ADMIN_PORT = Number(process.env.ADMIN_PORT || 3001);
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data.json');
const CONFIG_FILE = path.join(ROOT, 'config.json');
const AUTH_FILE = path.join(ROOT, 'auth.json');   // 验证码摘要 + 配额，独立持久化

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
  res.setHeader('Access-Control-Allow-Headers','Content-Type,Authorization');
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


/* ========== 支付宝手机网站支付（H5 收款） ========== SF_WAP_PAY_2026
   官方契约：
     · 下单 alipay.trade.wap.pay —— 页面表单跳转，product_code=QUICK_WAP_WAY
       （签约产品是「手机网站支付」，不能用 page.pay / FAST_INSTANT_TRADE_PAY）
     · wap.pay 建议同时传 quit_url（用户中途退出返回的页面地址）
     · 支付结果依据：验签通过的异步通知 或 alipay.trade.query 主动查单
     · 查单状态：TRADE_SUCCESS / TRADE_FINISHED 才算已支付
   若以后改签「电脑网站支付」，把配置里的 payMethod 设为
   alipay.trade.page.pay 即可自动切回 FAST_INSTANT_TRADE_PAY。
   本实现零第三方依赖，仅用 Node 内置 crypto / https。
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
  // 默认走电脑网站支付；已签约手机网站支付时在配置里设 payMethod。
  const method = pick('ALIPAY_METHOD', c.payMethod) || 'alipay.trade.page.pay';
  const appId = pick('AIPAY_APP_ID', c.appId);
  const privateKey = pick('AIPAY_PRIVATE_PKCS_KEY', '') || pick('AIPAY_PRIVATE_KEY', c.privateKey);
  const alipayPublicKey = pick('AIPAY_ALIPAY_PUBLIC_KEY', c.alipayPublicKey);
  // ===== Vibe Pay 即刻收（数字权益收款，不走网站支付）SF_NOWPAY_2026 =====
  // 开启条件：配置里 nowpay.enabled=true 且填了 nowpay.productId
  const nowpayRaw = c.nowpay || {};
  const nowpay = {
    enabled: /^(1|true|yes)$/i.test(String(pick('SF_NOWPAY_ENABLED', nowpayRaw.enabled) || '')),
    productId: pick('SF_NOWPAY_PRODUCT_ID', nowpayRaw.productId),
    skuMap: (nowpayRaw.skuMap && typeof nowpayRaw.skuMap === 'object') ? nowpayRaw.skuMap : {}
  };
  const cfg = {
    appId, privateKey, alipayPublicKey, method,
    sellerId: pick('ALIPAY_SELLER_ID', c.sellerId),
    sandbox,
    gateway: pick('ALIPAY_GATEWAY', c.gateway) || (sandbox ? PAY_GW_SANDBOX : PAY_GW_PROD),
    notifyUrl: pick('ALIPAY_NOTIFY_URL', c.notifyUrl),
    returnUrl: pick('ALIPAY_RETURN_URL', c.returnUrl),
    nowpay,
    ready: false
  };
  cfg.error = paymentSecurity.validatedConfig(cfg);
  if (!cfg.error) {
    try { crypto.createPrivateKey(payPrivatePem(privateKey)); crypto.createPublicKey(payPublicPem(alipayPublicKey)); }
    catch { cfg.error = '密钥格式不正确，请检查应用私钥和支付宝公钥'; }
  }
  cfg.ready = !cfg.error;
  return cfg;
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
  return paymentSecurity.canonical(params);
}
function paySign(params, cfg){
  return crypto.createSign('RSA-SHA256').update(paySignString(params),'utf8')
    .sign(payPrivatePem(cfg.privateKey),'base64');
}
function payVerifySign(params, cfg){
  try {
    if (params.sign_type !== 'RSA2') return false;
    return crypto.createVerify('RSA-SHA256').update(paymentSecurity.canonical(params, true),'utf8')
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
  const isWap = cfg.method === 'alipay.trade.wap.pay';
  const biz = {
    out_trade_no: order.outTradeNo,
    total_amount: order.amount,
    subject: order.subject,
    timeout_express: '30m',
    product_code: isWap ? 'QUICK_WAP_WAY' : 'FAST_INSTANT_TRADE_PAY'
  };
  if (isWap && returnUrl) biz.quit_url = returnUrl;   // 手机网站支付：中途退出返回地址
  const p = payCommon(cfg, cfg.method, biz, extra);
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
    const transport = g.protocol === 'http:' ? http : https;
    const req = transport.request({
      hostname: g.hostname, port: Number(g.port) || (g.protocol === 'http:' ? 80 : 443), path: g.pathname + g.search, method: 'POST',
      headers: {'Content-Type':'application/x-www-form-urlencoded;charset=utf-8','Content-Length':Buffer.byteLength(body)}
    }, res => {
      let raw = ''; res.setEncoding('utf8');
      res.on('error', reject);
      res.on('data', c => { raw += c; if (raw.length > 1048576) res.destroy(new Error('gateway response too large')); });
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
  if (!(data.entitlements||[]).some(e => e && normAccount(e.account) === acc && e.sku === order.sku
    && e.appId === order.appId && e.sandbox === order.sandbox)) {
    data.entitlements.push({account:acc, sku:order.sku, outTradeNo:order.outTradeNo, tradeNo:tradeNo||'',
      appId:order.appId, sandbox:order.sandbox, time:Date.now()});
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
    const out = Object.create(null);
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
    + 'var n=0;function tick(){fetch("/api/pay/status?no="+encodeURIComponent(no),{headers:{Authorization:"Bearer "+((JSON.parse(localStorage.getItem("tongpin_account:me")||"null")||{}).token||"")},cache:"no-store"}).then(function(r){return r.json();})'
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

  if(urlPath === '/api/data' && req.method === 'GET') {
    const {orders, entitlements, ...publicData} = load();
    return json(res, 200, publicData);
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
    return json(res, 409, {ok:false,error:'付款需由支付宝确认，请使用支付宝付款入口'});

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
    const me = paymentSecurity.sessionAccount(req.headers.authorization, secret());
    if (!me) return json(res,401,{ok:false,error:'请重新用邮箱验证码登录'});
    const data = load();
    return json(res, 200, {ok:true, frames: (data.entitlements||[])
      .filter(e => e && (data.orders||[]).some(o => o.outTradeNo === e.outTradeNo && o.status === 'PAID'
        && o.appId === payCfg().appId && o.sandbox === payCfg().sandbox))
      .filter(e => e && normAccount(e.account) === me).map(e => e.sku)});
  }
  if (urlPath === '/api/pay/create' && req.method === 'POST') {
    return readBody(req, obj => {
      const cfg = payCfg();
      const me = paymentSecurity.sessionAccount(req.headers.authorization, secret());
      if (!me) return json(res,401,{ok:false,error:'请重新用邮箱验证码登录'});
      const sku = String(obj && obj.sku || '');
      if (!Object.hasOwn(FRAME_SKUS, sku)) return json(res,400,{ok:false,error:'参数有误'});
      if (!cfg.ready) return json(res,200,{ok:false,configured:false,error:'收款能力尚未开通'});
      const data = load();
      // 已解锁不重复收费
      if ((data.entitlements||[]).some(e => e && normAccount(e.account)===me && e.sku===sku
        && data.orders.some(o => o.outTradeNo === e.outTradeNo && o.status === 'PAID' && o.appId === cfg.appId && o.sandbox === cfg.sandbox)))
        return json(res,200,{ok:false,already:true,error:'这款已经解锁了'});
      // 同款存在待支付订单时复用，避免重复下单
      let order = (data.orders||[]).find(o => o && normAccount(o.account)===me && o.sku===sku && o.status==='PENDING'
        && o.appId === cfg.appId && o.sandbox === cfg.sandbox && o.amount === FRAME_SKUS[sku].price);
      if (!order) {
        order = {
          outTradeNo: payOrderNo(), account: me, sku: sku,
          subject: '同频 · '+FRAME_SKUS[sku].name+' 头像框',
          amount: FRAME_SKUS[sku].price, status: 'PENDING', time: Date.now(),
          appId:cfg.appId, sandbox:cfg.sandbox
        };
        data.orders.push(order); save(data);
      }
      const base = cfg.returnUrl;
      const returnUrl = base ? base + (base.indexOf('?')>=0 ? '&' : '?') + 'no=' + encodeURIComponent(order.outTradeNo) : '';
      try {
        const html = payPageForm(cfg, order, returnUrl, cfg.notifyUrl);
        return json(res,200,{ok:true, mode:cfg.method === 'alipay.trade.wap.pay' ? 'wap' : 'page', outTradeNo:order.outTradeNo, amount:order.amount,
          sandbox:cfg.sandbox, paymentHtml:html});
      } catch(e) {
        return json(res,200,{ok:false,error:'下单失败：'+e.message});
      }
    });
  }
  if (urlPath === '/api/pay/status' && req.method === 'GET') {
    const me = paymentSecurity.sessionAccount(req.headers.authorization, secret());
    if (!me) return json(res,401,{ok:false,error:'请重新用邮箱验证码登录'});
    const no = String(u.searchParams.get('no') || '');
    const data = load();
    const order = (data.orders||[]).find(o => o && o.outTradeNo === no && normAccount(o.account) === me);
    if (!order) return json(res,200,{ok:false,status:'UNKNOWN',error:'订单不存在'});
    const cfg = payCfg();
    if (order.appId !== cfg.appId || order.sandbox !== cfg.sandbox) return json(res,409,{ok:false,error:'订单环境已切换，请返回重新选择'});
    if (order.status === 'PAID') return json(res,200,{ok:true,status:'PAID',sku:order.sku,sandbox:order.sandbox});
    if (order.status === 'CLOSED') return json(res,200,{ok:true,status:'CLOSED'});
    if (!cfg.ready) return json(res,200,{ok:true,status:'PENDING'});
    payGatewayRequest(cfg, 'alipay.trade.query', {out_trade_no:no}).then(r => {
      const rp = r.response || {};
      const valid = r.verified && rp.code === '10000' && paymentSecurity.matches(order, rp, cfg, false);
      const ok = valid && paidStatus(rp.trade_status);
      if (ok) {
        const d2 = load();
        const o2 = (d2.orders||[]).find(o => o && o.outTradeNo === no);
        if (!o2 || o2.status === 'CLOSED') return json(res,200,{ok:true,status:'CLOSED'});
        payGrant(d2, o2, String(rp.trade_no||'')); save(d2);
        return json(res,200,{ok:true,status:'PAID',sku:order.sku,sandbox:order.sandbox});
      }
      if (valid && rp.trade_status === 'TRADE_CLOSED') {
        const latest=load(), target=latest.orders.find(o=>o.outTradeNo===no);
        if (target && target.status === 'PENDING') { target.status='CLOSED'; save(latest); }
      }
      return json(res,200,{ok:true,status:valid && rp.trade_status==='TRADE_CLOSED'?'CLOSED':'PENDING',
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
      if (cfg.sellerId && String(params.seller_id||'') !== String(cfg.sellerId)) return plain('fail');
      const no = String(params.out_trade_no||'');
      const data = load();
      const order = (data.orders||[]).find(o => o && o.outTradeNo === no);
      if (!order) return plain('success');
      if (!paymentSecurity.matches(order, params, cfg, true)) return plain('fail');
      if (params.trade_status === 'TRADE_CLOSED') {
        order.status='CLOSED';
        data.entitlements=data.entitlements.filter(e=>e.outTradeNo!==no);
        save(data); return plain('success');
      }
      // 退款 / 关单 / 分账通知不得判定为付款成功，延迟的成功通知不得复活已关闭订单。
      if (!paidStatus(params.trade_status) || params.out_biz_no || params.gmt_refund || params.refund_fee || order.status==='CLOSED') return plain('success');
      payGrant(data, order, String(params.trade_no||''));   // 幂等
      save(data);
      return plain('success');
    });
  }
  if (urlPath === '/pay/return' && req.method === 'GET') {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    return res.end(payReturnPage());
  }


  // 网页保存发信配置（setup.html 用），立即生效，无需重启
  if(urlPath === '/api/set-smtp' && req.method === 'POST'){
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
      if (r.ok) r.token = paymentSecurity.issueSession(email, secret());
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
    if (!adminOK(req)) return json(res,401,{ok:false,error:'请先登录管理员'});
    const live = load();
    save({...SEED, orders:live.orders, entitlements:live.entitlements});
    return json(res,200,{ok:true,posts:SEED.posts.length});
  }

  if(urlPath === '/api/delete' && req.method === 'POST'){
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
      gateway:cfg.gateway, payMethod:cfg.method, error:cfg.error, envLocked,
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
      if (obj && obj.payMethod !== undefined) {
        if (!['alipay.trade.page.pay','alipay.trade.wap.pay'].includes(obj.payMethod))
          return json(res,400,{ok:false,error:'支付产品不支持'});
        al.payMethod = obj.payMethod;
      }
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
        message: ready ? '支付配置完整，请进行联调验证' : payCfg().error});
    });
  }

  let file;
  try { file = urlPath==='/' ? 'index.html' : decodeURIComponent(urlPath).replace(/^\//,''); }
  catch { res.writeHead(400); return res.end('Bad request'); }
  // 仅托管公开页面和 PWA 素材；配置、密钥、数据库和后端源码不得通过静态路由下载。
  if (!/^(index(?:_legacy)?\.html|setup\.html|mobile\/index\.html|pwa\/(?:manifest\.json|icon-(?:192|512)\.png))$/.test(file)) {
    res.writeHead(404); return res.end('Not found');
  }
  const fp=path.resolve(ROOT,file);
  if(!fp.startsWith(ROOT)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream'});
  fs.createReadStream(fp).pipe(res);
});


// ===== 管理端口（3001）：独立页面 + 密码会话 + 只读数据，与用户端口完全隔离 =====
const ADMIN_HTML = fs.readFileSync(path.join(ROOT, 'admin/admin-src.html'), 'utf8');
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

adminServer.listen(ADMIN_PORT, ()=>{
  console.log('管理后台已启动: http://localhost:'+ADMIN_PORT+'  (密码在 config.json 的 adminPass 里设置；未设置则随机生成，见启动日志)');
});
server.listen(PORT, ()=>{
  console.log('用户网站已启动: http://localhost:'+PORT);
  logConfig();   // 重启后立即确认环境变量 / config.json 是否正确加载
  const _pc = payCfg();
  console.log('支付宝 AI 付: ' + (_pc.ready ? ('已配置 · '+(_pc.sandbox?'沙箱':'正式')+'环境') : '未配置密钥 · 头像装扮走体验模式'));
});

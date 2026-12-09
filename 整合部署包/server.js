const http = require('http');
const fs = require('fs');
const path = require('path');
const tls = require('tls');
const crypto = require('crypto');

const PORT = 3000;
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
  messages: []
};

function load() {
  try {
    if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify(SEED, null, 2), 'utf8');
    const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (!d.users) d.users = [];
    if (!d.messages) d.messages = [];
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

const MIME = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8'};

const server = http.createServer((req, res) => {
  cors(res);
  if(req.method === 'OPTIONS'){ res.writeHead(204); res.end(); return; }
  const u = new URL(req.url, 'http://x');
  const urlPath = u.pathname;

  // 页面据此决定是否显示"验证码已发到邮箱"，不泄露任何设置
  if(urlPath === '/api/auth/email' && req.method === 'GET'){
    return json(res, 200, {enabled: emailEnabled(), resendAfterSeconds: 60});
  }

  if(urlPath === '/api/data' && req.method === 'GET') return json(res, 200, load());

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
    const me=u.searchParams.get('me')||'', other=u.searchParams.get('other')||'';
    const msgs=load().messages.filter(m=>(m.from===me&&m.to===other)||(m.from===other&&m.to===me));
    return json(res,200,{messages:msgs});
  }

  if(urlPath === '/api/chat/send' && req.method === 'POST'){
    return readBody(req, obj => {
      if(!obj||!obj.from||!obj.to||!obj.text) return json(res,400,{ok:false});
      const data=load();
      const msg={from:obj.from,to:obj.to,text:obj.text,time:Date.now()};
      data.messages.push(msg); save(data);
      return json(res,200,{ok:true,message:msg});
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
      const data=load(); data.messages.push(obj); save(data);
      return json(res,200,{ok:true});
    });
  }

  if(urlPath === '/api/reset' && req.method === 'POST'){
    fs.writeFileSync(DATA_FILE, JSON.stringify(SEED,null,2),'utf8');
    return json(res,200,{ok:true,posts:SEED.posts.length});
  }

  if(urlPath === '/api/delete' && req.method === 'POST'){
    return readBody(req, obj => {
      const data=load(); const before=data.posts.length;
      data.posts=data.posts.filter(p=>p.title!==obj.title); save(data);
      return json(res,200,{ok:true,removed:before-data.posts.length});
    });
  }

  let file = urlPath==='/' ? 'index.html' : decodeURIComponent(urlPath).replace(/^\//,'');
  const fp=path.resolve(ROOT,file);
  if(!fp.startsWith(ROOT)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream'});
  fs.createReadStream(fp).pipe(res);
});

server.listen(PORT, ()=>{
  console.log('同频找搭子数据服务已启动: http://localhost:'+PORT);
  logConfig();   // 重启后立即确认环境变量 / config.json 是否正确加载
});

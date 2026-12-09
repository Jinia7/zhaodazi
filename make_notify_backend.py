# -*- coding: utf-8 -*-
"""给 server.js 增加：未读消息统计/已读标记 + 管理端可视化配置支付宝收款密钥。"""
import base64, io, os, re, shutil, sys

ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/'
SRC = ROOT + '管理端口发布/server.js'
BAK = ROOT + '管理端口发布/server.js.bak_before_notify'

s = io.open(SRC, encoding='utf-8').read()
if 'SF_NOTIFY_2026' in s:
    print('ALREADY PATCHED'); sys.exit(0)
shutil.copyfile(SRC, BAK)

def rep(old, new, tag):
    global s
    if old not in s:
        raise SystemExit('MISS: ' + tag)
    if s.count(old) != 1:
        raise SystemExit('DUP: %s (%d)' % (tag, s.count(old)))
    s = s.replace(old, new, 1)
    print('OK  ', tag)

# ---------- 1) 工具函数：未读判定（旧消息无 readBy 字段 = 已读，天然兼容老数据） ----------
rep("function save(data) {\n  const tmp = DATA_FILE + '.tmp';\n  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');\n  fs.renameSync(tmp, DATA_FILE);\n}\n",
"""function save(data) {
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
""", 'helper')

# ---------- 2) 打开会话即标记已读 ----------
rep("""  if(urlPath === '/api/chat' && req.method === 'GET'){
    const me=u.searchParams.get('me')||'', other=u.searchParams.get('other')||'';
    const msgs=load().messages.filter(m=>(m.from===me&&m.to===other)||(m.from===other&&m.to===me));
    return json(res,200,{messages:msgs});
  }
""",
"""  if(urlPath === '/api/chat' && req.method === 'GET'){
    const me=normAccount(u.searchParams.get('me')||''), other=normAccount(u.searchParams.get('other')||'');
    const data=load();
    const msgs=data.messages.filter(m=>m&&((normAccount(m.from)===me&&normAccount(m.to)===other)
      ||(normAccount(m.from)===other&&normAccount(m.to)===me)));
    chatMarkRead(data, me, other);   // 打开某个会话 = 已读该会话，不影响其他会话
    return json(res,200,{messages:msgs});
  }
""", 'chat GET read')

# ---------- 3) 新消息初始为未读 ----------
rep("      const msg={from,to,text,time:Date.now()};",
    "      const msg={from,to,text,time:Date.now(),readBy:[]};", 'send unread')

# ---------- 4) 未读统计 + 显式已读接口 ----------
rep("""  if(urlPath === '/api/conversations' && req.method === 'GET'){
""",
"""  // ===== 消息提醒：全局未读数 / 每个好友的未读数 / 待处理好友申请数 =====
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
""", 'unread api')

# ---------- 5) 兼容旧的通用消息写入口 ----------
rep("      const data=load(); data.messages.push(obj); save(data);",
    "      const data=load(); if(obj && !Array.isArray(obj.readBy)) obj.readBy=[]; data.messages.push(obj); save(data);",
    'legacy messages')

# ---------- 6) 管理端：网页直接配置收款密钥（无需再下载脚本） ----------
rep("""  if (urlPath === '/api/admin/data' && req.method === 'GET') {
    if (!adminOK(req)) return json(res,401,{ok:false,error:'未登录或会话已过期'});
    return json(res,200,{ok:true,data:load()});
  }
""",
"""  if (urlPath === '/api/admin/data' && req.method === 'GET') {
    if (!adminOK(req)) return json(res,401,{ok:false,error:'未登录或会话已过期'});
    return json(res,200,{ok:true,data:load()});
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
      gateway:cfg.gateway, envLocked});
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
""", 'admin pay config')

# ---------- 7) 管理后台页面：加「收款设置」标签页 ----------
m = re.search(r"const ADMIN_HTML = Buffer\.from\('([^']+)', 'base64'\)", s)
if not m: raise SystemExit('MISS: ADMIN_HTML')
html = base64.b64decode(m.group(1)).decode('utf-8')
orig = html

def hrep(old, new, tag):
    global html
    if old not in html: raise SystemExit('MISS HTML: ' + tag)
    if html.count(old) != 1: raise SystemExit('DUP HTML: %s (%d)' % (tag, html.count(old)))
    html = html.replace(old, new, 1)
    print('OK  ', tag)

hrep('</style>', """/* 收款设置 */
.payform{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:20px;box-shadow:var(--shadow);max-width:720px}
.payform h3{margin:0 0 6px;font-size:16px}
.payform p.tip{color:var(--sub);font-size:12px;margin:0 0 14px;line-height:1.75}
.payform label{display:block;font-size:12px;font-weight:700;margin:12px 0 6px}
.payform input[type=text],.payform textarea{width:100%;border:1px solid var(--line);border-radius:12px;background:#FFFDF9;padding:11px 13px;outline:0;color:var(--ink);font-size:12.5px}
.payform textarea{min-height:72px;resize:vertical;font-family:ui-monospace,Consolas,monospace;word-break:break-all}
.payform input[type=text]:focus,.payform textarea:focus{border-color:var(--pur)}
.payform .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:16px}
.payform .row label{margin:0;display:flex;align-items:center;gap:6px;font-weight:600}
.payform button{border:0;border-radius:999px;background:var(--ink);color:#fff;font-weight:700;padding:11px 20px;cursor:pointer;font-size:13px}
.payform button.ghost{background:#EFEAF6;color:var(--ink)}
.paystate{margin:4px 0 14px;padding:11px 14px;border-radius:12px;font-size:12.5px;line-height:1.6}
.paystate.on{background:#E4F4E9;color:#1E6B3A}.paystate.off{background:#FFEDEB;color:#A33B31}
</style>""", 'admin css')

hrep("""    <button data-t="msgs" onclick="switchTab('msgs')">私信</button>
  </div>
  <div class="list" id="list"></div>""",
"""    <button data-t="msgs" onclick="switchTab('msgs')">消息</button>
    <button data-t="pay" onclick="switchTab('pay')">收款设置</button>
  </div>
  <div class="list" id="list"></div>
  <div id="payPanel" class="payform hide">
    <h3>✦ 收款设置</h3>
    <p class="tip">填好下面三项，网站上的「用支付宝付款」就会真正跳到支付宝收银台；没填之前是体验模式，不会扣钱。<br>想先跑通流程，可勾选「沙箱」，用支付宝开放平台提供的沙箱应用和密钥测试，不涉及真钱。</p>
    <div id="payState" class="paystate off">正在读取当前状态…</div>
    <label>应用 ID（appId）</label>
    <input type="text" id="payAppId" placeholder="例如 2021000000000000" autocomplete="off">
    <label>应用私钥（RSA2）</label>
    <textarea id="payPriv" placeholder="粘贴应用私钥，可带 -----BEGIN PRIVATE KEY----- 头尾；留空表示沿用已保存的"></textarea>
    <label>支付宝公钥（用于校验付款结果）</label>
    <textarea id="payPub" placeholder="粘贴支付宝公钥；留空表示沿用已保存的"></textarea>
    <label>收款账号 ID（sellerId，可留空）</label>
    <input type="text" id="paySeller" placeholder="可留空">
    <div class="row">
      <label><input type="checkbox" id="paySandbox"> 使用沙箱环境</label>
      <button type="button" onclick="savePayCfg()">保存并启用</button>
      <button type="button" class="ghost" onclick="clearPayCfg()">关闭真实收款</button>
    </div>
    <p class="tip" style="margin:16px 0 0">正式收款需要你的支付宝账号在开放平台创建应用并完成「电脑网站支付」签约。保存后立即生效，不用重启，也不会改动邮箱配置和管理密码。</p>
  </div>""", 'admin panel')

hrep("""function switchTab(t){
  curTab=t;
  document.querySelectorAll('.tabs button').forEach(function(b){b.classList.toggle('on',b.dataset.t===t);});
  renderList();
}""",
"""function switchTab(t){
  curTab=t;
  document.querySelectorAll('.tabs button').forEach(function(b){b.classList.toggle('on',b.dataset.t===t);});
  $('payPanel').classList.toggle('hide',t!=='pay');
  $('list').classList.toggle('hide',t==='pay');
  if(t==='pay'){loadPayCfg();return;}
  renderList();
}
function payState(on,msg){var e=$('payState');e.className='paystate '+(on?'on':'off');e.textContent=msg;}
function loadPayCfg(){
  fetch('/api/admin/pay-config').then(function(r){return r.json();}).then(function(d){
    if(!d.ok){payState(false,'读取失败，请重新登录');return;}
    $('payAppId').value=d.appId||'';
    $('paySeller').value=d.sellerId||'';
    $('paySandbox').checked=!!d.sandbox;
    if(d.envLocked)payState(d.configured,'当前密钥由服务器环境变量提供，网页修改不会覆盖它。');
    else if(d.configured)payState(true,'✓ 真实收款已开启（'+(d.sandbox?'沙箱':'正式')+'环境）。用户点付款会跳转支付宝收银台。');
    else payState(false,'○ 当前是体验模式：付款按钮只做预览，不会真的扣钱。补齐 appId、应用私钥、支付宝公钥即可开启。');
  }).catch(function(){payState(false,'读取失败，请刷新重试');});
}
function savePayCfg(){
  var body={appId:$('payAppId').value.trim(),privateKey:$('payPriv').value.trim(),
    alipayPublicKey:$('payPub').value.trim(),sellerId:$('paySeller').value.trim(),
    sandbox:$('paySandbox').checked};
  payState(false,'正在保存…');
  fetch('/api/admin/pay-config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json();}).then(function(d){
      if(!d.ok){payState(false,d.error||'保存失败');return;}
      $('payPriv').value='';$('payPub').value='';
      payState(d.configured,d.configured?'✓ 已保存，真实收款已开启。回到网站刷新即可看到付款按钮。':'✓ 已保存，但还缺密钥，目前仍是体验模式。');
      toast('收款设置已保存');
    }).catch(function(){payState(false,'保存失败，请重试');});
}
function clearPayCfg(){
  if(!confirm('确定关闭真实收款、回到体验模式吗？'))return;
  fetch('/api/admin/pay-config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clear:true})})
    .then(function(r){return r.json();}).then(function(d){
      payState(false,d.ok?'已关闭真实收款，现在是体验模式。':(d.error||'操作失败'));
    });
}""", 'admin js')

new_b64 = base64.b64encode(html.encode('utf-8')).decode('ascii')
s = s.replace(m.group(1), new_b64, 1)
assert new_b64 in s and new_b64 != m.group(1)
print('OK   admin html base64 (%d -> %d bytes)' % (len(orig), len(html)))

io.open(SRC, 'w', encoding='utf-8', newline='\n').write(s)
print('WROTE', SRC, len(s))

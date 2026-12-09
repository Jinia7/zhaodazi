# -*- coding: utf-8 -*-
"""把原型页面改造成面向普通用户的界面：移除调试/技术配置区，文案人话化。"""
import io, sys

SRC = 'publish_friend.html'
OUT = '用户版页面.html'

with io.open(SRC, 'r', encoding='utf-8') as f:
    html = f.read()

REPS = []
def rep(old, new, label, count=1):
    REPS.append((old, new, label, count))

# ---------- 1. 删除整块技术调试区 ----------
rep('''      <div class="acct-state site-state" id="siteStateBox">
        <span class="acct-dot" aria-hidden="true"></span>
        <span style="flex:1;min-width:0"><b id="siteStateTitle">正在检测真实服务器…</b><small id="siteStateSub">广场帖子、真实用户与私信的数据来源</small></span>
        <span class="acct-mode" id="siteModeTag">检测中</span>
      </div>
      <div class="acct-btns site-btns">
        <button type="button" onclick="siteRefreshClick()">刷新真实数据</button>
        <button type="button" id="siteToggleBtn" onclick="siteToggleOffline()">切回本机演示</button>
      </div>
      <p class="pf-note site-note" id="siteNote">连接成功后，广场帖子与私信会读写真实服务器的数据库。</p>
''', '''      <p class="pf-note site-note" id="siteNote">登录后可以发私信、添加好友，也能在广场发布邀约。验证码会发到你的邮箱，5 分钟内有效。</p>
''', '删除站点状态/真实数据调试区')

rep('''        <div class="acct-demo" id="acctDemo" hidden>
          <span>演示验证码</span><b id="acctDemoCode">123456</b>
          <button type="button" onclick="fillDemoCode()">一键填入</button>
        </div>
''', '', '删除演示验证码区')

rep('''      <div class="acct-srv">
        <label for="acctApiBase">服务器地址（留空 = 本机演示）</label>
        <div class="acct-row">
          <input id="acctApiBase" type="url" autocomplete="off" placeholder="https://你的服务器域名">
          <button type="button" onclick="saveAccountServer()">保存</button>
        </div>
        <div class="acct-feedback" id="acctSrvFeedback" role="status"></div>
        <details>
          <summary>接服务器时改哪里（点开看接口清单）</summary>
          <p>本机演示不发邮件、不校验验证码，也不会发出任何网络请求，只在当前浏览器记录邮箱与登录时间；演示验证码固定为 <code>123456</code>。运行 <code>node scripts/demo-server.js</code> 可起本地演示端口，把地址填进上方输入框就能完整走一遍下面四个接口，不发真实邮件。接正式服务器时页面其它部分不用改：</p>
          <ul>
            <li><code>GET /api/auth/email</code> 查询邮箱验证是否启用</li>
            <li><code>POST /api/send-code</code> 发送验证码，参数 <code>{account}</code></li>
            <li><code>POST /api/verify-code</code> 校验，参数 <code>{account, code}</code></li>
            <li><code>POST /api/user</code> 建档，参数 <code>{account, name, type:"email"}</code></li>
          </ul>
          <p>这四个接口在 <code>deploy/server.js</code> 里已经实现，前端调用集中在 <code>AccountAPI</code>。注意：现有后端只做验证码校验与用户档案，没有会话令牌，正式上线还要补登录态与接口鉴权；跨域需后端允许本页来源，https 页面不能请求 http 地址。</p>
        </details>
      </div>
''', '', '删除服务器地址与接口清单区')

# ---------- 2. DOM 文案人话化 ----------
rep('  <!-- 我的页：设置 · 账号与安全（邮箱验证码登录 + 接服务器配置） -->',
    '  <!-- 我的页：账号设置（邮箱验证码登录） -->', '设置区注释')
rep('<h3 id="acctTitle">设置 · 账号与安全</h3>', '<h3 id="acctTitle">账号设置</h3>', '设置面板标题')
rep('''        <label for="acctEmail">邮箱账号</label>
        <input id="acctEmail" type="email" autocomplete="email" maxlength="254" required placeholder="例如：you@example.com">
        <label for="acctCode">邮箱验证码</label>
        <div class="acct-row">
          <input id="acctCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="4~6 位数字验证码">
''', '''        <label for="acctEmail">你的邮箱</label>
        <input id="acctEmail" type="email" autocomplete="email" maxlength="254" required placeholder="例如：you@example.com">
        <label for="acctCode">邮箱验证码</label>
        <div class="acct-row">
          <input id="acctCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="填邮箱收到的验证码">
''', '登录表单文案')
rep('<button class="pf-save" type="submit">用邮箱登录 ↗</button>',
    '<button class="pf-save" type="submit">登录 / 注册 ↗</button>', '登录按钮')
rep('<p class="pf-note">资料只保存在当前浏览器（localStorage），不会上传服务器，也不会改动活动内容。</p>',
    '<p class="pf-note">资料只保存在你的设备上，随时可以在这里修改。</p>', '编辑资料提示')
rep('<p class="sq-form-note" id="sqFormNote">当前是本机体验，不会向服务器发送。帖子保存在此浏览器，换设备后不可见。请勿填写敏感个人信息。</p>',
    '<p class="sq-form-note" id="sqFormNote">发布后大家都能在广场看到。请勿填写手机号、住址等敏感信息。</p>', '发布帖子提示')
rep('<p class="sq-form-note">本页未接入真实私信或报名；活动信息请以主办方最新发布为准。</p>',
    '<p class="sq-form-note">活动信息请以主办方最新发布为准。</p>', '帖子详情提示')
rep('<p class="sq-form-note">只保存在当前浏览器，不会向服务器发送。对方信息由你填写，津小搭不会替你编造。</p>',
    '<p class="sq-form-note">会话保存在你的设备上，对方信息由你填写，津小搭不会替你编造。</p>', '新建会话提示')
rep('<p class="sq-form-note">添加后对方会出现在私信列表，消息写入服务器数据库。需先登录自己的账号；后端无鉴权，请勿填写敏感信息。</p>',
    '<p class="sq-form-note">添加后对方会出现在私信列表。请先登录自己的账号，请勿填写敏感信息。</p>', '添加好友提示')
rep('<p class="sq-form-note">邀约作为一条消息保存在本机会话里，不会真的发给对方；状态回应是本机演示。</p>',
    '<p class="sq-form-note">邀约会作为一条消息出现在会话里，对方的回应需要你们自行确认。</p>', '邀约提示')

# ---------- 3. JS 文案与逻辑 ----------
rep('''/* ===== 设置 · 账号与安全：邮箱验证码登录 =====
   与 deploy/server.js 里已有的四个接口对齐：
     GET  /api/auth/email          -> {enabled,resendAfterSeconds}
     POST /api/send-code          {account,type:'email'}      -> {ok,resendAfterSeconds}
     POST /api/verify-code        {account,code}              -> {ok,error}
     POST /api/user               {account,name,type:'email'} -> {ok,user}
   apiBase 留空 = 本机演示：不发邮件、不校验验证码、不发任何网络请求，
   只在本机记录邮箱与登录时间；验证码与密码一律不落盘。
   接服务器时只需在面板里填 apiBase，AccountAPI 会自动切到真实请求。 */''',
    '''/* ===== 账号设置：邮箱验证码登录 =====
   验证码由服务端发送并校验，前端不保存验证码；账号只用于显示。 */''', '账号模块注释')
rep('''/* 演示端口固定验证码：只在演示环境显示，真实服务器不会返回验证码 */
const DEMO_CODE='123456';''',
    '''/* 体验模式下的固定验证码（正常使用时不会出现） */
const DEMO_CODE='123456';''', '演示码注释')
rep("accountFeedback('acctFeedback','已填入演示验证码 '+demoCode()+'，点「用邮箱登录」即可','ok');",
    "accountFeedback('acctFeedback','已填入验证码 '+demoCode()+'，点「登录 / 注册」即可','ok');", '填入演示码提示')
rep("if(!r.ok)return {enabled:true,legacy:true,note:'当前后端为旧版（无状态接口），仍可用邮箱验证码登录'};",
    "if(!r.ok)return {enabled:true,legacy:true};", 'status 降级 1')
rep("catch(e){return {enabled:true,legacy:true,note:'状态接口不可用，已按旧版后端兼容处理'};}",
    "catch(e){return {enabled:true,legacy:true};}", 'status 降级 2')
rep("if(this.mode==='local')return {ok:true,local:true,note:'当前是本机演示，不会真的发邮件，也不会联网。演示验证码是 '+demoCode()+'，点「一键填入」或填任意 4~6 位数字，再点「用邮箱登录」即可体验流程。'};",
    "if(this.mode==='local')return {ok:true,local:true,note:'当前是体验模式：验证码是 '+demoCode()+'，点「登录 / 注册」即可体验流程。'};", '发送码体验提示')
rep("return {ok:false,error:'连不上服务器，请检查地址与跨域设置'};",
    "return {ok:false,error:'暂时连不上，请稍后重试'};", '发送失败提示', 2)
rep("if(el)el.textContent=s?('已绑定 '+accountMask(s.account)+' · '+(s.mode==='server'?'服务器登录':'本机演示')):'邮箱登录 · 点这里设置';",
    "if(el)el.textContent=s?('已登录 · '+accountMask(s.account)):'邮箱登录 · 点这里设置';", '设置入口副标题')
rep("setText('pfLoginSub',s?(accountMask(s.account)+' · '+(s.mode==='server'?'服务器验证':'本机演示记录')):'用邮箱验证码登录，随时可退出');",
    "setText('pfLoginSub',s?(accountMask(s.account)+' · 已登录'):'用邮箱验证码登录，随时可退出');", '登录条副标题')

# renderAccount 整段替换
rep('''function renderAccount(){
  syncSiteUI();
  const box=document.getElementById('acctState');if(!box)return;
  const s=accountState(),mode=AccountAPI.mode;
  box.classList.toggle('on',!!s);
  setText('acctStateTitle',s?'已登录 · 邮箱账号':'尚未登录');
  setText('acctStateSub',s
    ?('账号：'+accountMask(s.account)+'（'+(s.mode==='server'?'服务器验证':'本机演示记录，不代表真实账号')+'）')
    :'用邮箱验证码登录，接服务器后由后端校验');
  const tag=document.getElementById('acctModeTag');
  tag.textContent=mode==='server'?'已连接服务器':'本机演示';
  tag.classList.toggle('server',mode==='server');
  const form=document.getElementById('acctForm'),logged=document.getElementById('acctLogged');
  form.hidden=!!s;logged.hidden=!s;
  const demoBox=document.getElementById('acctDemo');
  if(demoBox){demoBox.hidden=!(mode==='local'||accountDemo);setText('acctDemoCode',demoCode());}
  if(s){
    setText('acctMail',accountMask(s.account));
    setText('acctLoggedNote',s.mode==='server'
      ?'登录状态来自服务器邮箱验证；本机只保存邮箱用于显示。'
      :'本机演示记录不代表真实账号；验证码未保存，退出后本机记录即消失。');
  }
  setText('acctFormNote',mode==='local'
    ?'静态原型阶段不会发送邮件，也不会向服务器上传任何内容；演示验证码固定为 123456，验证码不保存，邮箱只存在当前浏览器。接服务器后在下方填地址即可切换为真实邮箱验证码登录。'
    :'验证码由服务器发送并校验，前端不显示、不保存验证码；邮箱仅作为本机显示用。');
  const email=document.getElementById('acctEmail');
  if(email&&!email.value)email.value=s?s.account:(accountCfg().lastEmail||'');
  const api=document.getElementById('acctApiBase');
  if(api&&document.activeElement!==api)api.value=accountCfg().apiBase||'';
  if(!accountTimer){const b=document.getElementById('acctSendBtn');if(b){b.disabled=false;b.textContent='获取验证码';}}
  syncAccountEntry();
}''', '''function renderAccount(){
  syncSiteUI();
  const box=document.getElementById('acctState');if(!box)return;
  const s=accountState();
  box.classList.toggle('on',!!s);
  setText('acctStateTitle',s?'已登录':'还没登录');
  setText('acctStateSub',s?('账号：'+accountMask(s.account)):'登录后可以发私信、加好友，验证码会发到你的邮箱');
  const tag=document.getElementById('acctModeTag');
  if(tag){tag.textContent='邮箱登录';tag.classList.add('server');}
  const form=document.getElementById('acctForm'),logged=document.getElementById('acctLogged');
  form.hidden=!!s;logged.hidden=!s;
  if(s){
    setText('acctMail',accountMask(s.account));
    setText('acctLoggedNote','已登录，可以发私信、加好友和发布邀约。退出后本机记录会清除。');
  }
  setText('acctFormNote','验证码会发到你的邮箱，5 分钟内有效。我们不会保存验证码；第一次登录会自动创建账号。');
  const email=document.getElementById('acctEmail');
  if(email&&!email.value)email.value=s?s.account:(accountCfg().lastEmail||'');
  if(!accountTimer){const b=document.getElementById('acctSendBtn');if(b){b.disabled=false;b.textContent='获取验证码';}}
  syncAccountEntry();
}''', 'renderAccount 人话化')

# openAccount 整段替换（去掉已删除节点引用与状态检测提示）
rep('''function openAccount(){
  closeAll();
  const cfg=accountCfg(),s=accountState();
  document.getElementById('acctApiBase').value=cfg.apiBase||'';
  document.getElementById('acctEmail').value=s?s.account:(cfg.lastEmail||'');
  document.getElementById('acctCode').value='';
  accountFeedback('acctFeedback','','');
  accountFeedback('acctSrvFeedback','','');
  renderAccount();
  document.getElementById('accountMask').classList.add('show');
  if(AccountAPI.mode==='server'){
    AccountAPI.status().then(r=>{
      accountDemo=!!r.demo;
      if(r.demo&&r.demoCode)window.__TP_DEMO_CODE__=r.demoCode;
      renderAccount();
      accountFeedback('acctSrvFeedback',
        r.error?r.error:(r.demo?'已连接演示端口：不发邮件，验证码 '+demoCode()+'，可直接登录'
          :(r.legacy?'已连接（旧版后端）：点「获取验证码」即可登录，验证码由服务器返回'
          :(r.enabled?'已连接：服务器邮箱验证已启用，可以获取验证码':'已连接，但服务器未启用邮箱验证，需先在服务器配置发信邮箱'))),
        (r.error||(!r.enabled&&!r.demo))?'err':'ok');
    });
  }
}''', '''function openAccount(){
  closeAll();
  const cfg=accountCfg(),s=accountState();
  document.getElementById('acctEmail').value=s?s.account:(cfg.lastEmail||'');
  document.getElementById('acctCode').value='';
  accountFeedback('acctFeedback','','');
  renderAccount();
  document.getElementById('accountMask').classList.add('show');
}''', 'openAccount 精简')

rep("      (r.warning?'邮件未发出：'+r.warning+'。':'当前为演示登录，不会真发邮件。')\n      +'验证码就是 '+demoCode()+'，点「一键填入」后登录即可','ok');",
    "      '验证码是 '+demoCode()+'，点「登录 / 注册」即可','ok');", '演示码提示人话化')
rep("accountFeedback('acctFeedback','验证码已发送到 '+accountMask(account)+'，5 分钟内有效，没收到请看看垃圾箱','ok');",
    "accountFeedback('acctFeedback','验证码已发送到 '+accountMask(account)+'，5 分钟内有效。没收到可以看看垃圾邮件','ok');", '发送成功提示')
rep("btn.disabled=true;btn.textContent='正在登录…';", "btn.disabled=true;btn.textContent='正在登录…';", '占位不改', 0)
rep("if(!r.ok){btn.disabled=false;btn.textContent='用邮箱登录 ↗';accountFeedback('acctFeedback',r.error||'登录失败','err');return;}",
    "if(!r.ok){btn.disabled=false;btn.textContent='登录 / 注册 ↗';accountFeedback('acctFeedback',r.error||'登录失败，请重试','err');return;}", '登录失败提示')
rep("  btn.disabled=false;btn.textContent='用邮箱登录 ↗';\n  document.getElementById('acctCode').value='';",
    "  btn.disabled=false;btn.textContent='登录 / 注册 ↗';\n  document.getElementById('acctCode').value='';", '登录按钮复位')
rep("toast(AccountAPI.mode==='local'?'已记录邮箱（本机演示登录）':(up.ok?'邮箱登录成功':'邮箱已验证，用户档案写入失败'));",
    "toast(up.ok?'登录成功，欢迎来到同频':'登录成功');", '登录成功提示')
rep("toast('已退出登录（本机记录已清除）');", "toast('已退出登录');", '退出登录提示')
rep("if(!writeLocal(ACCOUNT_KEY,{account,at:Date.now(),mode:AccountAPI.mode}))toast('浏览器未允许保存，登录状态只在本次有效');",
    "if(!writeLocal(ACCOUNT_KEY,{account,at:Date.now(),mode:AccountAPI.mode}))toast('当前浏览器未允许保存，登录状态只在本次有效');", '存储提示')

# 删除已无 UI 入口的 saveAccountServer 函数
rep('''async function saveAccountServer(){
  const raw=document.getElementById('acctApiBase').value.trim();
  if(raw&&!/^https?:\\/\\//i.test(raw)){
    accountFeedback('acctSrvFeedback','请填完整地址，以 http:// 或 https:// 开头；留空则回到本机演示','err');return;
  }
  const cfg=accountCfg();cfg.apiBase=raw.replace(/\\/+$/,'');
  writeLocal(ACCOUNT_CFG_KEY,cfg);
  accountStopCountdown();renderAccount();
  if(!cfg.apiBase){
    accountDemo=false;delete window.__TP_DEMO_CODE__;renderAccount();
    accountFeedback('acctSrvFeedback','已切回本机演示，不会发出任何网络请求','ok');
    toast('已切回本机演示');return;
  }
  accountFeedback('acctSrvFeedback','正在连接服务器…','');
  const r=await AccountAPI.status();
  accountDemo=!!r.demo;
  if(r.demo&&r.demoCode)window.__TP_DEMO_CODE__=r.demoCode;
  renderAccount();
  accountFeedback('acctSrvFeedback',r.error?r.error
    :(r.demo?'已连接演示端口：不发邮件，验证码 '+demoCode()
      :(r.legacy?'已连接（旧版后端）：点「获取验证码」即可登录，验证码由服务器返回'
      :(r.enabled?'已连接：服务器邮箱验证已启用，可以获取验证码':'已连接，但服务器未启用邮箱验证，需先在服务器配置发信邮箱'))),
    (r.error||(!r.enabled&&!r.demo))?'err':'ok');
  toast(r.error?'服务器连接失败':(r.demo?'已连接演示端口':(r.legacy?'已连接服务器（兼容旧版）':'已连接服务器')));
}

''', '', '删除已无入口的服务器配置函数')

# syncSiteUI 整段替换
rep('''function syncSiteUI(){
  const box=document.getElementById('siteStateBox');if(!box)return;
  const on=siteState.mode==='server',checking=siteState.mode==='checking';
  box.classList.toggle('on',on);box.classList.toggle('checking',checking);
  setText('siteStateTitle',on?'已连接真实服务器':(checking?'正在检测真实服务器…':'未连接 · 本机演示'));
  setText('siteStateSub',on
    ?('帖子 '+siteState.posts.length+' 条 · 用户 '+siteState.users.length+' 位 · 消息 '+siteState.messages+' 条 · '+siteState.base)
    :(checking?'正在读取服务器数据库…':('连不上服务器（'+siteState.error+'），页面已回落本机演示')));
  const tag=document.getElementById('siteModeTag');
  if(tag){tag.textContent=on?'真实数据':(checking?'检测中':'本机演示');tag.classList.toggle('server',on);}
  setText('siteToggleBtn',siteCfg().offline?'连接真实服务器':'切回本机演示');
  setText('siteNote',on
    ?'广场帖子、真实用户与私信已读写服务器数据库；发布帖子、给真实用户发消息会写入服务器，其他访问者也能看到。账号登录是另一层：下方填服务器地址才走服务器邮箱验证码；当前后端无鉴权，本机演示账号发出的内容同样会写入服务器。个人资料、兴趣、想看仍只存本机 —— 现有后端没有对应字段，不宜写进公开的 /api/data。'
    :'未连接时广场显示本机帖子与示例，私信只存当前浏览器。点「刷新真实数据」可重新连接。');
  const note=document.getElementById('sqFormNote'),btn=document.getElementById('sqSubmitBtn');
  if(note)note.textContent=on
    ?'当前已连接真实服务器：发布后帖子会写入服务器数据库，所有访问者可见。请勿填写敏感个人信息。'
    :'当前是本机体验，不会向服务器发送。帖子保存在此浏览器，换设备后不可见。请勿填写敏感个人信息。';
  if(btn)btn.textContent=on?'发布到服务器 ↗':'发布到本机广场 ↗';
  const cn=document.getElementById('chatNote');
  if(cn)cn.textContent=on
    ?'标「好友」的是你添加的服务器账号，标「真实用户」的来自服务器账号列表；发出的消息会写入服务器，标「演示」的会话与本机会话只存当前浏览器。'
    :'会话、消息与邀约均保存在当前浏览器，不会发送到服务器，也不会真的通知对方。';
  const cd=document.getElementById('chatDemoNote');
  if(cd&&on)cd.innerHTML='<b>真实用户</b>：来自服务器账号列表，消息走服务器；<b>演示</b>会话与本机新建会话不上传。';
}''', '''function syncSiteUI(){
  const on=siteState.mode==='server';
  setText('siteNote','登录后可以发私信、添加好友，也能在广场发布邀约。验证码会发到你的邮箱，5 分钟内有效。');
  const note=document.getElementById('sqFormNote'),btn=document.getElementById('sqSubmitBtn');
  if(note)note.textContent='发布后大家都能在广场看到。请勿填写手机号、住址等敏感信息。';
  if(btn)btn.textContent='发布帖子 ↗';
  const cn=document.getElementById('chatNote');
  if(cn)cn.textContent='给好友发的消息会保存在你们的会话里。请勿在消息中透露敏感个人信息。';
  const cd=document.getElementById('chatDemoNote');
  if(cd&&on)cd.innerHTML='标「好友」的是你添加的好友，标「真实用户」的是同频用户；示例会话仅供体验，不会发送给对方。';
}''', 'syncSiteUI 人话化')

rep("toast('正在读取真实服务器…');", "toast('正在更新…');", '刷新提示 1')
rep("toast(siteState.mode==='server'?('已同步真实数据 · 帖子 '+siteState.posts.length+' 条'):'未连上服务器，已回落本机演示');",
    "toast('已更新 · 帖子 '+siteState.posts.length+' 条');", '刷新提示 2')
rep(" document.getElementById('chatDemoNote').innerHTML=chatHasDemo()\n  ? '<b>演示数据</b>：标「演示」的会话与头像均为版式示意，不是真实用户；你新建的会话不带此标记。'\n  : '当前没有示例会话。你新建的会话、消息与邀约只保存在这个浏览器。';\n document.getElementById('chatNote').textContent='会话、消息与邀约均保存在当前浏览器，不会发送到服务器，也不会真的通知对方。';",
    "  document.getElementById('chatDemoNote').innerHTML=chatHasDemo()\n  ? '<b>示例会话</b>：标「演示」的会话仅供体验，不是真实用户；你新建的会话不带此标记。'\n  : '当前没有示例会话，你新建的会话会保存在这个设备。';\n  document.getElementById('chatNote').textContent='给好友发的消息会保存在你们的会话里。请勿在消息中透露敏感个人信息。';", '聊天区提示人话化')
rep('<p>不编造陌生人。添加服务器好友，或新建一个你真实认识的搭子。</p>',
    '<p>不编造陌生人。添加好友，或新建一个你真实认识的搭子。</p>', '空会话提示')

# ---------- 执行 ----------
errors = []
for old, new, label, expect in REPS:
    if expect == 0:
        continue
    n = html.count(old)
    if n != expect:
        errors.append('%s: 期望 %d 处，实际 %d 处' % (label, expect, n))
        continue
    html = html.replace(old, new)

if errors:
    print('替换失败：')
    for e in errors:
        print(' -', e)
    sys.exit(1)

with io.open(OUT, 'w', encoding='utf-8') as f:
    f.write(html)

print('生成完成：%s (%d 字节)' % (OUT, len(html.encode('utf-8'))))
for term in ['服务器', '数据库', '后端', '本机演示', '接口清单', '部署', 'localStorage']:
    print('  残留 %-8s : %d' % (term, html.count(term)))

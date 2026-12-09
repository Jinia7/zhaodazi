# -*- coding: utf-8 -*-
"""把"添加好友/私信"从本地假流程改造成服务端真实的双向申请+好友+消息流程。"""
import io

P = '用户版页面.html'
h = io.open(P, encoding='utf-8').read()

def rep(old, new, label):
    global h
    n = h.count(old)
    if n != 1:
        raise SystemExit('FAIL [%s] 匹配数=%d，期望 1' % (label, n))
    h = h.replace(old, new, 1)
    print('OK', label)

# ---------- 1. siteState 增加 friends / inbox ----------
rep(
"let siteState={mode:'checking',base:'',posts:[],users:[],messages:0,error:'',at:0};",
"let siteState={mode:'checking',base:'',posts:[],users:[],messages:0,friends:[],inbox:{incoming:[],outgoing:[]},error:'',at:0};",
'siteState 字段')

# ---------- 2. SiteAPI 增加好友方法 ----------
rep(
"""  async addUser(account,name){
    const d=await siteReq('/api/user',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({account,name:name||account})});
    return {ok:!!(d&&d.ok!==false),user:d&&d.user};
  }
};""",
"""  async addUser(account,name){
    const d=await siteReq('/api/user',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({account,name:name||account})});
    return {ok:!!(d&&d.ok!==false),user:d&&d.user};
  },
  async friendRequest(to,fromName,note){
    const me=siteMe(); if(!me) return {ok:false,error:'请先登录自己的账号'};
    const d=await siteReq('/api/friend/request',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({from:me,to,fromName:fromName||displayName(),note:note||''})});
    return {ok:!!(d&&d.ok),error:d&&d.error,already:!!(d&&d.already)};
  },
  async friendInbox(){
    const me=siteMe(); if(!me) return {incoming:[],outgoing:[]};
    const d=await siteReq('/api/friend/inbox?me='+encodeURIComponent(me));
    return {incoming:Array.isArray(d.incoming)?d.incoming:[],outgoing:Array.isArray(d.outgoing)?d.outgoing:[]};
  },
  async friendHandle(id,accept){
    const me=siteMe(); if(!me) return {ok:false,error:'请先登录'};
    const d=await siteReq('/api/friend/handle',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({me,id,accept})});
    return {ok:!!(d&&d.ok),error:d&&d.error};
  },
  async friendList(){
    const me=siteMe(); if(!me) return {friends:[]};
    const d=await siteReq('/api/friends?me='+encodeURIComponent(me));
    return {friends:Array.isArray(d.friends)?d.friends:[]};
  },
  async friendMigrate(list){
    const me=siteMe(); if(!me) return {ok:false};
    const d=await siteReq('/api/friend/migrate',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({from:me,list})});
    return {ok:!!(d&&d.ok),added:(d&&d.added)||0};
  }
};

/* 拉取服务端权威的好友关系与申请收件箱；一次性迁移本机旧好友标记 */
async function refreshFriends(){
  const me=siteMe();
  siteState.friends=[]; siteState.inbox={incoming:[],outgoing:[]};
  if(siteState.mode!=='server'||!me){siteSyncUsers();return;}
  try{
    const fl=await SiteAPI.friendList();
    siteState.friends=fl.friends||[];
    const legacy=friendAccounts().filter(a=>a&&a!==me);
    if(legacy.length){
      writeLocal(FRIEND_KEY,[]);
      SiteAPI.friendMigrate(legacy).then(r=>{
        if(!r.added)return;
        SiteAPI.friendList().then(x=>{siteState.friends=x.friends||[];siteSyncUsers();renderChats();renderFriendInboxBadge();});
      });
    }
  }catch(e){}
  try{ siteState.inbox=await SiteAPI.friendInbox(); }catch(e){}
  siteSyncUsers();
}
function renderFriendInboxBadge(){
  const b=document.getElementById('chatFriendInboxBtn');if(!b)return;
  const n=((siteState.inbox&&siteState.inbox.incoming)||[]).length;
  b.textContent='好友申请'+(n?' ('+n+')':'');
  b.classList.toggle('has-pending',n>0);
}""",
'SiteAPI 好友方法')

# ---------- 3. refresh 成功后拉好友 ----------
rep(
"""        siteSyncUsers();
        return siteState;
      }catch(e){lastErr=String((e&&e.message)||e||'连接失败');}""",
"""        await refreshFriends();
        renderFriendInboxBadge();
        return siteState;
      }catch(e){lastErr=String((e&&e.message)||e||'连接失败');}""",
'refresh 拉好友')

# ---------- 4. siteSyncUsers 改为只列真实好友 ----------
rep(
"""  const list=siteState.mode==='server'?siteState.users.filter(u=>{
    const a=String((u&&(u.account||u.phone))||'');return a&&a!==me;
  }).map(u=>{
    const account=String(u.account||u.phone);
    return {id:'srv-'+siteHash(account),name:String(u.name||('用户 '+account.slice(-4))).slice(0,20),
      initial:'真',tags:[],bio:'同频用户',demo:false,srv:true,friend:friends.indexOf(account)>=0,account:account,
      unread:0,updated:Number(u.lastSeen)||Date.now(),messages:[]};
  }):[];""",
"""  const list=siteState.mode==='server'?(siteState.friends||[]).filter(u=>{
    const a=String((u&&u.account)||'');return a&&a!==me;
  }).map(u=>{
    const account=String(u.account);
    const label=String(u.name||account.split('@')[0]).slice(0,20);
    return {id:'srv-'+siteHash(account),name:label,
      initial:'好',tags:[],bio:'同频好友',demo:false,srv:true,friend:true,account:account,
      unread:0,updated:Number(u.since)||Date.now(),messages:[]};
  }):[];""",
'siteSyncUsers 只列好友')

# ---------- 5. addFriend 改为发申请 ----------
rep(
"""async function addFriend(e){
  e.preventDefault();
  const acc=document.getElementById('fdAccount').value.trim().toLowerCase();
  const name=document.getElementById('fdName').value.trim(),fb=document.getElementById('fdFeedback');
  const emailOk=/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(acc),phoneOk=/^1\\d{10}$/.test(acc);
  if(!emailOk&&!phoneOk){fb.textContent='请输入有效的邮箱或 11 位手机号。';return;}
  const me=siteMe();if(!me){fb.textContent='请先登录自己的账号。';return;}
  if(acc===me){fb.textContent='不能把自己加为好友。';return;}
  fb.textContent='正在添加…';
  try{
    const r=await SiteAPI.addUser(acc,name);
    if(!r.ok){fb.textContent='添加失败，请稍后重试。';return;}
    friendMark(acc,true);
    await SiteAPI.refresh();
    closeChatDialogs();
    const c=chatState.conversations.find(x=>x.srv&&x.account===acc);
    if(c)openChat(c.id);else renderChats();
    toast('好友已添加，可以开始聊天了');
  }catch(err){fb.textContent='添加失败：'+String((err&&err.message)||err);}
}""",
"""async function addFriend(e){
  e.preventDefault();
  const acc=document.getElementById('fdAccount').value.trim().toLowerCase();
  const name=document.getElementById('fdName').value.trim();
  const noteEl=document.getElementById('fdNote');
  const note=noteEl?noteEl.value.trim():'';
  const fb=document.getElementById('fdFeedback');
  const emailOk=/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(acc),phoneOk=/^1\\d{10}$/.test(acc);
  if(!emailOk&&!phoneOk){fb.textContent='请输入有效的邮箱或 11 位手机号。';return;}
  const me=siteMe();if(!me){fb.textContent='请先登录自己的账号。';return;}
  if(acc===me){fb.textContent='不能把自己加为好友。';return;}
  fb.textContent='正在发送申请…';
  try{
    const r=await SiteAPI.friendRequest(acc,name,note);
    if(!r.ok){fb.textContent=r.error||'发送失败，请稍后重试。';return;}
    await SiteAPI.refresh();
    closeChatDialogs();
    toast(r.already?'申请已发出，等待对方同意':'好友申请已发出，对方同意后你们就能聊天了');
    renderChats();
  }catch(err){fb.textContent='发送失败：'+String((err&&err.message)||err);}
}
function openFriendInbox(){
  if(siteState.mode!=='server'||!siteMe()){toast('请先登录，再查看好友申请');return;}
  showChatDialog('friendInboxMask');
  renderFriendInbox();
}
function renderFriendInbox(){
  const box=document.getElementById('friendInboxBody');if(!box)return;
  const ib=siteState.inbox||{incoming:[],outgoing:[]};
  let out='';
  if(ib.incoming.length){
    out+='<p class="sq-form-note">收到的申请 · '+ib.incoming.length+' 条</p>';
    ib.incoming.forEach(r=>{
      const who=sqEscape(r.name||r.from);
      const note=r.note?'<p style="color:#8b7b66;font-size:13px;margin:6px 0">'+sqEscape(r.note)+'</p>':'';
      out+='<div style="border:1px solid #e7ded2;border-radius:14px;padding:12px 14px;margin:10px 0;background:#fffdf9">'
        +'<div style="font-weight:700">'+who+'</div>'+note
        +'<div style="display:flex;gap:8px;margin-top:8px">'
        +'<button class="sq-submit" type="button" style="flex:1" onclick="handleFriendRequest(\\''+sqEscape(r.id)+'\\',true)">同意</button>'
        +'<button class="sq-submit" type="button" style="flex:1;background:#f2ece2;color:#5c4d3c" onclick="handleFriendRequest(\\''+sqEscape(r.id)+'\\',false)">忽略</button>'
        +'</div></div>';
    });
  }
  if(ib.outgoing.length){
    out+='<p class="sq-form-note">我发出的申请 · '+ib.outgoing.length+' 条（等待对方同意）</p>';
    ib.outgoing.forEach(r=>{
      out+='<div style="border:1px solid #eee;border-radius:12px;padding:10px 14px;margin:8px 0;color:#8b7b66">'
        +sqEscape(r.name||r.to)+' · 等待中</div>';
    });
  }
  if(!ib.incoming.length&&!ib.outgoing.length)out='<p class="sq-form-note">还没有好友申请。点下方按钮添加好友吧。</p>';
  box.innerHTML=out;
}
async function handleFriendRequest(id,accept){
  toast(accept?'正在同意…':'正在处理…');
  const r=await SiteAPI.friendHandle(id,accept);
  if(!r.ok){toast(r.error||'操作失败');return;}
  await SiteAPI.refresh();
  renderFriendInboxBadge();
  const mask=document.getElementById('friendInboxMask');
  if(mask&&mask.classList.contains('show'))renderFriendInbox();
  toast(accept?'已同意，对方已出现在你的私信里':'已忽略该申请');
  if(accept)closeChatDialogs();
}""",
'addFriend 改申请')

# ---------- 6. closeChatDialogs 包含新弹窗 ----------
rep(
"document.querySelectorAll('#chatNewMask,#chatFriendMask,#chatInviteMask,#chatAIMask,#chatProfileMask')",
"document.querySelectorAll('#chatNewMask,#chatFriendMask,#friendInboxMask,#chatInviteMask,#chatAIMask,#chatProfileMask')",
'closeChatDialogs 新弹窗')

# ---------- 7. sendChatMessage 加好友校验 ----------
rep(
""" if(!text||!c)return;
 const ok=chatMutate(()=>{c.messages.push({id:chatId(),from:'me',type:'text',text,created:Date.now()});c.updated=Date.now();});""",
""" if(!text||!c)return;
 if(c.srv&&siteState.mode==='server'&&!c.friend){toast('对方还不是你的好友，等好友申请通过后再聊天');return;}
 const ok=chatMutate(()=>{c.messages.push({id:chatId(),from:'me',type:'text',text,created:Date.now()});c.updated=Date.now();});""",
'发消息好友校验')

# ---------- 8. 文案：syncSiteUI ----------
rep(
"if(cd&&on)cd.innerHTML='标「好友」的是你添加的好友，标「真实用户」的是同频用户；示例内容仅供体验，不会发送给对方。';",
"if(cd&&on)cd.innerHTML='这里只显示你的好友。想认识新搭子，点右上角菜单「＋ 添加好友」发出申请，对方同意后就会出现在这里。';",
'syncSiteUI 文案')

# ---------- 9. 文案：renderChats ----------
rep(
"""  document.getElementById('chatNote').textContent='给好友发的消息会保存在你们的会话里。请勿在消息中透露敏感个人信息。';""",
"""  document.getElementById('chatNote').textContent='给好友发的消息会保存到你们的会话里，对方登录即可看到。请勿透露敏感个人信息。';""",
'renderChats 文案')

rep(
"""  : '你新建的会话和消息会保存在这个设备。';""",
"""  : '这里只显示你的同频好友。';""",
'renderChats 示例文案')

# ---------- 10. 好友弹窗：加附言 + 改按钮/说明 ----------
rep(
"""        <label for="fdName">备注称呼（选填）</label>
        <input id="fdName" maxlength="20" placeholder="例如：一起看展的小明">
        <div class="ai-feedback" id="fdFeedback"></div>
        <button class="sq-submit" type="submit">添加好友 ↗</button>
        <p class="sq-form-note">添加后对方会出现在私信列表。请先登录自己的账号，请勿填写敏感信息。</p>""",
"""        <label for="fdName">备注称呼（选填）</label>
        <input id="fdName" maxlength="20" placeholder="例如：一起看展的小明">
        <label for="fdNote">申请附言（选填）</label>
        <input id="fdNote" maxlength="80" placeholder="例如：看到你发的漫展邀约，想认识一下">
        <div class="ai-feedback" id="fdFeedback"></div>
        <button class="sq-submit" type="submit">发送好友申请 ↗</button>
        <p class="sq-form-note">申请发出后，对方登录就能看到；对方同意后你们才能互相发消息。</p>""",
'好友弹窗字段')

# ---------- 11. 新增好友申请收件箱弹窗（插在好友弹窗之后） ----------
rep(
"""  <div class="mask" id="chatInviteMask" onclick="if(event.target===this)closeChatDialogs()">""",
"""  <div class="mask" id="friendInboxMask" onclick="if(event.target===this)closeChatDialogs()">
    <section class="sq-dialog ai-form" role="dialog" aria-modal="true" aria-labelledby="friendInboxTitle">
      <div class="sq-dialog-header"><h2 id="friendInboxTitle">好友申请</h2><button class="sq-close" type="button" aria-label="关闭" onclick="closeChatDialogs()">×</button></div>
      <div id="friendInboxBody"></div>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px">
        <button class="sq-submit" type="button" onclick="closeChatDialogs();openAddFriend()">＋ 添加好友</button>
      </div>
    </section>
  </div>

  <div class="mask" id="chatInviteMask" onclick="if(event.target===this)closeChatDialogs()">""",
'收件箱弹窗')

# ---------- 12. 聊天工具条加入口按钮 ----------
rep(
"""      <div class="chat-tray-row">
        <button type="button" onclick="openAddFriend()">＋ 添加好友</button>""",
"""      <div class="chat-tray-row">
        <button type="button" id="chatFriendInboxBtn" onclick="openFriendInbox()">好友申请</button>
        <button type="button" onclick="openAddFriend()">＋ 添加好友</button>""",
'工具条入口')

# ---------- 13. 入口按钮"有申请"样式 ----------
rep(
""".chat-tray-row button{""",
""".chat-tray-row button.has-pending{border-color:#F97068;color:#e0524a;font-weight:700}
.chat-tray-row button{""",
'入口高亮样式')

io.open(P, 'w', encoding='utf-8').write(h)
print('\n全部替换完成，最终字节:', len(h.encode('utf-8')))

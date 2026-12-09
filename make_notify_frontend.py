# -*- coding: utf-8 -*-
"""用户版页面：未读角标 / 新消息横幅 / 定时刷新 / 会话实时更新。"""
import io, os, shutil, sys

ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/'
SRC = ROOT + '用户版页面.html'
BAK = ROOT + '用户版页面_bak_before_notify.html'

s = io.open(SRC, encoding='utf-8').read()
if 'SF_NOTIFY_2026' in s:
    print('ALREADY PATCHED'); sys.exit(0)
shutil.copyfile(SRC, BAK)

def rep(old, new, tag):
    global s
    if old not in s: raise SystemExit('MISS: ' + tag)
    if s.count(old) != 1: raise SystemExit('DUP: %s (%d)' % (tag, s.count(old)))
    s = s.replace(old, new, 1)
    print('OK  ', tag)

# ---------- 1) 样式 ----------
rep('</style>', """/* ===== 新消息提醒 · 未读角标 (SF_NOTIFY_2026) ===== */
.sf-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 5px;border-radius:999px;background:#FC635A;color:#fff;font-size:11px;font-weight:800;line-height:18px;text-align:center;box-shadow:0 2px 8px rgba(252,99,90,.45);pointer-events:none;z-index:12}
.sf-notice{position:fixed;left:50%;top:14px;transform:translateX(-50%) translateY(-140%);z-index:99999;max-width:min(92vw,430px);display:flex;align-items:center;gap:11px;background:#fff;border:1px solid #EFE2F3;border-radius:16px;padding:11px 16px;box-shadow:0 14px 38px rgba(60,40,20,.18);cursor:pointer;transition:transform .32s ease,opacity .32s ease;opacity:0;color:#24211F;font-size:13px;font-weight:700}
.sf-notice.show{transform:translateX(-50%) translateY(0);opacity:1}
.sf-n-dot{width:9px;height:9px;border-radius:50%;background:#FC635A;flex:none;box-shadow:0 0 0 4px rgba(252,99,90,.14)}
.sf-notice small{display:block;font-weight:400;color:#8C7A67;font-size:11px;margin-top:2px;max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:600px){.sf-notice{top:8px;max-width:94vw;padding:10px 13px}.sf-notice small{max-width:230px}}
</style>""", 'css')

# ---------- 2) SiteAPI 增加未读 / 已读 / 收款状态 ----------
rep("""    return {ok:!!(d&&d.ok),added:(d&&d.added)||0};
  }
};""",
"""    return {ok:!!(d&&d.ok),added:(d&&d.added)||0};
  },
  async unread(){
    const me=siteMe(); if(!me) return {total:0,per:{},lastText:{},inbox:0,latest:null};
    const d=await siteReq('/api/chat/unread?me='+encodeURIComponent(me));
    return {total:Number(d&&d.total)||0, per:(d&&d.per)||{}, lastText:(d&&d.lastText)||{},
      inbox:Number(d&&d.inbox)||0, latest:(d&&d.latest)||null};
  },
  async chatRead(other){
    const me=siteMe(); if(!me||!other) return {ok:false};
    const d=await siteReq('/api/chat/read',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({me,other})});
    return {ok:!!(d&&d.ok)};
  }
};""", 'SiteAPI')

# ---------- 3) 会话列表带上真实未读数与最新预览 ----------
rep("""    return {id:'srv-'+siteHash(account),name:label,
      initial:'好',tags:[],bio:'同频好友',demo:false,srv:true,friend:true,account:account,
      unread:0,updated:Number(u.since)||Date.now(),messages:[]};""",
"""    const ur=(siteState.unread&&siteState.unread.per)||{},
          lt=(siteState.unread&&siteState.unread.lastText)||{},
          n=Number(ur[account])||0, last=lt[account];
    return {id:'srv-'+siteHash(account),name:label,
      initial:'好',tags:[],bio:'同频好友',demo:false,srv:true,friend:true,account:account,
      unread:n,srvPreview:last?last.text:'',updated:(last&&last.time)||Number(u.since)||Date.now(),messages:[]};""",
    'siteSyncUsers')

# ---------- 4) 会话预览：未拉消息时也能看到最新一条 ----------
rep(" if(!last)return '还没有消息，发一句招呼或者发起一次邀约吧。';",
    " if(!last)return c.srvPreview||'还没有消息，发一句招呼或者发起一次邀约吧。';", 'chatPreview')

# ---------- 5) 打开会话即已读，并立刻清角标 ----------
rep(""" if(c.unread)chatMutate(()=>{c.unread=0;});
 closeAll();""",
""" const hadUnread=c.unread||0;
 if(c.unread)chatMutate(()=>{c.unread=0;});
 if(c.srv&&c.account){
   if(typeof siteState!=='undefined'&&siteState.unread){
     if(siteState.unread.per)siteState.unread.per[c.account]=0;
     siteState.unread.total=Math.max(0,Number(siteState.unread.total||0)-hadUnread);
   }
   if(typeof SiteAPI!=='undefined')SiteAPI.chatRead(c.account).catch(()=>{});
   if(window.renderGlobalBadge)window.renderGlobalBadge();
 }
 closeAll();""", 'openChat read')

# ---------- 6) refreshFriends 顺带拉未读 ----------
rep("""  try{ siteState.inbox=await SiteAPI.friendInbox(); }catch(e){}
  siteSyncUsers();
}""",
"""  try{ siteState.inbox=await SiteAPI.friendInbox(); }catch(e){}
  try{ siteState.unread=await SiteAPI.unread(); }catch(e){}
  siteSyncUsers();
  if(window.renderGlobalBadge)window.renderGlobalBadge();
}""", 'refreshFriends unread')

# ---------- 7) 体验模式文案：说清填完密钥就自动变真付款 ----------
rep("体验模式不校验是否真的付款，解锁仅在当前设备生效；正式收款开通后会自动切换为支付宝付款。",
    "体验模式不校验是否真的付款，解锁仅在当前设备生效；在管理页填好收款密钥后，这里会自动变成真正的支付宝付款。",
    'demo tip')

# ---------- 8) 提醒逻辑主体 ----------
JS = r"""
<script>
/* ===== SF_NOTIFY_2026 · 消息提醒与未读 ===== */
(function(){
  var baseTitle=document.title, lastMe='', started=false, busy=false;
  function ensure(){
    if(typeof siteState==='undefined')return false;
    if(!siteState.unread)siteState.unread={total:0,per:{},lastText:{},inbox:0,latest:null};
    return true;
  }
  function escNode(tag,txt){var e=document.createElement(tag);e.textContent=String(txt==null?'':txt);return e;}
  window.sfShowNotice=function(title,sub,onClick){
    var el=document.getElementById('sfNotice');
    if(!el){el=document.createElement('div');el.id='sfNotice';el.className='sf-notice';document.body.appendChild(el);}
    el.innerHTML='';
    var box=document.createElement('div');
    box.appendChild(escNode('b',title));
    if(sub)box.appendChild(escNode('small',sub));
    el.appendChild(escNode('span','')).className='sf-n-dot';
    el.appendChild(box);
    el.onclick=function(){el.classList.remove('show');if(onClick)onClick();};
    requestAnimationFrame(function(){el.classList.add('show');});
    clearTimeout(el._t);el._t=setTimeout(function(){el.classList.remove('show');},4600);
  };
  window.renderGlobalBadge=function(){
    if(!ensure())return;
    var total=Number(siteState.unread.total)||0, inbox=Number(siteState.unread.inbox)||0, n=total+inbox;
    try{
      document.querySelectorAll('[aria-label="私信"],[data-view="chats"]').forEach(function(b){
        if(getComputedStyle(b).position==='static')b.style.position='relative';
        var sp=b.querySelector('.sf-badge');
        if(!sp){sp=document.createElement('span');sp.className='sf-badge';sp.setAttribute('aria-label','未读消息');b.appendChild(sp);}
        sp.textContent=n>99?'99+':String(n);
        sp.style.display=n?'':'none';
      });
    }catch(e){}
    var fb=document.getElementById('chatFriendInboxBtn');
    if(fb){fb.textContent='好友申请'+(inbox?' ('+inbox+')':'');fb.classList.toggle('has-pending',inbox>0);}
    try{document.title=(n?'('+n+') ':'')+baseTitle;}catch(e){}
  };
  function applyUnread(r){
    try{
      (chatState.conversations||[]).forEach(function(c){
        if(!c||!c.srv)return;
        var a=c.account,n=Number(r.per&&r.per[a])||0,last=r.lastText&&r.lastText[a];
        c.unread=n;
        if(last){c.srvPreview=last.text;c.updated=Number(last.time)||c.updated;}
      });
      if(document.body.classList.contains('chat-mode'))renderChats();
    }catch(e){}
  }
  async function poll(){
    if(busy||document.hidden||!window.accountState||!accountState())return;
    var me=accountState().account||'';
    if(typeof siteState==='undefined'||siteState.mode!=='server')return;
    if(me!==lastMe){lastMe=me;started=false;}
    busy=true;
    try{
      var r=await SiteAPI.unread();
      if(!ensure()){busy=false;return;}
      var prevT=Number(siteState.unread.total)||0, prevI=Number(siteState.unread.inbox)||0;
      siteState.unread=r;
      if(started){
        if(r.total>prevT){
          var who=(r.latest&&r.latest.from)||'', txt=(r.latest&&r.latest.text)||'';
          window.sfShowNotice('收到 '+(r.total-prevT)+' 条新消息',(who?who.split('@')[0]+'：':'')+txt,function(){
            try{openChats();}catch(e){}
          });
        }else if(r.inbox>prevI){
          window.sfShowNotice('有新的好友申请','同意之后就可以聊天啦',function(){
            try{openChats();setTimeout(function(){openFriendInbox();},160);}catch(e){}
          });
        }
      }
      started=true;
      applyUnread(r);
      try{renderFriendInboxBadge();}catch(e){}
      window.renderGlobalBadge();
      // 正打开某个会话时，把对方刚发的消息直接刷出来（同时服务端标记已读）
      if(document.body.classList.contains('chat-detail-mode')){
        try{var c=chatGet(activeChatId);if(c&&c.srv)siteLoadChat(c);}catch(e){}
      }
    }catch(e){}finally{busy=false;}
  }
  window.sfPollUnread=poll;
  setTimeout(poll,1300);
  setInterval(poll,8000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)poll();});
  window.addEventListener('focus',poll);
  try{window.renderGlobalBadge();}catch(e){}
})();
</script>
"""
rep('</body>', JS + '</body>', 'notify js')

io.open(SRC, 'w', encoding='utf-8', newline='\n').write(s)
print('WROTE', SRC, len(s))

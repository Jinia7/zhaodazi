# -*- coding: utf-8 -*-
"""姓名动态化 + 头像点击登录 + 进入页面先弹邮箱登录。"""
import io, sys

P = '用户版页面.html'
with io.open(P, 'r', encoding='utf-8') as f:
    html = f.read()

REPS = []
def rep(old, new, label, count=1):
    REPS.append((old, new, label, count))

# ---------- 1. 顶部问候与头像 ----------
rep('''      <button class="avatar" onclick="openProfile()" aria-label="个人主页">
        <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&h=120&fit=crop&q=80" alt="" onerror="this.style.display='none'">
      </button>
      <div class="greet"><b>Hello, 郝康含</b><span>Today 28 Nov. · 天津</span></div>''',
    '''      <button class="avatar" id="topAvatarBtn" onclick="avatarClick()" aria-label="点击头像登录">
        <span id="topAvatarInitial" style="display:none;font-size:17px;font-weight:800;color:#6B4FD8">登</span>
        <img src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&h=120&fit=crop&q=80" alt="" onerror="this.style.display='none'">
      </button>
      <div class="greet"><b id="greetName">点击头像登录</b><span id="greetSub">天津</span></div>''', '顶栏头像与问候')

# ---------- 2. 我的页头像与姓名 ----------
rep('''        <div class="pf-avatar" aria-label="头像"><img id="pfAvatarImg" alt="" onerror="this.style.display='none';document.getElementById('pfAvatarInitial').style.display='';"><span id="pfAvatarInitial">郝</span></div>
        <div><div class="pf-name" id="pfNameText">郝康含</div><div class="pf-place" id="pfPlaceText">天津 · 同频找搭子</div></div>''',
    '''        <div class="pf-avatar" id="pfAvatarBox" role="button" tabindex="0" aria-label="点击头像登录" onclick="avatarClick()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();avatarClick();}" ><img id="pfAvatarImg" alt="" onerror="this.style.display='none';document.getElementById('pfAvatarInitial').style.display='';"><span id="pfAvatarInitial">登</span></div>
        <div><div class="pf-name" id="pfNameText">点击头像登录</div><div class="pf-place" id="pfPlaceText">登录后解锁你的同频搭子</div></div>''', '我的页头像姓名')

# ---------- 3. 登录面板：关闭按钮 + 先逛逛 ----------
rep('<div class="pf-sheet-head"><h3 id="acctTitle">账号设置</h3><button class="pf-sheet-close" type="button" aria-label="关闭" onclick="closeAll()">×</button></div>',
    '<div class="pf-sheet-head"><h3 id="acctTitle">账号设置</h3><button class="pf-sheet-close" type="button" aria-label="关闭" onclick="accountClose()">×</button></div>', '登录面板关闭按钮')
rep('''        <p class="pf-note" id="acctFormNote"></p>
      </form>''',
    '''        <p class="pf-note" id="acctFormNote"></p>
        <button type="button" id="acctSkipBtn" hidden onclick="skipAccountWelcome()" style="width:100%;border:0;background:none;color:#8A8693;font-size:12px;padding:12px 4px 2px;cursor:pointer">先逛逛，稍后再登录 ↗</button>
      </form>''', '先逛逛按钮')

# ---------- 4. 编辑资料占位符 ----------
rep('<label for="meName">显示名称</label><input id="meName" maxlength="20" required placeholder="例如：郝康含">',
    '<label for="meName">显示名称</label><input id="meName" maxlength="20" required placeholder="例如：小同">', '资料占位符')

# ---------- 5. 默认资料不再写死姓名 ----------
rep("const ME_DEFAULT={name:'郝康含',city:'天津',bio:'',avatar:''};",
    "const ME_DEFAULT={name:'',city:'天津',bio:'',avatar:''};\nlet pendingInterests=false,accountWelcome=false;   // 首次登录引导 / 兴趣引导排队", '默认资料')
rep("function meData(){const v=readLocal(ME_KEY,null);return (v&&typeof v==='object')?Object.assign({},ME_DEFAULT,v):Object.assign({},ME_DEFAULT);}",
    """function meData(){
  const v=readLocal(ME_KEY,null);
  const d=(v&&typeof v==='object')?Object.assign({},ME_DEFAULT,v):Object.assign({},ME_DEFAULT);
  if(d.name==='郝康含')d.name='';   // 迁移旧版本写死的姓名
  return d;
}
/* 当前显示名：已登录优先用自己填的昵称，否则用登录邮箱前缀；未登录提示点头像 */
function displayName(){
  const s=accountState();
  if(!s)return '点击头像登录';
  const me=readLocal(ME_KEY,null);
  if(me&&typeof me.name==='string'&&me.name&&me.name!=='郝康含'&&me.name!=='点击头像登录')return me.name;
  const prefix=String(s.account||'').split('@')[0]||'同频用户';
  return prefix.length>12?prefix.slice(0,10)+'…':prefix;
}
function avatarClick(){
  if(accountState())openProfile();else openAccount(true);
}
function accountClose(){
  if(accountWelcome)finishWelcome();else closeAll();
}
function skipAccountWelcome(){finishWelcome();}
function finishWelcome(){
  accountWelcome=false;
  const skip=document.getElementById('acctSkipBtn');if(skip)skip.hidden=true;
  closeAll();
  if(pendingInterests){pendingInterests=false;openInterests(false);}
}""", '显示名与引导控制函数')

# ---------- 6. renderProfile 使用动态姓名 ----------
rep('''function renderProfile(){
  const me=meData(),want=wantList();
  setText('pfNameText',me.name||'我');
  setText('pfPlaceText',(me.city||'未填写城市')+' · 同频找搭子');''',
    '''function renderProfile(){
  const me=meData(),want=wantList(),name=displayName();
  setText('pfNameText',name);
  setText('pfPlaceText',accountState()?((me.city||'未填写城市')+' · 同频找搭子'):'登录后解锁你的同频搭子');''', 'renderProfile 姓名')
rep("else{img.removeAttribute('src');img.style.display='none';ini.style.display='';ini.textContent=(me.name||'我').slice(0,1);}",
    "else{img.removeAttribute('src');img.style.display='none';ini.style.display='';ini.textContent=name.slice(0,1);}", '头像首字')

# ---------- 7. 顶栏问候同步 ----------
rep('''function syncAccountEntry(){
  const s=accountState();
  const el=document.getElementById('pfAccountSub');''',
    '''function syncAccountEntry(){
  const s=accountState(),name=displayName();
  setText('greetName',s?('Hello, '+name):'点击头像登录');
  setText('greetSub',meData().city||'天津');
  const topBtn=document.getElementById('topAvatarBtn'),topImg=topBtn?topBtn.querySelector('img'):null;
  if(topBtn)topBtn.setAttribute('aria-label',s?'个人主页':'点击头像登录');
  if(topImg&&!s)topImg.style.display='none';
  const topIni=document.getElementById('topAvatarInitial');
  if(topIni){topIni.style.display=s?'none':'';topIni.textContent=s?'':name.slice(0,1);}
  const pfBox=document.getElementById('pfAvatarBox');
  if(pfBox)pfBox.setAttribute('aria-label',s?'个人资料':'点击头像登录');
  const el=document.getElementById('pfAccountSub');''', '顶栏问候同步')

# ---------- 8. 欢迎模式文案 ----------
rep("  setText('siteNote','登录后可以发私信、添加好友，也能在广场发布邀约。验证码会发到你的邮箱，5 分钟内有效。');",
    "  setText('siteNote',accountWelcome?'欢迎来到同频！用 QQ 邮箱收个验证码就能登录，登录后可以和搭子私信、加好友。':'登录后可以发私信、添加好友，也能在广场发布邀约。验证码会发到你的邮箱，5 分钟内有效。');", '欢迎文案')

# ---------- 9. openAccount 支持欢迎模式 ----------
rep('''function openAccount(){
  closeAll();
  const cfg=accountCfg(),s=accountState();
  document.getElementById('acctEmail').value=s?s.account:(cfg.lastEmail||'');
  document.getElementById('acctCode').value='';
  accountFeedback('acctFeedback','','');
  renderAccount();
  document.getElementById('accountMask').classList.add('show');
}''', '''function openAccount(welcome){
  closeAll();
  accountWelcome=!!welcome;
  const cfg=accountCfg(),s=accountState();
  document.getElementById('acctEmail').value=s?s.account:(cfg.lastEmail||'');
  document.getElementById('acctCode').value='';
  accountFeedback('acctFeedback','','');
  renderAccount();
  const skip=document.getElementById('acctSkipBtn');if(skip)skip.hidden=!accountWelcome;
  document.getElementById('accountMask').classList.add('show');
}''', 'openAccount 欢迎模式')

# ---------- 10. 登录成功后收尾 ----------
rep('''  renderAccount();renderProfile();
  toast(up.ok?'登录成功，欢迎来到同频':'登录成功');
}''', '''  renderAccount();renderProfile();
  toast(up.ok?'登录成功，欢迎来到同频':'登录成功');
  finishWelcome();
}''', '登录成功收尾')

# ---------- 11. 兴趣引导改为排队 ----------
rep('''function initInterests(){
 const saved=loadInterests();
 applyInterests(saved===null?[]:saved);
 if(saved===null)openInterests(false);
}''', '''function initInterests(){
 const saved=loadInterests();
 applyInterests(saved===null?[]:saved);
 pendingInterests=(saved===null);   // 等登录面板关闭后再弹，避免盖住登录
}''', '兴趣引导排队')

rep('''initSite();
</script>''', '''initSite();
/* 进入页面先弹邮箱登录：已登录则直接进入兴趣引导 */
if(!accountState())openAccount(true);
else finishWelcome();
</script>''', '启动先弹登录')

errors = []
for old, new, label, expect in REPS:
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

with io.open(P, 'w', encoding='utf-8') as f:
    f.write(html)

print('完成：%d 字节' % len(html.encode('utf-8')))
for term in ['郝康含', '>郝<', "'郝'", '服务器', '数据库', '后端', '演示', '接口']:
    print('  残留 %-8s : %d' % (term, html.count(term)))

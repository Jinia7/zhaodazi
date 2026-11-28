from pathlib import Path
import re
base=Path(r'C:\Users\Lenovo\WorkBuddy\2026-11-27-19-39-49\outputs')
p=base/'兴趣搭子APP_首页UI.html'
s=p.read_text(encoding='utf-8')
assert 'id="squareView"' not in s, 'Square already exists; do not apply twice'
css='''
/* ===== 广场：参考图米白底 + 五色纵向卡片 ===== */
#squareView{display:none}
body.square-mode{background:#F9F5EF}
body.square-mode #homeView,body.square-mode #profileView{display:none}
body.square-mode #squareView{display:block}
body.square-mode .topbar{background:rgba(249,245,239,.96);border-bottom:1px solid #E9E3D9}
body.square-mode .greet b{font-size:18px}
.sq-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:20px}
.sq-eyebrow{font-size:10px;letter-spacing:2px;color:#8A796A;font-weight:700;margin-bottom:7px}
.sq-head h1{font-size:34px;line-height:1.12;letter-spacing:-1.5px;font-weight:800}
.sq-head p{font-size:12px;color:#83796D;margin-top:10px;line-height:1.6}
.sq-write{border:0;border-radius:50%;width:48px;height:48px;background:#171717;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none}
.sq-write svg{fill:none;stroke:currentColor}
.sq-tools{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}
.sq-tabs{display:flex;gap:22px}
.sq-tabs button{position:relative;border:0;padding:9px 0 11px;color:#998D80;background:none;font-size:16px;font-weight:600;cursor:pointer}
.sq-tabs button.on{color:#191816;font-weight:800}
.sq-tabs button.on:after{content:'';position:absolute;bottom:2px;left:50%;width:18px;height:3px;transform:translateX(-50%);border-radius:4px;background:#FC635A}
.sq-order{border:0;background:none;font-size:11px;color:#817467;padding:6px;cursor:pointer}
.sq-filters{display:flex;gap:7px;overflow:auto;scrollbar-width:none;padding:2px 0 4px;margin-bottom:12px}
.sq-filters::-webkit-scrollbar{display:none}
.sq-chip{flex:none;border:1px solid #E8DFD4;background:transparent;border-radius:999px;font-size:11px;font-weight:600;padding:7px 13px;color:#87796A;cursor:pointer}
.sq-chip.on{background:#23211F;border-color:#23211F;color:#fff}
.sq-search{display:flex;align-items:center;gap:9px;border:1px solid #E8DFD4;border-radius:13px;padding:10px 12px;margin-bottom:16px}
.sq-search svg{stroke:#8E8071;fill:none;flex:none}
.sq-search input{border:0;outline:0;background:none;min-width:0;width:100%;font-size:13px;color:#24211E}
.sq-search input::placeholder{color:#A49584}
.sq-layout{display:grid;gap:24px}
.sq-feed{display:flex;flex-direction:column;gap:10px;min-width:0}
.sq-card{--sqbg:#FC635A;--sqink:#34211F;background:var(--sqbg);color:var(--sqink);border-radius:19px;padding:17px 18px;position:relative;overflow:hidden;cursor:pointer;transition:transform .15s;isolation:isolate}
.sq-card:hover{transform:translateY(-2px)}
.sq-card:focus-visible,.sq-write:focus-visible{outline:3px solid #191816;outline-offset:3px}
.sq-card-top{display:flex;align-items:center;gap:8px;position:relative;z-index:2;margin-bottom:11px}
.sq-avatar{width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.32);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;flex:none}
.sq-author{font-size:10px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:65%}
.sq-kind{margin-left:auto;font-size:9px;border:1px solid currentColor;opacity:.72;border-radius:999px;padding:3px 7px;white-space:nowrap;flex:none}
.sq-card h2{font-size:22px;letter-spacing:-.8px;line-height:1.22;font-weight:800;position:relative;z-index:2;max-width:82%;overflow-wrap:anywhere}
.sq-summary{position:relative;z-index:2;font-size:11px;line-height:1.65;opacity:.85;margin-top:8px;max-width:82%;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.sq-meta{position:relative;z-index:2;display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:9px;font-weight:500;margin-top:12px;opacity:.85}
.sq-meta span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sq-bottom{position:relative;z-index:2;display:flex;align-items:center;gap:10px;margin-top:11px;padding-top:10px;border-top:1px solid currentColor;border-color:color-mix(in srgb,currentColor 18%,transparent)}
.sq-topic{font-size:10px;font-weight:600;margin-right:auto}
.sq-action{border:0;background:transparent;color:inherit;padding:3px;display:flex;align-items:center;gap:4px;font-size:10px;cursor:pointer}
.sq-action svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.sq-action.active svg{fill:currentColor}
.sq-deco{position:absolute;right:-8px;top:40%;width:94px;height:94px;color:var(--sqink);opacity:.12;z-index:0;pointer-events:none;transform:rotate(-16deg)}
.sq-note{font-size:10px;color:#938573;line-height:1.8;margin:0 0 15px;display:flex;gap:7px;align-items:flex-start}
.sq-note:before{content:'';display:inline-block;width:5px;height:5px;border-radius:50%;background:#FC635A;flex:none;margin-top:6px}
.sq-empty{padding:42px 20px;border:1px dashed #D8CCBC;border-radius:20px;text-align:center;color:#968573;background:#F5EFE5}
.sq-empty b{display:block;color:#29241E;font-size:18px;margin:14px 0 10px}
.sq-empty p{font-size:12px;line-height:1.9}
.sq-empty button{margin-top:18px;border:0;border-radius:999px;background:#24211F;color:#fff;padding:11px 20px;cursor:pointer}
.sq-aside{display:none}
.sq-end{text-align:center;font-size:10px;color:#A18E79;margin-top:20px;letter-spacing:1px}
.sq-dialog{width:min(100%,520px);max-height:85dvh;overflow:auto;background:#F9F5EF;border-radius:22px;padding:23px;color:#24211F}
.sq-dialog-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}
.sq-dialog-header h2{font-size:23px;letter-spacing:-.7px}
.sq-close{border:0;width:32px;height:32px;display:grid;place-items:center;background:#EDE5DA;border-radius:50%;cursor:pointer;font-size:21px;color:#24211F}
.sq-dialog label{display:block;font-size:12px;font-weight:700;margin:16px 0 8px}
.sq-dialog input,.sq-dialog textarea,.sq-dialog select{width:100%;border:1px solid #DCD2C5;border-radius:11px;background:#FFFCF7;padding:12px;color:#24211F;font:inherit;font-size:14px;outline:0}
.sq-dialog textarea{height:118px;resize:vertical;line-height:1.7}
.sq-dialog :is(input,textarea,select):focus{border-color:#FC635A}
.sq-form-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.sq-submit{width:100%;background:#171717;color:#fff;border:0;border-radius:999px;padding:14px;font-weight:700;margin-top:19px;cursor:pointer}
.sq-form-note{font-size:10px;color:#8C7A67;line-height:1.8;margin-top:10px}
.sq-feedback{font-size:12px;color:#A03428;min-height:16px;margin-top:10px}
.sq-detail-body{font-size:14px;line-height:1.9;white-space:pre-wrap;overflow-wrap:anywhere;margin:18px 0}
.sq-detail-meta{font-size:11px;color:#857361;line-height:1.8}
.sq-detail-badge{display:inline-block;font-size:11px;padding:5px 10px;background:#FFCE00;border-radius:999px;margin-bottom:10px}
body.square-mode .tabbar{box-shadow:0 8px 24px rgba(68,45,19,.18)}
@media(min-width:768px){
 .sq-head{margin-bottom:26px}.sq-head h1{font-size:46px}.sq-head p{font-size:14px}
 .sq-feed{gap:14px}.sq-card{padding:24px 28px;border-radius:23px}.sq-card h2{font-size:27px}
 .sq-summary{font-size:13px}.sq-meta{font-size:11px}.sq-author{font-size:12px}.sq-kind{font-size:10px}
 .sq-avatar{width:34px;height:34px}.sq-topic,.sq-action{font-size:12px}.sq-deco{width:140px;height:140px;right:4px}
 .sq-chip{font-size:12px}.sq-tools{margin-bottom:18px}
}
@media(min-width:1100px){
 .sq-layout{grid-template-columns:minmax(0,1fr) 290px;align-items:start;gap:38px}
 .sq-aside{display:block;position:sticky;top:110px}
 .sq-aside-box{background:#EEE5D8;border-radius:22px;padding:23px;margin-bottom:16px}
 .sq-aside-box h3{font-size:19px;margin-bottom:13px;letter-spacing:-.5px}
 .sq-aside-box p{font-size:12px;color:#8A7864;line-height:1.9;margin-bottom:16px}
 .sq-aside-box button{border:0;background:#24211F;color:#fff;border-radius:999px;padding:12px 18px;cursor:pointer;width:100%}
 .sq-aside-tip{font-size:11px;line-height:2;color:#968573;padding:5px 13px}
 .sq-aside-rule{border-top:1px solid #DED3C3;padding-top:18px;margin-top:16px}
 #squareView{padding-top:34px}.sq-head h1{font-size:51px}
}
@media(prefers-reduced-motion:reduce){.sq-card{transition:none}.sq-card:hover{transform:none}}
'''
s=s.replace('</style>',css+'\n</style>')
html='''
  <!-- 广场：活动资料与用户发布的帖子分开标注，不生成虚构用户 -->
  <main class="main" id="squareView" aria-label="帖子广场">
    <div class="sq-head">
      <div><div class="sq-eyebrow">SAME FREQ / COMMUNITY</div><h1>广场<span style="color:#FC635A">.</span></h1><p>分享你的兴趣，遇见刚好同频的人。</p></div>
      <button class="sq-write" onclick="openComposer()" aria-label="发布帖子"><svg width="23" height="23" viewBox="0 0 24 24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m15 4 5 5M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15z"/></svg></button>
    </div>
    <div class="sq-layout"><section aria-label="广场动态">
      <div class="sq-tools"><div class="sq-tabs" role="group" aria-label="动态类型">
        <button class="on" data-sqtab="all" onclick="setSquareTab('all')" aria-pressed="true">全部</button>
        <button data-sqtab="posts" onclick="setSquareTab('posts')" aria-pressed="false">帖子</button>
        <button data-sqtab="saved" onclick="setSquareTab('saved')" aria-pressed="false">收藏</button>
      </div><button class="sq-order" id="sqOrder" onclick="toggleSquareOrder()">最新发布 ↓</button></div>
      <div class="sq-filters" id="sqFilters" aria-label="兴趣分类"></div>
      <div class="sq-search"><svg width="16" height="16" viewBox="0 0 24 24" stroke-width="1.7"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg><input id="sqSearch" aria-label="搜索广场帖子" placeholder="搜帖子、兴趣、地点" oninput="renderSquare()"></div>
      <p class="sq-note" id="sqNote">活动资料来自原页面，不代表用户发帖；本机帖子仅保存在当前浏览器。</p>
      <div class="sq-feed" id="sqFeed" aria-live="polite"></div><div class="sq-end" id="sqEnd">— 每一种热爱，都值得被回应 —</div>
    </section>
    <aside class="sq-aside">
      <div class="sq-aside-box"><div class="sq-eyebrow">LET'S CONNECT</div><h3>让热爱有回响</h3><p>看展、听歌、逛漫展……<br>把你的计划写下来，<br>下一次出发，不必一个人。</p><button onclick="openComposer()">＋ 发布我的第一条帖子</button></div>
      <div class="sq-aside-tip"><b style="color:#493B2C">广场小约定</b><br>真诚分享，友善交流。<br>首次见面请选择公共场所。<br>不要公开手机号、住址等隐私。<div class="sq-aside-rule">当前为独立 UI 原型<br>帖子仅存于本机，尚未连接线上社区。</div></div>
    </aside></div>
  </main>

'''
s=s.replace('  <!-- 我的页（第五个板块） -->',html+'  <!-- 我的页（第五个板块） -->')
modal='''
  <div class="mask" id="sqComposeMask" onclick="if(event.target===this)closeSquareDialogs()">
    <section class="sq-dialog" role="dialog" aria-modal="true" aria-labelledby="sqComposeTitle" tabindex="-1">
      <div class="sq-dialog-header"><h2 id="sqComposeTitle">发个帖子<span style="color:#FC635A">.</span></h2><button class="sq-close" aria-label="关闭发布" onclick="closeSquareDialogs()">×</button></div>
      <form id="sqForm" onsubmit="publishSquare(event)">
        <label for="sqTitle">标题</label><input id="sqTitle" maxlength="40" required placeholder="给你的计划起个名字，最多 40 字">
        <label for="sqContent">想分享什么？</label><textarea id="sqContent" maxlength="1000" required placeholder="说说你的计划、想找什么样的搭子……"></textarea>
        <div class="sq-form-row"><div><label for="sqCategory">兴趣分类</label><select id="sqCategory"><option>展览</option><option>演唱会</option><option>音乐会</option><option>话剧</option><option>舞剧</option><option>相声</option><option>漫展</option><option>芭蕾</option><option>其他</option></select></div><div><label for="sqPlace">地点（选填）</label><input id="sqPlace" maxlength="40" placeholder="例如：天津美术馆"></div></div>
        <div class="sq-feedback" id="sqFeedback" role="status"></div><button class="sq-submit" type="submit">发布到本机广场 ↗</button><p class="sq-form-note">当前是本机体验，不会向服务器发送。帖子保存在此浏览器，换设备后不可见。请勿填写敏感个人信息。</p>
      </form>
    </section>
  </div>
  <div class="mask" id="sqDetailMask" onclick="if(event.target===this)closeSquareDialogs()">
    <section class="sq-dialog" role="dialog" aria-modal="true" aria-labelledby="sqDetailTitle" tabindex="-1"><div class="sq-dialog-header"><span id="sqDetailType" class="sq-detail-badge"></span><button class="sq-close" aria-label="关闭帖子" onclick="closeSquareDialogs()">×</button></div><h2 id="sqDetailTitle" style="line-height:1.35;overflow-wrap:anywhere"></h2><div class="sq-detail-body" id="sqDetailBody"></div><div class="sq-detail-meta" id="sqDetailMeta"></div><p class="sq-form-note">本页未接入真实私信或报名；活动信息请以主办方最新发布为准。</p></section>
  </div>
'''
s=s.replace('  <div class="toast" id="toast"></div>',modal+'  <div class="toast" id="toast"></div>')
s=s.replace('<button class="cur" onclick="toast(\'首页 · 为你推荐\')">首页</button>','<button class="cur" data-view="home" onclick="goHome()">首页</button>')
s=s.replace('<button onclick="toast(\'广场 · 活动分类\')">广场</button>','<button data-view="square" onclick="openSquare()">广场</button>')
s=s.replace('<button onclick="openProfile()">我的</button>','<button data-view="profile" onclick="openProfile()">我的</button>')
s=s.replace('onclick="switchTab(this,\'首页\')"','onclick="goHome()"')
s=s.replace('onclick="switchTab(this,\'广场 · 活动分类\')"','onclick="openSquare()"')
s=s.replace('onclick="toast(\'发布 · 发起一个活动邀约\')"','onclick="openComposer()"')
s=s.replace('onclick="toast(\'我的邀约 · 发起活动\')"','onclick="openSquare();setSquareTab(\'posts\')"')
s=s.replace("  if(document.body.classList.contains('profile-mode')) goHome();","  if(document.body.classList.contains('profile-mode') || document.body.classList.contains('square-mode')) goHome();")
s=s.replace("function openProfile(){\n  document.body.classList.add('profile-mode');","function openProfile(){\n  closeSquareDialogs(false);\n  document.body.classList.remove('square-mode');\n  document.body.classList.add('profile-mode');\n  updateTopNav('profile');")
s=s.replace("function goHome(){\n  document.body.classList.remove('profile-mode');","function goHome(){\n  closeSquareDialogs(false);\n  document.body.classList.remove('profile-mode','square-mode');\n  updateTopNav('home');")
js=r'''
// 广场数据：无虚构用户、无虚构点赞。活动与本机用户帖子分别标注。
const SQ_KEY='samefreq_square_v1';
const SQ_COLORS=[['#FC635A','#3A2520'],['#FFCE00','#3F3115'],['#FEA000','#3D2B18'],['#3486F5','#FFFFFF'],['#CDB6E2','#382D43']];
const SQ_CATS=['全部','展览','演唱会','音乐会','话剧','舞剧','相声','漫展','芭蕾','其他'];
let sqState={posts:[],liked:[],saved:[]};
try{
 const raw=JSON.parse(localStorage.getItem(SQ_KEY)||'null');
 if(raw&&typeof raw==='object'){
  sqState.posts=Array.isArray(raw.posts)?raw.posts.filter(p=>p&&typeof p.id==='string'&&typeof p.title==='string'&&typeof p.content==='string'&&Number.isFinite(p.created)&&SQ_CATS.includes(p.cat)).slice(0,100):[];
  sqState.liked=Array.isArray(raw.liked)?raw.liked.filter(x=>typeof x==='string'):[];
  sqState.saved=Array.isArray(raw.saved)?raw.saved.filter(x=>typeof x==='string'):[];
 }
}catch(e){ /* 禁用/损坏存储时仍可看活动资料，写入时清晰提示。 */ }
let sqTab='all',sqCat='全部',sqNewest=true,sqReturnFocus=null;
const sqSeed=ACTS.map((a,i)=>({id:'activity-'+i,title:a.title,content:a.meta+'\n'+a.join+'\n发布方：'+a.user,author:a.user,cat:a.cat==='话剧舞剧'?(i===6?'话剧':'舞剧'):a.cat,place:a.meta.split(' · ').slice(1).join(' · '),meta:a.meta,created:0,isActivity:true,color:i%5}));
function sqEscape(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function sqPersist(){try{localStorage.setItem(SQ_KEY,JSON.stringify(sqState));return true;}catch(e){return false;}}
function updateTopNav(view){
 document.querySelectorAll('.navlinks button').forEach(b=>b.classList.toggle('cur',b.dataset.view===view));
 const b=document.querySelector('.greet b'),sub=document.querySelector('.greet span');
 if(!b.dataset.original){b.dataset.original=b.textContent;sub.dataset.original=sub.textContent;}
 b.textContent=view==='square'?'同频 · 广场':b.dataset.original;
 sub.textContent=view==='square'?'天津 / 找到你的同频伙伴':sub.dataset.original;
}
function openSquare(){
 closeAll();closeSquareDialogs(false);
 document.body.classList.remove('profile-mode');document.body.classList.add('square-mode');
 document.querySelectorAll('.tabbar .tab').forEach(t=>t.classList.remove('on','home-tab'));
 document.querySelector('.tabbar [aria-label="广场"]').classList.add('on');
 updateTopNav('square');renderSquare();window.scrollTo(0,0);
}
function setSquareTab(tab){sqTab=tab;renderSquare();}
function setSquareCat(cat){sqCat=cat;renderSquare();}
function toggleSquareOrder(){sqNewest=!sqNewest;renderSquare();}
function sqTime(ms){return new Date(ms).toLocaleDateString('zh-CN',{month:'2-digit',day:'2-digit'})+' 发布';}
function sqItems(){return [...sqState.posts,...sqSeed];}
function renderSquare(){
 document.querySelectorAll('[data-sqtab]').forEach(b=>{b.classList.toggle('on',b.dataset.sqtab===sqTab);b.setAttribute('aria-pressed',String(b.dataset.sqtab===sqTab));});
 const filters=document.getElementById('sqFilters');
 if(!filters.children.length){
  SQ_CATS.forEach(cat=>{const b=document.createElement('button');b.className='sq-chip';b.textContent=cat;b.onclick=()=>setSquareCat(cat);filters.appendChild(b);});
 }
 [...filters.children].forEach((b,i)=>{b.classList.toggle('on',SQ_CATS[i]===sqCat);b.setAttribute('aria-pressed',String(SQ_CATS[i]===sqCat));});
 document.getElementById('sqOrder').textContent=sqNewest?'最新发布 ↓':'最早发布 ↑';
 const kw=document.getElementById('sqSearch').value.trim().toLowerCase();
 let items=sqItems().filter(p=>(sqTab!=='posts'||!p.isActivity)&&(sqTab!=='saved'||sqState.saved.includes(p.id))&&(sqCat==='全部'||p.cat===sqCat)&&(!kw||(p.title+p.content+p.author+p.place).toLowerCase().includes(kw)));
 items.sort((a,b)=>sqNewest?b.created-a.created:a.created-b.created);
 const feed=document.getElementById('sqFeed');
 feed.innerHTML='';
 if(!items.length){
  feed.innerHTML='<div class="sq-empty"><svg width="42" height="42" viewBox="0 0 48 48" fill="none" stroke="#A08B72" stroke-width="1.5"><path d="M8 9h32v25H23L12 41v-7H8z"/><path d="M16 18h16M16 25h10"/></svg><b>'+(sqTab==='saved'?'还没有收藏':sqTab==='posts'&&!kw&&sqCat==='全部'?'第一条帖子，等你来发':'暂时没有匹配的动态')+'</b><p>'+(sqTab==='saved'?'点击卡片右下角的书签，就能留住感兴趣的内容。':'不编造用户动态。分享一个计划，让广场从你开始。')+'</p><button onclick="openComposer()">＋ 发个帖子</button></div>';
 }
 for(const p of items){
  const [bg,ink]=SQ_COLORS[p.color%5]||SQ_COLORS[0];
  const card=document.createElement('article');card.className='sq-card';card.style.setProperty('--sqbg',bg);card.style.setProperty('--sqink',ink);card.tabIndex=0;card.setAttribute('aria-label',(p.isActivity?'活动资料：':'用户帖子：')+p.title);
  card.onclick=()=>openSquareDetail(p.id);card.onkeydown=e=>{if(e.target===card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openSquareDetail(p.id);}};
  const liked=sqState.liked.includes(p.id),saved=sqState.saved.includes(p.id);
  card.innerHTML='<div class="sq-card-top"><span class="sq-avatar">'+sqEscape((p.author||'我').slice(0,1))+'</span><span class="sq-author">'+sqEscape(p.author)+'</span><span class="sq-kind">'+(p.isActivity?'活动资料':'本机帖子')+'</span></div><h2>'+sqEscape(p.title)+'</h2><p class="sq-summary">'+sqEscape(p.isActivity?p.meta:p.content)+'</p><div class="sq-meta"><span>'+(p.isActivity?sqEscape(p.join||'查看详情了解活动信息'):sqTime(p.created))+'</span><span>·</span><span>'+sqEscape(p.place||'地点待商议')+'</span></div><div class="sq-bottom"><span class="sq-topic"># '+sqEscape(p.cat)+'</span><button class="sq-action'+(liked?' active':'')+'" data-toggle="liked" aria-label="'+(liked?'取消喜欢':'喜欢')+'" aria-pressed="'+liked+'"><svg viewBox="0 0 24 24"><path d="M20.7 5.3a5 5 0 0 0-7.1 0L12 7l-1.6-1.7a5 5 0 0 0-7.1 7.1L12 21l8.7-8.6a5 5 0 0 0 0-7.1z"/></svg><span>'+(liked?'1':'喜欢')+'</span></button><button class="sq-action'+(saved?' active':'')+'" data-toggle="saved" aria-label="'+(saved?'取消收藏':'收藏')+'" aria-pressed="'+saved+'"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>'+(saved?'已收藏':'收藏')+'</span></button></div><svg class="sq-deco" viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="8"><circle cx="50" cy="50" r="32"/><path d="M50 0v100M0 50h100M15 15l70 70M15 85l70-70"/></svg>';
  card.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=e=>{e.stopPropagation();toggleSquareItem(p.id,b.dataset.toggle);});
  feed.appendChild(card);
 }
 document.getElementById('sqNote').textContent=sqTab==='posts'?'这里只显示你在当前浏览器真实发布的帖子，不填充虚构用户动态。':sqTab==='saved'?'收藏保存在当前浏览器，不与其他设备同步。':'活动资料来自原页面，不代表用户发帖；本机帖子仅保存在当前浏览器。';
 document.getElementById('sqEnd').hidden=!items.length;
}
function toggleSquareItem(id,key){
 const old=[...sqState[key]];sqState[key]=old.includes(id)?old.filter(x=>x!==id):[...old,id];
 if(!sqPersist()){sqState[key]=old;toast('浏览器未允许保存，请检查存储权限');return;}
 renderSquare();
}
function openSquareDetail(id){
 const p=sqItems().find(x=>x.id===id);if(!p)return;
 sqReturnFocus=document.activeElement;
 document.getElementById('sqDetailType').textContent=(p.isActivity?'活动资料':'本机帖子')+' / '+p.cat;
 document.getElementById('sqDetailTitle').textContent=p.title;
 document.getElementById('sqDetailBody').textContent=p.content;
 document.getElementById('sqDetailMeta').textContent=p.author+' · '+(p.isActivity?'原页面活动资料，尚未重新核验':sqTime(p.created))+(p.place?' · '+p.place:'');
 document.getElementById('sqDetailMask').classList.add('show');document.body.style.overflow='hidden';
 document.querySelector('#sqDetailMask .sq-close').focus();
}
function openComposer(){
 openSquare();sqReturnFocus=document.activeElement;
 document.getElementById('sqFeedback').textContent='';document.getElementById('sqComposeMask').classList.add('show');document.body.style.overflow='hidden';document.getElementById('sqTitle').focus();
}
function closeSquareDialogs(restore=true){
 document.querySelectorAll('#sqComposeMask,#sqDetailMask').forEach(x=>x.classList.remove('show'));document.body.style.overflow='';
 if(restore&&sqReturnFocus&&sqReturnFocus.isConnected)sqReturnFocus.focus();sqReturnFocus=null;
}
function publishSquare(e){
 e.preventDefault();
 const title=document.getElementById('sqTitle').value.trim(),content=document.getElementById('sqContent').value.trim(),cat=document.getElementById('sqCategory').value,place=document.getElementById('sqPlace').value.trim();
 const feedback=document.getElementById('sqFeedback');
 if(!title||!content){feedback.textContent='标题和正文不能只有空格。';return;}
 if(title.length>40||content.length>1000||place.length>40||!SQ_CATS.includes(cat)){feedback.textContent='内容长度或分类不正确。';return;}
 if(sqState.posts.length>=100){feedback.textContent='本机体验最多保存 100 条帖子。';return;}
 const post={id:'local-'+crypto.randomUUID(),title,content,cat,place,author:'我',created:Date.now(),isActivity:false,color:sqState.posts.length%5};
 sqState.posts.unshift(post);
 if(!sqPersist()){sqState.posts.shift();feedback.textContent='保存失败，请检查浏览器存储权限或剩余空间。内容仍保留在表单中。';return;}
 document.getElementById('sqForm').reset();closeSquareDialogs();sqTab='posts';sqCat='全部';sqNewest=true;document.getElementById('sqSearch').value='';renderSquare();window.scrollTo(0,0);toast('已发布到本机广场');
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape')closeSquareDialogs();
 if(e.key==='Tab'){
  const dialog=document.querySelector('#sqComposeMask.show .sq-dialog,#sqDetailMask.show .sq-dialog');if(!dialog)return;
  const focusable=[...dialog.querySelectorAll('button,input,textarea,select')].filter(x=>!x.disabled);
  const first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
 }
});
renderSquare();
if(location.hash==='#square')openSquare();
'''
s=s.replace('</script>',js+'\n</script>')
p.write_text(s,encoding='utf-8')
out=base/'兴趣搭子APP_广场版.html'
out.write_text(s,encoding='utf-8')
print('Updated',p,'and created',out)

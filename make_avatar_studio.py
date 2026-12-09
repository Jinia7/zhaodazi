# -*- coding: utf-8 -*-
"""给「同频」加入头像装扮：图库选照片 + 9 款头像框 + 支付宝 AI 付解锁。"""
import io

P = '用户版页面.html'
h = io.open(P, encoding='utf-8').read()
orig = h
done = []
def rep(a, b, tag, count=1):
    global h
    n = h.count(a)
    if n != count:
        raise SystemExit('FAIL[%s] count=%d expect=%d :: %s' % (tag, n, count, a[:80]))
    h = h.replace(a, b, count)
    done.append(tag)

# ---------- 1) 版本标记 ----------
rep('<!-- SF_FRIEND_REAL_2026 -->',
    '<!-- SF_FRIEND_REAL_2026 -->\n<!-- SF_AVATAR_PAY_2026 -->', 'mark')

# ---------- 2) CSS ----------
CSS = r'''
/* ===== 头像装扮 ===== */
.avs-sheet{max-height:88vh;overscroll-behavior:contain}
.avs-preview-wrap{display:flex;align-items:center;gap:16px;padding:8px 4px 18px}
.avs-preview{width:82px;height:82px;position:relative;overflow:hidden;border-radius:50%;
  background:#D9C9B6;flex:none;transition:box-shadow .25s ease}
.avs-preview img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1}
.avs-preview>span{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  font-size:32px;font-weight:800;color:#6B4FD8}
.avs-preview-txt b{display:block;font-size:16px;font-weight:800;color:#24211F;margin-bottom:4px}
.avs-preview-txt small{color:#8C7A67;font-size:12px;line-height:1.6;display:block}
.avs-actions{display:flex;gap:9px;margin-bottom:18px;flex-wrap:wrap}
.avs-btn{border:1px solid #EAE2D8;background:#fff;color:#24211F;border-radius:999px;
  padding:10px 16px;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit}
.avs-btn.primary{background:#6B4FD8;border-color:#6B4FD8;color:#fff}
.avs-btn:active{transform:scale(.97)}
.avs-sec-title{font-size:12px;font-weight:800;color:#24211F;margin:16px 0 10px;
  display:flex;align-items:center;justify-content:space-between;gap:8px}
.avs-sec-title span{font-size:11px;font-weight:600;color:#8C7A67}
.avs-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:9px}
.avs-cell{position:relative;border:1.5px solid #EFE9E0;background:#FDFBF8;border-radius:15px;
  padding:12px 5px 10px;display:flex;flex-direction:column;align-items:center;gap:5px;
  cursor:pointer;font-family:inherit;transition:.18s}
.avs-cell:hover{border-color:#C9B8E8}
.avs-cell.on{border-color:#6B4FD8;background:#F3EFFF}
.avs-cell b{font-size:11.5px;font-weight:800;color:#24211F;white-space:nowrap}
.avs-cell small{font-size:10.5px;color:#8C7A67}
.avs-cell.locked small{color:#B4792F;font-weight:800}
.avs-cell em{position:absolute;right:5px;top:4px;font-style:normal;font-size:11px;color:#E0A34A}
.avs-swatch{width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#E7D8C6,#B9A28C);
  display:block;margin:2px 0 6px}
.avs-swatch i{display:block;width:100%;height:100%;border-radius:50%}
.avf-animated{animation:avfGlow 2.8s ease-in-out infinite alternate}
@keyframes avfGlow{from{filter:brightness(1)}to{filter:brightness(1.22) saturate(1.15)}}
.avs-paybox{margin-top:16px;background:#F7F4FF;border:1px solid #E5DCFB;
  border-radius:16px;padding:16px}
.avs-paybox h4{margin:0 0 5px;font-size:14px;font-weight:800;color:#3B2A72}
.avs-paybox p{margin:0 0 12px;font-size:11.5px;color:#6F6490;line-height:1.7}
.avs-price{font-size:24px;font-weight:800;color:#6B4FD8;letter-spacing:-.5px}
.avs-pay-btn{display:block;width:100%;border:0;border-radius:999px;background:#1677FF;color:#fff;
  font-size:13px;font-weight:800;padding:13px;cursor:pointer;font-family:inherit;margin-top:10px}
.avs-pay-btn.ghost{background:#fff;color:#6B4FD8;border:1px solid #C9B8E8;margin-top:8px}
.avs-code{background:#fff;border:1px dashed #C9B8E8;border-radius:10px;padding:10px 12px;
  font-size:11.5px;color:#3B2A72;word-break:break-all;line-height:1.7;margin-bottom:8px}
.avs-foot{font-size:11px;color:#8C7A67;line-height:1.7;margin:16px 0 2px;text-align:center}
@media(max-width:420px){.avs-grid{grid-template-columns:repeat(3,1fr)}.avs-preview{width:70px;height:70px}}
'''
rep('</style>', CSS + '</style>', 'css')

# ---------- 3) 弹层 HTML ----------
PANEL = r'''
<!-- 头像装扮 -->
<div class="mask" id="avatarMask">
  <div class="pf-sheet avs-sheet">
    <div class="pf-sheet-head">
      <h3>✦ 头像装扮</h3>
      <button class="pf-sheet-close" type="button" onclick="closeAvs()" aria-label="关闭">×</button>
    </div>
    <div class="avs-preview-wrap">
      <div class="avs-preview" id="avsPreview"><img id="avsPreviewImg" alt=""><span id="avsPreviewInitial">登</span></div>
      <div class="avs-preview-txt"><b id="avsPreviewName">我的头像</b><small>从相册挑张照片，再选个喜欢的头像框<br>限定款支持作者后即可解锁 ✦</small></div>
    </div>
    <div class="avs-actions">
      <button class="avs-btn primary" type="button" onclick="document.getElementById('avsFile').click()">＋ 从相册选照片</button>
      <button class="avs-btn" type="button" onclick="resetAvatarPhoto()">恢复默认</button>
      <button class="avs-btn" type="button" onclick="closeAvs();openProfile()">编辑资料 ›</button>
    </div>
    <input type="file" id="avsFile" accept="image/*" hidden onchange="pickAvatarPhoto(this)">
    <div class="avs-sec-title">免费款 <span>点击即用</span></div>
    <div class="avs-grid" id="avsFreeGrid"></div>
    <div class="avs-sec-title">限定款 <span>支持作者后解锁</span></div>
    <div class="avs-grid" id="avsPaidGrid"></div>
    <div class="avs-paybox" id="avsPayBox" hidden></div>
    <p class="avs-foot" id="avsFoot">头像与装扮只保存在你自己的账号里，随时可以换回来。</p>
  </div>
</div>
'''
rep('</body>', PANEL + '\n</body>', 'panel')

# ---------- 4) JS 主体 ----------
JS = r'''
<script>
/* ===== 头像装扮 · 由支付宝 AI 付（Vibe Pay）解锁限定款 ===== */
const AVF_FREE=[
 {id:'plain',  name:'原味',     css:'', sw:'linear-gradient(135deg,#E7D8C6,#B9A28C)'},
 {id:'classic',name:'素白细环', css:'0 0 0 3px #FFFFFF,0 0 0 4px #E4D9C8', sw:'linear-gradient(135deg,#FFF,#E4D9C8)'},
 {id:'mint',   name:'薄荷气泡', css:'0 0 0 3px #D9F5E9,0 0 0 5px #8FD9BC', sw:'linear-gradient(135deg,#D9F5E9,#8FD9BC)'},
 {id:'peach',  name:'蜜桃奶盖', css:'0 0 0 3px #FFE7D8,0 0 0 5px #FFB894', sw:'linear-gradient(135deg,#FFE7D8,#FFB894)'}
];
const AVF_PAID=[
 {id:'aurora',name:'极光流光',price:'1.00',css:'0 0 0 3px #6B4FD8,0 0 0 5px #B39BFF,0 0 18px 4px rgba(107,79,216,.42)',sw:'linear-gradient(135deg,#6B4FD8,#B39BFF)',anim:1},
 {id:'galaxy',name:'星河碎钻',price:'2.00',css:'0 0 0 3px #1E1B3A,0 0 0 5px #8E7BFF,0 0 20px 5px rgba(142,123,255,.5)',sw:'linear-gradient(135deg,#1E1B3A,#8E7BFF)',anim:1},
 {id:'gold',  name:'鎏金细边',price:'3.00',css:'0 0 0 3px #E9C46A,0 0 0 5px #B8862F,0 0 18px 4px rgba(233,196,106,.55)',sw:'linear-gradient(135deg,#E9C46A,#B8862F)',anim:1},
 {id:'neon',  name:'霓虹脉冲',price:'2.00',css:'0 0 0 3px #FF6FA5,0 0 0 5px #5BD6FF,0 0 20px 5px rgba(255,111,165,.42)',sw:'linear-gradient(135deg,#FF6FA5,#5BD6FF)',anim:1},
 {id:'bloom', name:'花信风',  price:'1.00',css:'0 0 0 3px #FFD9E8,0 0 0 5px #F5A9C6,0 0 16px 3px rgba(245,169,198,.55)',sw:'linear-gradient(135deg,#FFD9E8,#F5A9C6)',anim:1}
];
const AVF_ALL=AVF_FREE.concat(AVF_PAID);
let avsPayCfg=null, avsPendingFrame='';
function avsAcc(){const s=accountState();return s?s.account:'';}
function avsFrameKey(){return 'tongpin_frame:'+(avsAcc()||'guest');}
function avsUnlockKey(){return 'tongpin_frames:'+(avsAcc()||'guest');}
function avsCurrent(){return readLocal(avsFrameKey(),'plain');}
function avsUnlocked(){const v=readLocal(avsUnlockKey(),[]);return Array.isArray(v)?v:[];}
function avsAddUnlock(id){const a=avsUnlocked();if(a.indexOf(id)<0){a.push(id);writeLocal(avsUnlockKey(),a);}}
function avsFrame(id){return AVF_ALL.filter(function(f){return f.id===id;})[0]||AVF_FREE[0];}
function avsIsPaid(id){return AVF_PAID.some(function(f){return f.id===id;});}
function avsCanUse(id){return !avsIsPaid(id)||avsUnlocked().indexOf(id)>=0;}
function avsApplyFrame(){
  const f=avsFrame(avsCurrent());
  ['topAvatarBtn','pfAvatarBox','avsPreview'].forEach(function(id){
    const el=document.getElementById(id);if(!el)return;
    el.style.boxShadow=f.css||'';
    el.classList.toggle('avf-animated',!!f.anim);
  });
}
function avsSyncPreview(){
  const me=meData(),img=document.getElementById('avsPreviewImg'),ini=document.getElementById('avsPreviewInitial');
  if(img&&ini){
    if(me.avatar){img.src=me.avatar;img.style.display='';ini.style.display='none';}
    else{img.removeAttribute('src');img.style.display='none';ini.style.display='';ini.textContent=displayName().slice(0,1);}
  }
  setText('avsPreviewName',displayName());
}
function openAvatarStudio(){
  if(!accountState()){openAccount(true);return;}
  closeAll();
  document.getElementById('avatarMask').classList.add('show');
  avsSyncPreview();avsApplyFrame();avsRenderGrid();avsLoadConfig();
}
function closeAvs(){document.getElementById('avatarMask').classList.remove('show');}
function avsRenderGrid(){
  const cur=avsCurrent();
  const card=function(f){
    const paid=avsIsPaid(f.id),ok=avsCanUse(f.id),on=cur===f.id;
    return '<button class="avs-cell'+(on?' on':'')+(ok?'':' locked')+'" type="button" onclick="avsChoose(\''+f.id+'\')">'
      +(paid&&!ok?'<em>✦</em>':'')
      +'<span class="avs-swatch" style="box-shadow:'+f.css+';background:'+f.sw+'"></span>'
      +'<b>'+f.name+'</b><small>'+(paid?(ok?'已解锁':'¥'+f.price):'免费')+'</small></button>';
  };
  document.getElementById('avsFreeGrid').innerHTML=AVF_FREE.map(card).join('');
  document.getElementById('avsPaidGrid').innerHTML=AVF_PAID.map(card).join('');
  const foot=document.getElementById('avsFoot');
  if(foot)foot.textContent=avsPayCfg&&avsPayCfg.configured
    ? '限定款由支付宝安全收款，付款成功后自动解锁，权益绑定你的账号。'
    : '当前为体验模式：站点还没完成收款开通，限定款可手动解锁预览，不代表已完成付款。';
}
function avsChoose(id){
  if(!avsCanUse(id)){avsOpenPay(id);return;}
  writeLocal(avsFrameKey(),id);
  avsApplyFrame();avsRenderGrid();
  toast('已换上「'+avsFrame(id).name+'」');
}
function pickAvatarPhoto(input){
  const file=input&&input.files&&input.files[0];if(!file)return;
  if(!/^image\//.test(file.type)){toast('请选择图片文件');return;}
  const reader=new FileReader();
  reader.onload=function(e){
    const im=new Image();
    im.onload=function(){
      const size=320,c=document.createElement('canvas');c.width=c.height=size;
      const ctx=c.getContext('2d'),m=Math.min(im.width,im.height);
      ctx.drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,size,size);
      const me=meData();me.avatar=c.toDataURL('image/jpeg',0.82);writeLocal(ME_KEY,me);
      renderProfile();syncAccountEntry();avsSyncPreview();toast('头像换好啦 ✦');
    };
    im.onerror=function(){toast('这张图片打不开，换一张试试');};
    im.src=e.target.result;
  };
  reader.readAsDataURL(file);
  input.value='';
}
function resetAvatarPhoto(){
  const me=meData();delete me.avatar;writeLocal(ME_KEY,me);
  renderProfile();syncAccountEntry();avsSyncPreview();toast('已恢复默认头像');
}
function avsLoadConfig(){
  fetch('/api/pay/config').then(function(r){return r.json();}).then(function(d){
    avsPayCfg=d;avsRenderGrid();
    if(!document.getElementById('avsPayBox').hidden&&avsPendingFrame)avsOpenPay(avsPendingFrame);
  }).catch(function(){});
  fetch('/api/pay/entitlements?me='+encodeURIComponent(avsAcc())).then(function(r){return r.json();}).then(function(d){
    if(!d||!d.ok||!Array.isArray(d.frames))return;
    const a=avsUnlocked();let changed=false;
    d.frames.forEach(function(x){if(a.indexOf(x)<0){a.push(x);changed=true;}});
    if(changed){writeLocal(avsUnlockKey(),a);avsApplyFrame();avsRenderGrid();}
  }).catch(function(){});
}
function avsOpenPay(id){
  avsPendingFrame=id;
  const f=avsFrame(id),box=document.getElementById('avsPayBox');
  box.hidden=false;
  const ready=avsPayCfg&&avsPayCfg.configured;
  let html='<h4>✦ '+f.name+'</h4><p>'+(ready?'一次性解锁，永久绑定当前账号。付款由支付宝收银台完成。':'站点收款尚未开通，这里提供体验入口。')+'</p>';
  if(ready){
    html+='<div class="avs-price">¥'+f.price+'</div>'
      +'<button class="avs-pay-btn" type="button" onclick="avsStartPay()">用支付宝付款 ↗</button>'
      +'<button class="avs-pay-btn ghost" type="button" onclick="document.getElementById(\'avsPayBox\').hidden=true">暂不解锁</button>';
  }else{
    html+='<div class="avs-code">支付宝吱口令：x:/M MF7716 $134<br>短链：https://codeapp.alipay.com/s/QWZjSKc98O3</div>'
      +'<button class="avs-pay-btn ghost" type="button" onclick="avsCopyCode()">复制吱口令</button>'
      +'<button class="avs-pay-btn" type="button" onclick="avsDemoUnlock()">我已支持 · 体验解锁</button>'
      +'<p style="margin:10px 0 0;font-size:10.5px;color:#9A88B8">体验模式不校验是否真的付款，解锁仅在当前设备生效；正式收款开通后会自动切换为支付宝付款。</p>';
  }
  box.innerHTML=html;
  box.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function avsCopyCode(){
  const t='https://codeapp.alipay.com/s/QWZjSKc98O3 或复制此消息打开支付宝 x:/M MF7716 $134';
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){toast('已复制，打开支付宝即可');});}
  else{toast('请长按上方文字复制');}
}
function avsDemoUnlock(){
  const id=avsPendingFrame;avsAddUnlock(id);writeLocal(avsFrameKey(),id);
  avsApplyFrame();avsRenderGrid();
  document.getElementById('avsPayBox').hidden=true;
  toast('✦ 已解锁「'+avsFrame(id).name+'」（体验模式）');
}
function avsStartPay(){
  const s=accountState();if(!s){toast('先登录再付款哦');openAccount(true);return;}
  const id=avsPendingFrame;
  fetch('/api/pay/create',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({account:s.account,sku:id})})
  .then(function(r){return r.json();}).then(function(d){
    if(!d.ok){toast(d.error||'下单没成功，稍后再试');return;}
    writeLocal('tongpin_pay_pending',{no:d.outTradeNo,sku:id,at:Date.now()});
    const host=document.createElement('div');host.id='alipayFormHost';
    host.innerHTML=d.paymentHtml;document.body.appendChild(host);
    const form=host.querySelector('form');
    if(form)form.submit();else toast('支付页面生成失败');
  }).catch(function(){toast('连接失败，稍后再试');});
}
function avsCheckPending(){
  const p=readLocal('tongpin_pay_pending',null);
  if(!p||!p.no||Date.now()-p.at>24*3600*1000)return;
  fetch('/api/pay/status?no='+encodeURIComponent(p.no)).then(function(r){return r.json();}).then(function(d){
    if(d.status==='PAID'){
      avsAddUnlock(p.sku);writeLocal(avsFrameKey(),p.sku);writeLocal('tongpin_pay_pending',null);
      avsApplyFrame();avsRenderGrid();
      document.getElementById('avsPayBox').hidden=true;
      toast('✦ 支付成功，限定头像框已解锁');
    }else if(d.status==='CLOSED'){writeLocal('tongpin_pay_pending',null);}
    else{setTimeout(avsCheckPending,3000);}
  }).catch(function(){setTimeout(avsCheckPending,4000);});
}
/* 页面就绪后：恢复头像框、同步服务端权益、补查未决订单 */
setTimeout(function(){avsApplyFrame();avsLoadConfig();avsCheckPending();},700);
</script>
'''
rep('</body>', JS + '</body>', 'js')

# ---------- 5) 点头像直接进装扮 ----------
rep("function avatarClick(){\n  if(accountState())openProfile();else openAccount(true);\n}",
    "function avatarClick(){\n  if(accountState())openAvatarStudio();else openAccount(true);\n}", 'avatarClick')

# ---------- 6) closeAll 关闭装扮层 ----------
rep("  if(am)am.classList.remove('show');\n}",
    "  if(am)am.classList.remove('show');\n  const avm=document.getElementById('avatarMask');if(avm)avm.classList.remove('show');\n}", 'closeAll')

# ---------- 7) 顶栏头像同步自定义照片 ----------
rep("  if(topImg&&!s)topImg.style.display='none';",
    "  if(topImg&&!s)topImg.style.display='none';\n"
    "  if(topImg&&s){const _me=meData();if(_me.avatar){topImg.src=_me.avatar;topImg.style.display='';}else{topImg.removeAttribute('src');topImg.style.display='none';}}", 'topAvatar')

io.open(P, 'w', encoding='utf-8').write(h)
print('OK 步骤:', ', '.join(done))
print('字节:', len(orig.encode('utf-8')), '->', len(h.encode('utf-8')))

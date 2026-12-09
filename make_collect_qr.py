# -*- coding: utf-8 -*-
"""方案B：收款码接入付款弹窗 + 管理页上传收款码 + 付款后确认解锁写到服务端。
零外部依赖，纯字符串注入，可重复执行（先还原备份再注入）。"""
import io, base64, re, os, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
SVR = os.path.join(ROOT, '管理端口发布', 'server.js')
UI  = os.path.join(ROOT, '用户版页面.html')
SVR_BAK = SVR + '.bak_before_collect'
UI_BAK  = UI  + '.bak_before_collect'

def rd(p):  return io.open(p, 'r', encoding='utf-8', newline='').read()
def wr(p,s):io.open(p, 'w', encoding='utf-8', newline='').write(s)

# 从备份还原，保证幂等
server = rd(SVR_BAK)
ui = rd(UI_BAK)

# ============================================================
# 1) 后端：公开读取收款码配置 + 管理端保存 + 确认解锁（写服务端权益）
# ============================================================
API_BLOCK = r"""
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
    return readBody(req, obj => {
      const me = normAccount(obj && (obj.account||obj.me));
      const sku = String(obj && obj.sku || '');
      if (!me || !FRAME_SKUS[sku]) return json(res,400,{ok:false,error:'参数有误'});
      const data = load();
      let ent = data.entitlements.filter(e=>e && normAccount(e.account)===me && e.sku===sku);
      if (!ent.length) {
        const no='COLLECT-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7);
        data.entitlements.push({account:me, sku:sku, outTradeNo:no, tradeNo:'', method:'collect', time:Date.now()});
        data.orders.push({outTradeNo:no, account:me, sku:sku,
          subject:'同频 · '+FRAME_SKUS[sku].name+' 头像框', amount:FRAME_SKUS[sku].price,
          status:'COLLECT_CONFIRMED', method:'collect', time:Date.now()});
        save(data);
      }
      return json(res,200,{ok:true, frames:data.entitlements
        .filter(e=>e && normAccount(e.account)===me).map(e=>e.sku)});
    });
  }
"""
anchor = "  // ===== 支付宝 AI 付 · 收款 =====\n"
assert anchor in server, '后端锚点缺失'
server = server.replace(anchor, API_BLOCK + anchor, 1)

# 管理端读取 / 保存收款码配置（插在 pay-config 管理接口之前）
ADMIN_COLLECT = r"""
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
"""
anchor2 = "  // ===== 收款设置：管理端读取 / 保存支付宝密钥，保存后立即生效，不重启、不动邮箱与密码 =====\n"
assert anchor2 in server, '管理端锚点缺失'
server = server.replace(anchor2, ADMIN_COLLECT + anchor2, 1)

# ============================================================
# 2) 管理页 HTML（base64 内嵌）：加"收款码设置"标签 + 面板 + 脚本
# ============================================================
m = re.search(r"const ADMIN_HTML = Buffer\.from\('([^']+)', 'base64'\)", server)
assert m, 'ADMIN_HTML 未找到'
admin = base64.b64decode(m.group(1)).decode('utf-8')

# 标签按钮
tab_old = """    <button data-t="pay" onclick="switchTab('pay')">收款设置</button>"""
tab_new = """    <button data-t="pay" onclick="switchTab('pay')">收款设置</button>
    <button data-t="collect" onclick="switchTab('collect')">收款码</button>"""
assert tab_old in admin, '管理页标签锚点缺失'
admin = admin.replace(tab_old, tab_new, 1)

# 面板（放在 payPanel 之后）
panel_anchor = """  </div>
</div>
<div id="toast" class="toast hide"></div>"""
collect_panel = """  </div>
  <div id="collectPanel" class="payform hide">
    <h3>✦ 我的收款码</h3>
    <p class="tip">把你的支付宝收款码图片传上来，用户点限定头像框时会看到它，扫码付款后点「我已付款」即可解锁。<br>这个方式<strong>不需要签约、不需要域名备案、今天就能用</strong>；但系统无法自动确认钱是否到账，需要你自己留意收款记录。</p>
    <div id="collectState" class="paystate off">正在读取…</div>
    <label>启用收款码（关掉则回到体验模式）</label>
    <div class="row"><label><input type="checkbox" id="colEnabled"> 启用</label></div>
    <label>收款码图片（支付宝 App → 收付款 → 收款码，截图后上传）</label>
    <input type="file" id="colQrFile" accept="image/*" onchange="colPickQr(this)" style="font-size:12px;margin-bottom:8px">
    <div id="colQrPreview" style="margin:6px 0 12px"></div>
    <label>吱口令或收款链接（可选，用户可复制去支付宝）</label>
    <input type="text" id="colCode" placeholder="例如 x:/M MF7716 $134" autocomplete="off">
    <input type="text" id="colLink" placeholder="可选：收款链接 https://..." autocomplete="off" style="margin-top:8px">
    <label>给付款用户的提示（可选）</label>
    <input type="text" id="colNote" placeholder="例如：付款后截图发我，或直接在页面点我已付款" autocomplete="off">
    <div class="row" style="margin-top:16px">
      <button type="button" onclick="saveCollectCfg()">保存收款码</button>
      <button type="button" class="ghost" onclick="clearCollectCfg()">清除收款码</button>
    </div>
    <p class="tip" style="margin:16px 0 0">保存后立即生效，不用重启。这里只存收款码图片和文字，不碰支付宝密钥、邮箱和管理密码。</p>
  </div>
</div>
<div id="toast" class="toast hide"></div>"""
assert panel_anchor in admin, '管理页面板锚点缺失'
admin = admin.replace(panel_anchor, collect_panel, 1)

# switchTab 增加 collect 分支
sw_old = """  $('payPanel').classList.toggle('hide',t!=='pay');
  $('list').classList.toggle('hide',t==='pay');
  if(t==='pay'){loadPayCfg();return;}"""
sw_new = """  $('payPanel').classList.toggle('hide',t!=='pay');
  $('collectPanel').classList.toggle('hide',t!=='collect');
  $('list').classList.toggle('hide',(t==='pay'||t==='collect'));
  if(t==='pay'){loadPayCfg();return;}
  if(t==='collect'){loadCollectCfg();return;}"""
assert sw_old in admin, 'switchTab 锚点缺失'
admin = admin.replace(sw_old, sw_new, 1)

# 追加 JS 函数（放在 checkSession(); 之前）
js_collect = r"""
/* ===== SF_COLLECT_QR_2026 · 收款码设置 ===== */
var colQrData='';
function colPickQr(input){
  var f=input&&input.files&&input.files[0]; if(!f)return;
  if(!/^image\//.test(f.type)){toast('请选择图片');return;}
  var r=new FileReader();
  r.onload=function(e){
    var im=new Image();
    im.onload=function(){
      var max=520, s=Math.min(1,max/Math.max(im.width,im.height));
      var c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);
      colQrData=c.toDataURL('image/jpeg',0.82);
      $('colQrPreview').innerHTML='<img src="'+colQrData+'" style="max-width:180px;max-height:180px;border:1px solid var(--line);border-radius:10px">';
      toast('收款码已选好，记得点保存');
    };
    im.src=e.target.result;
  };
  r.readAsDataURL(f); input.value='';
}
function colState(on,msg){var e=$('collectState');e.className='paystate '+(on?'on':'off');e.textContent=msg;}
function loadCollectCfg(){
  fetch('/api/admin/collect-config').then(function(r){return r.json();}).then(function(d){
    if(!d.ok){colState(false,'读取失败，请重试');return;}
    var c=d.cfg||{};
    $('colEnabled').checked=!!c.enabled;
    $('colCode').value=c.code||''; $('colLink').value=c.link||''; $('colNote').value=c.note||'';
    colQrData=c.qr||'';
    $('colQrPreview').innerHTML=c.qr?'<img src="'+c.qr+'" style="max-width:180px;max-height:180px;border:1px solid var(--line);border-radius:10px">':'<span style="font-size:12px;color:var(--sub)">还没上传收款码</span>';
    colState(!!c.enabled, c.enabled ? '✅ 收款码已启用' : '⬜ 收款码未启用（当前是体验模式）');
  }).catch(function(){colState(false,'连接失败');});
}
function saveCollectCfg(){
  var body={enabled:$('colEnabled').checked, code:$('colCode').value.trim(),
    link:$('colLink').value.trim(), note:$('colNote').value.trim(), qr:colQrData};
  colState(false,'保存中…');
  fetch('/api/admin/collect-config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
    .then(function(r){return r.json();}).then(function(d){
      if(!d.ok){colState(false,d.error||'保存失败');return;}
      colState(!!d.cfg.enabled, d.cfg.enabled?'✅ 已保存并启用，用户付款弹窗会显示收款码':'已保存，但未启用');
      toast('收款码已保存');
    }).catch(function(){colState(false,'连接失败');});
}
function clearCollectCfg(){
  if(!confirm('确定清除收款码吗？'))return;
  fetch('/api/admin/collect-config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clear:true})})
    .then(function(r){return r.json();}).then(function(d){ loadCollectCfg(); toast('已清除'); });
}
"""
assert 'checkSession();' in admin, 'checkSession 锚点缺失'
admin = admin.replace('checkSession();', js_collect + '\ncheckSession();', 1)

server = server[:m.start(1)] + base64.b64encode(admin.encode('utf-8')).decode('ascii') + server[m.end(1):]

# ============================================================
# 3) 前端：付款弹窗显示收款码 + 我已付款确认解锁（写服务端）
# ============================================================
CFG_JS = "\nlet avsCollectCfg=null, avsCollectSkus=null;\n"
assert "let avsPayCfg=null, avsPendingFrame='';" in ui
ui = ui.replace("let avsPayCfg=null, avsPendingFrame='';", "let avsPayCfg=null, avsPendingFrame='';"+CFG_JS, 1)

# 付款弹窗 else 分支替换
old_else = """  }else{
    html+='<div class="avs-code">支付宝吱口令：x:/M MF7716 $134<br>短链：https://codeapp.alipay.com/s/QWZjSKc98O3</div>'
      +'<button class="avs-pay-btn ghost" type="button" onclick="avsCopyCode()">复制吱口令</button>'
      +'<button class="avs-pay-btn" type="button" onclick="avsDemoUnlock()">我已支持 · 体验解锁</button>'
      +'<p style="margin:10px 0 0;font-size:10.5px;color:#9A88B8">体验模式不校验是否真的付款，解锁仅在当前设备生效；在管理页填好收款密钥后，这里会自动变成真正的支付宝付款。</p>';
  }"""
new_else = """  }else{
    var c=avsCollectCfg||{}, hasQr=!!(c.enabled&&c.qr);
    html+='<div class="avs-price">¥'+f.price+'</div>';
    if(hasQr){
      html+='<div class="avs-qrbox"><img src="'+c.qr+'" alt="支付宝收款码"><p>打开支付宝 → 扫一扫 → 付款 ¥'+f.price+'</p></div>';
      if(c.code||c.link) html+='<div class="avs-code">'+(c.code?('吱口令：'+esc(c.code)+'<br>'):'')+(c.link?('收款链接：'+esc(c.link)):'')+'</div>';
      if(c.note) html+='<p style="margin:8px 0;font-size:11px;color:#8C7AA8">'+esc(c.note)+'</p>';
      if(c.code||c.link) html+='<button class="avs-pay-btn ghost" type="button" onclick="avsCopyCode()">复制收款信息</button>';
      html+='<button class="avs-pay-btn" type="button" onclick="avsCollectConfirm()">我已付款 · 确认解锁</button>'
        +'<p style="margin:10px 0 0;font-size:10.5px;color:#9A88B8">付款完成后点上面的按钮，头像框会解锁并绑定你的账号（换设备登录也还在）。请确认真的付款后再点，系统不会自动核对到账。</p>';
    }else{
      html+='<div class="avs-code">还没设置收款码。请让站点管理员在管理页「收款码」里上传支付宝收款码。</div>'
        +'<button class="avs-pay-btn" type="button" onclick="avsDemoUnlock()">仅体验解锁（不付款）</button>'
        +'<p style="margin:10px 0 0;font-size:10.5px;color:#9A88B8">当前是体验模式，不代表已完成付款。</p>';
    }
  }"""
assert old_else in ui, '前端付款弹窗 else 分支锚点缺失'
ui = ui.replace(old_else, new_else, 1)

# 顶部描述文案：收款码启用时不再说"站点收款尚未开通"
old_desc = """  let html='<h4>✦ '+f.name+'</h4><p>'+(ready?'一次性解锁，永久绑定当前账号。付款由支付宝收银台完成。':'站点收款尚未开通，这里提供体验入口。')+'</p>';"""
new_desc = """  let html='<h4>✦ '+f.name+'</h4><p>'+(ready?'一次性解锁，永久绑定当前账号。付款由支付宝收银台完成。':((avsCollectCfg&&avsCollectCfg.enabled)?'扫码付款后即可永久解锁，权益绑定你的账号。':'站点收款尚未开通，这里提供体验入口。'))+'</p>';"""
assert old_desc in ui, '付款弹窗描述文案锚点缺失'
ui = ui.replace(old_desc, new_desc, 1)

# 复制收款信息改为读配置
old_copy = """function avsCopyCode(){
  const t='https://codeapp.alipay.com/s/QWZjSKc98O3 或复制此消息打开支付宝 x:/M MF7716 $134';
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){toast('已复制，打开支付宝即可');});}
  else{toast('请长按上方文字复制');}
}"""
new_copy = """function avsCopyCode(){
  const c=avsCollectCfg||{};
  const t=[c.link,c.code].filter(Boolean).join(' 或复制此消息打开支付宝 ');
  if(!t){toast('没有可复制的收款信息');return;}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(function(){toast('已复制，打开支付宝即可');});}
  else{toast('请长按上方文字复制');}
}
function avsCollectConfirm(){
  const s=accountState();if(!s){toast('先登录再解锁哦');openAccount(true);return;}
  const id=avsPendingFrame;
  fetch('/api/collect/confirm',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({account:s.account,sku:id})})
  .then(function(r){return r.json();}).then(function(d){
    if(!d.ok){toast(d.error||'确认失败，稍后再试');return;}
    if(Array.isArray(d.frames)){writeLocal(avsUnlockKey(),d.frames);}
    else avsAddUnlock(id);
    writeLocal(avsFrameKey(),id);
    avsApplyFrame();avsRenderGrid();
    document.getElementById('avsPayBox').hidden=true;
    toast('✦ 已解锁「'+avsFrame(id).name+'」');
  }).catch(function(){toast('连接失败，稍后再试');});
}"""
assert old_copy in ui, 'avsCopyCode 锚点缺失'
ui = ui.replace(old_copy, new_copy, 1)

# 加载配置
old_load = """function avsLoadConfig(){
  fetch('/api/pay/config').then(function(r){return r.json();}).then(function(d){
    avsPayCfg=d;avsRenderGrid();
    if(!document.getElementById('avsPayBox').hidden&&avsPendingFrame)avsOpenPay(avsPendingFrame);
  }).catch(function(){});"""
new_load = """function avsLoadConfig(){
  fetch('/api/collect/config').then(function(r){return r.json();}).then(function(d){
    if(d&&d.ok){avsCollectCfg=d.cfg;avsCollectSkus=d.skus;}
    if(!document.getElementById('avsPayBox').hidden&&avsPendingFrame)avsOpenPay(avsPendingFrame);
  }).catch(function(){});
  fetch('/api/pay/config').then(function(r){return r.json();}).then(function(d){
    avsPayCfg=d;avsRenderGrid();
    if(!document.getElementById('avsPayBox').hidden&&avsPendingFrame)avsOpenPay(avsPendingFrame);
  }).catch(function(){});"""
assert old_load in ui, 'avsLoadConfig 锚点缺失'
ui = ui.replace(old_load, new_load, 1)

# 底部文案：如果收款码已启用，去掉"还没完成收款开通"的误导
old_foot = """  if(foot)foot.textContent=avsPayCfg&&avsPayCfg.configured
    ? '限定款由支付宝安全收款，付款成功后自动解锁，权益绑定你的账号。'
    : '当前为体验模式：站点还没完成收款开通，限定款可手动解锁预览，不代表已完成付款。';"""
new_foot = """  if(foot)foot.textContent=avsPayCfg&&avsPayCfg.configured
    ? '限定款由支付宝安全收款，付款成功后自动解锁，权益绑定你的账号。'
    : (avsCollectCfg&&avsCollectCfg.enabled
       ? '限定款可扫码付款后确认解锁，权益绑定你的账号；如需支付宝自动核验，可在管理页配置收款密钥。'
       : '当前为体验模式：站点还没设置收款码，限定款可手动解锁预览，不代表已完成付款。');"""
assert old_foot in ui, 'avsFoot 锚点缺失'
ui = ui.replace(old_foot, new_foot, 1)

# CSS：收款码大图样式
css_anchor = ".avs-code{"
css_add = """.avs-qrbox{text-align:center;background:#fff;border:1px solid #E6DCF4;border-radius:14px;padding:14px;margin:10px 0}
.avs-qrbox img{width:190px;height:190px;object-fit:contain;image-rendering:auto;border-radius:8px}
.avs-qrbox p{margin:8px 0 0;font-size:11.5px;color:#6E5E88}
"""
assert css_anchor in ui, 'CSS 锚点缺失'
ui = ui.replace(css_anchor, css_add + css_anchor, 1)

wr(SVR, server)
wr(UI, ui)
print('OK 注入完成')
print('  后端标记 SF_COLLECT_QR_2026 :', server.count('SF_COLLECT_QR_2026'))
print('  后端接口 collect-config :', server.count('/api/admin/collect-config'))
print('  管理页收款码面板 :', '收款码设置' in admin if False else ('colQrPreview' in admin))
print('  前端确认解锁 :', ui.count('avsCollectConfirm'))

# -*- coding: utf-8 -*-
"""给网站加 PWA 支持：manifest.json + 图标 + iOS/安卓全屏 meta + 安装提示。
写入 用户版页面.html 与 pwa/manifest.json，并复制图标到部署目录。"""
import io, os, json, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
UI = os.path.join(ROOT, '用户版页面.html')
D = os.path.join(ROOT, 'pwa')
os.makedirs(D, exist_ok=True)

bak = UI + '.bak_before_pwa'
if not os.path.exists(bak):
    shutil.copyfile(UI, bak)
    print('备份 ->', bak)

ui = io.open(UI, encoding='utf-8').read()
if 'SF_PWA_2026' in ui:
    print('已注入过，跳过')
else:
    head = '''<!-- SF_PWA_2026 -->
<meta name="theme-color" content="#6B4FD8">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="同频">
<meta name="format-detection" content="telephone=no">
<link rel="manifest" href="/manifest.json">
<link rel="apple-touch-icon" href="/pwa/icon-192.png">
<link rel="icon" type="image/png" sizes="192x192" href="/pwa/icon-192.png">
'''
    anchor = '<meta charset="UTF-8">'
    assert anchor in ui, '找不到 charset 锚点'
    ui = ui.replace(anchor, anchor + '\n' + head, 1)

    # 安装提示：底部小横幅，可关闭、记住不再提示
    css = '''
/* ===== 添加到桌面提示 SF_PWA_2026 ===== */
.install-tip{position:fixed;left:12px;right:12px;bottom:78px;z-index:60;max-width:520px;margin:0 auto;
  background:#FFFFFF;border:1px solid #E6E0F2;border-radius:16px;padding:12px 14px;
  box-shadow:0 10px 30px rgba(75,58,130,.16);display:none;align-items:center;gap:11px}
.install-tip.show{display:flex}
.install-tip img{width:42px;height:42px;border-radius:10px;flex:none}
.install-tip .txt{flex:1;min-width:0;font-size:12.5px;line-height:1.55;color:#1C1C1E}
.install-tip .txt b{color:#4B3A82}
.install-tip button{border:0;background:#6B4FD8;color:#fff;font-size:12px;font-weight:700;
  border-radius:999px;padding:8px 13px;cursor:pointer;flex:none}
.install-tip .x{border:0;background:transparent;color:#9A88B8;font-size:18px;line-height:1;padding:2px 4px;flex:none;cursor:pointer}
@media(min-width:900px){.install-tip{bottom:20px}}
'''
    ui = ui.replace('</style>', css + '</style>', 1)

    js = r'''
/* ===== 添加到桌面：提示 + 安装 ===== SF_PWA_2026 */
(function(){
  var KEY='sf_pwa_tip_hidden';
  var deferred=null;
  function isStandalone(){
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
      || window.navigator.standalone === true;
  }
  function isIos(){
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  }
  function ua(){ return navigator.userAgent || ''; }
  function inWeixin(){ return /MicroMessenger/i.test(ua()); }
  function inApp(){
    return /MicroMessenger|QQ\/|QQBrowser|Weibo|DingTalk|AlipayClient|UCBrowser/i.test(ua());
  }
  function setGuide(){
    var t=document.getElementById('sfInstallTipText');
    var b=document.getElementById('sfInstallBtn');
    if(inWeixin()){
      if(t) t.innerHTML='你现在在<b>微信</b>里，微信不支持加到桌面。点右上角 <b>···</b> → <b>在浏览器中打开</b>，再按页面提示添加。';
      if(b) b.textContent='在浏览器中打开';
    }else if(inApp()){
      if(t) t.innerHTML='你现在在<b>应用内浏览器</b>里，不能加到桌面。点右上角 <b>···</b> → <b>在浏览器中打开</b>，再按提示添加。';
      if(b) b.textContent='在浏览器中打开';
    }else if(isIos()){
      if(t) t.innerHTML='把 <b>同频</b> 放到桌面：点屏幕底部 <b>分享</b> → <b>添加到主屏幕</b>。';
      if(b) b.textContent='添加到桌面';
    }else{
      if(t) t.innerHTML='把 <b>同频</b> 放到桌面：点浏览器右上角 <b>菜单</b> → <b>添加到主屏幕</b>（或「安装应用」）。';
      if(b) b.textContent='添加到桌面';
    }
  }
  function tip(){
    var el=document.getElementById('sfInstallTip');
    if(!el) return;
    if(isStandalone()) return;
    try{ if(localStorage.getItem(KEY)==='1') return; }catch(e){}
    setGuide();
    setTimeout(function(){ el.classList.add('show'); }, 2500);
  }
  window.sfInstallApp=function(){
    if(deferred){
      deferred.prompt();
      deferred.userChoice.then(function(r){
        if(r.outcome==='accepted'){ hide(); toast('已添加到桌面'); }
        deferred=null;
      });
      return;
    }
    if(inApp()){
      var el=document.getElementById('sfInstallTip');
      if(el){ el.classList.add('show'); el.style.boxShadow='0 0 0 3px #6B4FD8'; }
      setGuide();
      try{ window.open(window.location.href, '_blank'); }catch(e){}
      if(typeof toast==='function') toast('请先点右上角 ··· 在浏览器中打开');
      return;
    }
    var t=document.getElementById('sfInstallTipText');
    if(isIos()){
      if(t) t.innerHTML='点屏幕底部 <b>分享</b> → <b>添加到主屏幕</b>，桌面就出现「同频」图标。';
    }else{
      if(t) t.innerHTML='点浏览器右上角 <b>菜单</b> → <b>添加到主屏幕</b>（或「安装应用」），桌面就出现「同频」图标。';
    }
  };
  function hide(){
    var el=document.getElementById('sfInstallTip');
    if(el) el.classList.remove('show');
    try{ localStorage.setItem(KEY,'1'); }catch(e){}
  }
  window.sfHideInstallTip=hide;
  window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault(); deferred=e; tip();
  });
  setGuide();
  if(document.readyState==='complete') tip();
  else window.addEventListener('load', tip);
})();
'''
    # 插到最后一个 </script> 之前
    idx = ui.rfind('</script>')
    assert idx > 0, '找不到脚本结束标签'
    ui = ui[:idx] + js + '\n' + ui[idx:]

    tip_html = '''
<div class="install-tip" id="sfInstallTip">
  <img src="/pwa/icon-192.png" alt="同频图标">
  <div class="txt" id="sfInstallTipText">把 <b>同频</b> 放到手机桌面，像 App 一样全屏打开，不用记网址。</div>
  <button type="button" id="sfInstallBtn" onclick="sfInstallApp()">添加到桌面</button>
  <button type="button" class="x" onclick="sfHideInstallTip()" aria-label="关闭">×</button>
</div>
'''
    body = ui.rfind('</body>')
    assert body > 0
    ui = ui[:body] + tip_html + '\n' + ui[body:]

    io.open(UI, 'w', encoding='utf-8', newline='\n').write(ui)
    print('已注入 用户版页面.html')

manifest = {
    "name": "同频 · 兴趣搭子",
    "short_name": "同频",
    "description": "校园 × 城市兴趣搭子匹配与头像装扮社区",
    "start_url": "/",
    "scope": "/",
    "display": "standalone",
    "orientation": "portrait",
    "background_color": "#FFFFFF",
    "theme_color": "#6B4FD8",
    "icons": [
        {"src": "/pwa/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable"},
        {"src": "/pwa/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable"}
    ]
}
io.open(os.path.join(D, 'manifest.json'), 'w', encoding='utf-8', newline='\n').write(
    json.dumps(manifest, ensure_ascii=False, indent=2))
print('已写入 pwa/manifest.json')

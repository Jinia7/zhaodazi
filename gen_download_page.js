const fs = require('fs');
const R = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const b64 = fs.readFileSync(R + '一键装管理后台_双击运行.bat').toString('base64');
const uiB64 = fs.readFileSync(R + '一键更新用户界面_双击运行.bat').toString('base64');
const friendB64 = fs.readFileSync(R + '一键更新好友功能_双击运行.bat').toString('base64');
const payB64 = fs.readFileSync(R + '一键升级头像装扮与收款_双击运行.bat').toString('base64');
const collectB64 = fs.readFileSync(R + '一键接入收款码_双击运行.bat').toString('base64');
const pwaB64 = fs.readFileSync(R + '一键添加桌面图标_双击运行.bat').toString('base64');
const loginSettingsB64 = fs.readFileSync(R + '一键收起头像下登录入口_双击运行.bat').toString('base64');
const installOnetapB64 = fs.readFileSync(R + '一键让添加到桌面一点就装_双击运行.bat').toString('base64');
const wapPayB64 = fs.readFileSync(R + '一键切换手机网站支付接口_双击运行.bat').toString('base64');
const beianB64 = fs.readFileSync(R + '备案与收款开通_照着填.html').toString('base64');
const nowpayB64 = fs.readFileSync(R + '一键接入VibePay即刻收_双击运行.bat').toString('base64');
const paydiagB64 = fs.readFileSync(R + '一键自检修复支付宝编号_双击运行.bat').toString('base64');
const restoreB64 = fs.readFileSync(R + '一键恢复网站并防再挂_双击运行.bat').toString('base64');
const nowpayDocB64 = fs.readFileSync(R + 'VibePay即刻收_开通步骤.html').toString('base64');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>同频 · 安装与设置</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#F6F4FB;color:#24211F;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px}
.wrap{max-width:540px;width:100%;background:#fff;border-radius:22px;box-shadow:0 12px 40px rgba(60,40,120,.10);padding:30px 28px}
.badge{display:inline-block;background:#EFEAFF;color:#6B4FD8;font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;margin-bottom:16px}
h1{font-size:23px;font-weight:800;line-height:1.3;margin-bottom:8px}
.sub{font-size:13px;color:#8A8693;line-height:1.7;margin-bottom:22px}
.card{border:1px solid #EDEAF5;border-radius:16px;padding:18px;margin-bottom:16px}
.card h2{font-size:15px;font-weight:700;margin-bottom:6px;color:#3A3630}
.card p{font-size:12px;color:#8A8693;line-height:1.6;margin-bottom:14px}
.btn{display:block;width:100%;border:0;background:#6B4FD8;color:#fff;font-size:15px;font-weight:700;padding:14px;border-radius:12px;cursor:pointer;transition:.15s}
.btn:hover{background:#5A3FC7}
.btn:active{transform:scale(.98)}
.btn.alt{background:#F0ECFB;color:#6B4FD8}
.btn.alt:hover{background:#E6DEF9}
input,textarea{width:100%;border:1px solid #DCD7EA;border-radius:11px;padding:12px 14px;font-size:14px;outline:none;margin-bottom:12px;font-family:inherit}
textarea{min-height:76px;resize:vertical;font-size:12px;line-height:1.5;font-family:ui-monospace,Consolas,monospace}
input:focus,textarea:focus{border-color:#6B4FD8}
.radios{display:flex;gap:16px;font-size:12.5px;color:#4A4650;margin:0 0 14px;align-items:center}
.radios label{display:flex;align-items:center;gap:6px;cursor:pointer}
.radios input{width:auto;margin:0}
.ok{display:none;margin-top:12px;background:#E9F8F0;border:1px solid #BFE8D3;color:#1E7B4F;border-radius:11px;padding:12px 14px;font-size:12.5px;line-height:1.6}
.warn{background:#FFF7E8;border:1px solid #F3DFB4;color:#8A6420;border-radius:11px;padding:11px 13px;font-size:11.5px;line-height:1.7;margin-top:12px}
details{margin:0 0 14px;font-size:12px;color:#6B4FD8;cursor:pointer}
details summary{font-weight:700;outline:none}
details div{color:#6E6875;line-height:1.8;padding-top:10px;font-size:11.5px}
details a{color:#5A3FC7}
.foot{margin-top:6px;text-align:center;font-size:12px;color:#B4B0BC;line-height:1.7}
</style>
</head>
<body>
<div class="wrap">
  <span class="badge">同频 · 站点设置</span>
  <h1>安装与设置</h1>
  <p class="sub">下载脚本到<strong>当前这台电脑</strong>，然后双击运行即可。</p>

  <div class="card" style="border-color:#E74C3C;background:#FFF5F5;border-width:2px">
    <h2>⑭ 网站打不开？一键恢复 + 防再挂 ★先看这个</h2>
    <p>如果网址 <strong style="color:#C0392B">47.114.121.11:3000 打不开 / 502 / 连接被拒绝</strong>，就是网站服务停了（跟付款、备案都无关）。这个脚本会<strong>立即把网站拉起来</strong>，并建立<strong>自动守护</strong>（每 1 分钟检测，以后挂了会自动重启）。约 10 秒，不用填任何东西。</p>
    <button class="btn" id="dlrestore">⬇ 下载一键恢复脚本（双击运行）</button>
    <div class="ok" id="ok16">✅ 已下载 <b>一键恢复网站并防再挂_双击运行.bat</b>，在服务器电脑双击运行，看到 [OK] 网站已恢复 后刷新网址即可。</div>
  </div>

  <div class="card" style="border-color:#F5B7B1;background:#FFF8F7">
    <h2>⑬ 修好「验签出错」：自检支付宝编号 ★先跑这个</h2>
    <p>如果点付款报 <strong style="color:#C0392B">验签出错 / 无效的 AppId</strong>，就是这个脚本。它会自动试两个编号、把能用的那个存好，<strong>不用你填任何东西</strong>。约 10 秒，自动备份配置，出问题可还原。</p>
    <button class="btn" id="dlpaydiag">⬇ 下载自检修复脚本（双击运行）</button>
    <div class="ok" id="ok15">✅ 已下载 <b>一键自检修复支付宝编号_双击运行.bat</b>，在服务器电脑双击运行，把屏幕上 RESULT 两行 + FINAL 那行截图发给助手即可。</div>
  </div>

  <div class="card" style="border-color:#8FD0A8;background:#F8FFFA">
    <h2>⑫ Vibe Pay 即刻收：数字权益收款（无需网站备案）</h2>
    <p>给头像框装扮接上支付宝「即刻收」：用户点付款跳支付宝托管购买页，付款回来自动查权益解锁。<strong>卖数字权益不走网站支付，不要求 ICP 备案</strong>，官方支持个人账号（独立接入需申请白名单）。<br><strong style="color:#C0392B">会重启一次服务（约 10 秒）</strong>，自动备份原文件，数据、账号、邮箱、管理密码、原有收款方式全都不动。装完到管理页「收款设置」填商品 ID 即可。</p>
    <button class="btn" id="dlnowpay">⬇ 下载即刻收接入脚本</button>
    <div class="ok" id="ok13">✅ 已下载 <b>一键接入VibePay即刻收_双击运行.bat</b>，在服务器电脑双击运行，看到 OK1 / OK2 / OK3 / OK4 / OK5(True) 即成功。万一网站打不开，把 C:\buddy-server\server.js.bak_before_nowpay 改名回 server.js 再重跑本脚本。</div>
    <button class="btn alt" id="dlnowpaydoc" style="margin-top:10px">⬇ 下载《即刻收开通步骤》</button>
    <div class="ok" id="ok14">✅ 已下载 <b>VibePay即刻收_开通步骤.html</b>，双击用浏览器打开：怎么申请白名单、怎么在「即刻收」小程序签约建商品、拿到 ID 后填哪里，全部写好了。也可以<a href="nowpay.html" target="_blank" style="color:#1E7B4F;font-weight:700">在线查看</a>。</div>
  </div>

  <div class="card" style="border-color:#8FD0A8;background:#F8FFFA">
    <h2>⑪ 切换「手机网站支付」接口（真正收钱前必装）</h2>
    <p>之前网站用的是<strong>电脑网站支付</strong>的下单方式，但你申请的是<strong>手机网站支付</strong>，两者不通用——就算签约通过，下单也会被支付宝拒绝。这个脚本把下单方式改过来，并补上手机支付要求的「中途退出返回地址」。<br><strong style="color:#C0392B">会重启一次服务（约 10 秒）</strong>；自动备份原文件，账号数据、邮箱、管理密码、收款设置、页面全都不动。签约前随时可以装，最晚要在取消沙箱之前装。</p>
    <button class="btn" id="dlwappay">⬇ 下载接口切换脚本</button>
    <div class="ok" id="ok11">✅ 已下载 <b>一键切换手机网站支付接口_双击运行.bat</b>，在服务器电脑双击运行，看到 OK1 / OK2 / OK3 / OK4 即成功。万一网站打不开，把 C:\buddy-server\server.js.bak_wap 改名回 server.js 再重跑本脚本即可还原。</div>
    <button class="btn alt" id="dlbeian" style="margin-top:10px">⬇ 下载《备案与收款开通 · 照着填》</button>
    <div class="ok" id="ok12">✅ 已下载 <b>备案与收款开通_照着填.html</b>，双击用浏览器打开：备案每一栏填什么、三张截图怎么截、什么时候该关沙箱，全部列好了。也可以<a href="beian.html" target="_blank" style="color:#1E7B4F;font-weight:700">在线查看</a>。</div>
  </div>

  <div class="card" style="border-color:#C9B6EC;background:#FBFAFF">
    <h2>⑩ 添加到桌面：一点就装（找不到菜单的手机用这个）</h2>
    <p>把「添加到桌面」按钮改成<strong>一点就优先弹出系统安装确认</strong>；不支持自动安装的手机，会弹出<strong>大字两步引导</strong>，直接告诉你点哪里，不用再找菜单。微信 / QQ 里一点会尝试自动打开系统浏览器，并提示「右上角 ··· → 在浏览器中打开」。<br><strong>「我的 → 设置」里也加了常驻入口</strong>，随时能找到。只更新页面，不重启服务，数据、邮箱、管理密码、收款设置都不动。</p>
    <button class="btn" id="dlonetap">⬇ 下载一点安装脚本</button>
    <div class="ok" id="ok10">✅ 已下载 <b>一键让添加到桌面一点就装_双击运行.bat</b>，双击运行，看到 OK1 / OK2（三项 True）/ OK3 即成功。手机强刷，微信里先「在浏览器中打开」。</div>
  </div>

  <div class="card" style="border-color:#C9B6EC;background:#FBFAFF">
    <h2>⑨ 登录入口收进「设置」</h2>
    <p>「我的」页头像下方那张绿色登录卡已经去掉。<strong>登录 / 注册 / 退出 / 账号状态</strong>统一放在列表里的<strong>「设置」</strong>一项，点进去就能看到邮箱验证码登录和已登录状态。<br><strong>只更新页面，不重启服务</strong>；数据、邮箱配置、管理密码、收款设置、桌面图标全都不变。装完手机强刷一次即可。</p>
    <button class="btn" id="dllogin">⬇ 下载登录入口调整脚本</button>
    <div class="ok" id="ok9">✅ 已下载 <b>一键收起头像下登录入口_双击运行.bat</b>，双击运行，看到 OK1 / OK2（标记=True 登录卡=False）/ OK3 即成功。</div>
  </div>

  <div class="card" style="border-color:#F0B98A;background:#FFFBF6">
    <h2>⑧ 添加到手机桌面（像 App 一样打开）· 已修顶部遮挡</h2>
    <p>用<strong>你的红黄双豆 logo</strong> 做桌面图标，添加到主屏幕后<strong>全屏打开、没有网址栏</strong>，跟真 App 一样，不用写一行代码、不用上架应用商店。<br><strong style="color:#C0392B">⚠️ 必须在系统浏览器里打开，不能在微信 / QQ 里点「添加到桌面」</strong>——微信内置浏览器不支持这个功能，按钮点了没反应。正确做法：微信右上角「···」→「<b>在浏览器中打开</b>」，然后页面会弹出提示：iPhone 点底部<strong>分享</strong>按钮、安卓点右上角<strong>菜单</strong>，选「添加到主屏幕」即可。<strong>本次修复了全屏后顶部被手机状态栏遮挡、搜索键点不到的问题</strong>，顶部内容自动下移留白。装好后浏览器会记住，下次直接从桌面图标进。数据、邮箱、管理密码、收款设置全都不动。</p>
    <button class="btn" id="dlpwa">⬇ 下载桌面图标升级脚本</button>
    <div class="ok" id="ok8">✅ 已下载 <b>一键添加桌面图标_双击运行.bat</b>，双击运行，显示 OK1–OK7 即成功。然后手机浏览器打开网站，按提示添加到主屏幕。装完记得强刷（Ctrl+F5）。</div>
  </div>

  <div class="card" style="border-color:#F0B98A;background:#FFFBF6">
    <h2>⑦ 接入收款码（不用签约、今天就能收钱）★推荐先做这个</h2>
    <p>把<strong>你自己的支付宝收款码</strong>传上去，用户点限定头像框时就能看到收款码、扫码付款、点「我已付款」解锁头像框。解锁写到服务端，<strong>换设备登录同一个账号还在</strong>。<strong>不需要域名、不需要备案、不需要签约、不需要填密钥</strong>，装上就能用。数据、邮箱、管理密码、已填的收款密钥都不动。</p>
    <button class="btn" id="dlcollect">⬇ 下载收款码升级脚本</button>
    <div class="ok" id="ok7">✅ 已下载 <b>一键接入收款码_双击运行.bat</b>，双击运行，显示 OK1–OK7 即成功。然后打开 <a href="http://47.114.121.11:3000/admin.html" target="_blank">管理页 /admin.html</a> → 「<b>收款码</b>」→ 上传你的支付宝收款码图片 → 保存。装完记得强刷（Ctrl+F5）。</div>
  </div>

  <div class="card" style="border-color:#C9B6EC;background:#FBFAFF">
    <h2>⑤ 消息提醒 + 未读 + 头像装扮 + 支付宝收款</h2>
    <p>装上后：<strong>顶部和底部私信入口显示未读数字</strong>，有人发消息或好友申请会弹提醒，正在聊天时对方的新消息会自动刷出来；点头像可<strong>从相册选照片</strong>、换 9 款头像框（4 免费、5 限定），限定款可走<strong>支付宝真实下单</strong>；管理页新增<strong>收款设置</strong>。会同时更新前后端并重启服务，<strong>数据、邮箱配置、管理密码都不动</strong>。</p>
    <button class="btn" id="dlpay">⬇ 下载升级脚本</button>
    <div class="ok" id="ok5">✅ 已下载 <b>一键升级头像装扮与收款_双击运行.bat</b>，双击运行，显示 OK1–OK7 即成功。装完记得强刷（Ctrl+F5）。</div>
  </div>

  <div class="card" style="border-color:#B9DFC9;background:#FAFFFC">
    <h2>⑥ 开启真实收款（要先领 3 把「钥匙」）</h2>
    <p><strong>这四个框不是随便填的，也不能编</strong>——它们是支付宝发给你本人的「钥匙」，得用你自己的支付宝账号去申请，我代替不了。所以现在先空着没关系。<br>最省事的顺序：<b>① 先跑完 ⑤</b>（跑完管理页才会出现「收款设置」入口）<b> → ② 领到 3 把钥匙 → ③ </b>打开 <a href="http://47.114.121.11:3000/admin.html" target="_blank">管理页 /admin.html</a>，用管理密码登录，点「<b>收款设置</b>」填进去保存，<strong>立即生效，不用重启</strong>。不方便用网页，也可以在下面生成配置脚本，效果一样。<br>填好后，限定头像框的按钮会从「体验模式」变成<strong>真正的支付宝收银台</strong>。<br>
    <div style="margin-top:10px;padding:11px 13px;background:#FFF4E5;border:1px solid #F0C48A;border-radius:8px;line-height:1.75">👉 <b>正确的开通入口在这里</b>：<a href="https://aipay.alipay.com/open-flow/products?product=vibe-pay&amp;accessMode=agent" target="_blank"><b>支付宝 AI 付 · 网页应用收款（一站式接入）</b></a>，进去选「<b>网页应用 → 基础收款能力</b>」。<br>⚠️ <b>不要点「AI 按量付费 / Machine Pay」</b>：那一页要填「服务地址、服务单价（元/次）」，是给 AI 智能体调用接口按次扣费用的，跟本网站「点按钮 → 跳支付宝收银台」不是同一个产品；在那里拿到的钥匙填进下面的框也用不了。</div></p>
    <details>
      <summary>▸ 去哪里领这 3 把钥匙？（点开看步骤）</summary>
      <div>
        1. 打开 <a href="https://aipay.alipay.com/open-flow/products?product=vibe-pay&amp;accessMode=agent" target="_blank"><b>支付宝 AI 付 · 一站式接入</b></a>，用<strong>你自己的支付宝账号</strong>登录；这是官方公开入口，<b>个人与企业均可申请</b><br>
        2. 选「<b>网页应用</b>」→ 在「<b>基础收款能力</b>」里按指引开通。本网站已有自己的商品、订单和装扮管理，属于「<b>已有经营系统、只缺收款</b>」，选基础收款就对了<br>
        3. ⚠️ <b>不要选「智能收款套件 / 即刻收」</b>：那个定向开放、要留资等 1–2 个工作日拿白名单；也<b>不要选「AI 按量付费」</b>（另一套 402 按次计费）<br>
        4. 按页面提示提交 <b>3 张网站截图</b>：<b>首页</b>、<b>装扮页（商品页，含价格）</b>、<b>展示支付宝付款方式、等待付款的页面</b>；再选一个经营类目<br>
        5. 开通后创建应用 →「<b>接口加签方式</b>」选「密钥」→ 用<b>官方密钥工具</b>生成一对密钥，把「<b>应用公钥</b>」上传，平台返回「<b>支付宝公钥</b>」<br>
        6. 三样齐了：<b>AppID</b>（应用详情页）、<b>应用私钥</b>（工具生成，只在你电脑、绝不发给别人）、<b>支付宝公钥</b>（平台返回）；商家 PID 可留空<br>
        7. 沙箱用支付宝单独给的「沙箱 AppID / 沙箱密钥」，跟正式两套别混用；正式收钱选「正式收款」<br>
        ⚠️ 本网站现在是<b>纯 IP 网址、没有域名和备案</b>，填「网站地址」时可能被审核卡；最稳妥是买个域名（几十元/年）指向这个地址再提交，能明显提高过审率。<br>
        ⚠️ 试运行期间个人商家额度：<b>单笔 ≤50 元、单日 ≤1000 元</b>，对 1–3 元头像框够用；想提额才需要补营业执照。费率、活动期限与准入<b>以申请页面实际显示为准</b>。<br>
        官方资料：<a href="https://aipay.alipay.com/products/vibe-pay.md" target="_blank">Vibe Pay 产品说明</a> · <a href="https://aipay.alipay.com/docs/vibe-pay/ai-web-app-payment-qianyi/ai-web-app-payment-integration-guide.md" target="_blank">网页收款接入指南</a>
      </div>
    </details>
    <input type="text" id="apAppId" placeholder="AppID，例如 2024001234567890" autocomplete="off">
    <textarea id="apPriv" placeholder="应用私钥 AIPAY_PRIVATE_KEY（PEM 或纯 base64 均可）"></textarea>
    <textarea id="apPub" placeholder="支付宝公钥 AIPAY_ALIPAY_PUBLIC_KEY（PEM 或纯 base64 均可）"></textarea>
    <input type="text" id="apSeller" placeholder="商家 PID / seller_id（可留空）" autocomplete="off">
    <div class="radios">
      <label><input type="radio" name="apEnv" value="sandbox" checked> 沙箱测试（不产生真实资金）</label>
      <label><input type="radio" name="apEnv" value="prod"> 正式收款</label>
    </div>
    <button class="btn" id="dlap">⬇ 下载密钥配置脚本</button>
    <div class="ok" id="ok6">✅ 已下载 <b>配置支付宝收款.bat</b>，双击运行，看到 OK1 / OK2 即生效。用完请删掉这个脚本。</div>
    <div class="warn">⚠️ 脚本里含有你的应用私钥明文，只保存在这台电脑上，用完请删除，不要发给别人或上传到公开仓库。</div>
  </div>

  <div class="card">
    <h2>④ 升级好友功能（真实申请 + 私信送达）</h2>
    <p>添加好友变成真的好友申请，对方能收到并同意；只有好友才能互相发消息。已装过可跳过。</p>
    <button class="btn alt" id="dlfriend">⬇ 下载好友功能升级脚本</button>
    <div class="ok" id="ok4">✅ 已下载 <b>一键更新好友功能_双击运行.bat</b>，双击运行即可。</div>
  </div>

  <div class="card">
    <h2>① 安装 / 更新管理后台</h2>
    <p>首次使用，或需要重新安装时点这里。</p>
    <button class="btn alt" id="dl">⬇ 下载安装脚本</button>
    <div class="ok" id="ok1">✅ 已下载 <b>一键装管理后台_双击运行.bat</b>，双击运行即可。</div>
  </div>

  <div class="card">
    <h2>② 修改管理密码</h2>
    <p>输入新密码（至少 6 位），生成脚本后下载运行。改完立即生效，不用重启。</p>
    <input type="text" id="pw" placeholder="输入新密码" autocomplete="off">
    <button class="btn alt" id="dlpw">⬇ 下载改密码脚本</button>
    <div class="ok" id="ok2">✅ 已下载 <b>修改管理密码.bat</b>，双击运行即改好。</div>
  </div>

  <div class="card">
    <h2>③ 更新用户界面（面向用户版）</h2>
    <p>把界面换成人话版，移除技术设置项。已装过可跳过。</p>
    <button class="btn alt" id="dlui">⬇ 下载界面更新脚本</button>
    <div class="ok" id="ok3">✅ 已下载 <b>一键更新用户界面_双击运行.bat</b>，双击运行即可。</div>
  </div>

  <div class="foot">用户入口：http://47.114.121.11:3000/<br>管理入口：http://47.114.121.11:3000/admin.html</div>
</div>
<script>
var B64="${b64}";
var UI_B64="${uiB64}";
var FRIEND_B64="${friendB64}";
var PAY_B64="${payB64}";
var COLLECT_B64="${collectB64}";
var PWA_B64="${pwaB64}";
var LOGIN_SETTINGS_B64="${loginSettingsB64}";
var INSTALL_ONETAP_B64="${installOnetapB64}";
var WAP_PAY_B64="${wapPayB64}";
var BEIAN_B64="${beianB64}";
var NOWPAY_B64="${nowpayB64}";
var PAYDIAG_B64="${paydiagB64}";
var RESTORE_B64="${restoreB64}";
var NOWPAY_DOC_B64="${nowpayDocB64}";
function save(text,name){
  var bin=atob(text), arr=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i);
  var url=URL.createObjectURL(new Blob([arr],{type:'application/octet-stream'}));
  var a=document.createElement('a'); a.href=url; a.download=name;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(url);},3000);
}
function utf8b64(s){ return btoa(String.fromCharCode.apply(null,new TextEncoder().encode(s))); }
function bind(id,b64,name,ok){
  document.getElementById(id).addEventListener('click',function(){
    try{ save(b64,name); document.getElementById(ok).style.display='block'; }
    catch(e){ alert('下载失败：'+e.message); }
  });
}
bind('dl',B64,'一键装管理后台_双击运行.bat','ok1');
bind('dlui',UI_B64,'一键更新用户界面_双击运行.bat','ok3');
bind('dlfriend',FRIEND_B64,'一键更新好友功能_双击运行.bat','ok4');
bind('dlpay',PAY_B64,'一键升级头像装扮与收款_双击运行.bat','ok5');
bind('dlcollect',COLLECT_B64,'一键接入收款码_双击运行.bat','ok7');
bind('dlpwa',PWA_B64,'一键添加桌面图标_双击运行.bat','ok8');
bind('dllogin',LOGIN_SETTINGS_B64,'一键收起头像下登录入口_双击运行.bat','ok9');
bind('dlonetap',INSTALL_ONETAP_B64,'一键让添加到桌面一点就装_双击运行.bat','ok10');
bind('dlwappay',WAP_PAY_B64,'一键切换手机网站支付接口_双击运行.bat','ok11');
bind('dlbeian',BEIAN_B64,'备案与收款开通_照着填.html','ok12');
bind('dlpaydiag',PAYDIAG_B64,'一键自检修复支付宝编号_双击运行.bat','ok15');
bind('dlrestore',RESTORE_B64,'一键恢复网站并防再挂_双击运行.bat','ok16');
bind('dlnowpay',NOWPAY_B64,'一键接入VibePay即刻收_双击运行.bat','ok13');
bind('dlnowpaydoc',NOWPAY_DOC_B64,'VibePay即刻收_开通步骤.html','ok14');

document.getElementById('dlpw').addEventListener('click',function(){
  var p=document.getElementById('pw').value.trim();
  if(p.length<6){ alert('密码至少 6 位'); return; }
  var safe=p.replace(/'/g,"''");
  var ps="$p='"+safe+"'; $f='C:\\\\buddy-server\\\\config.json'; try{$c=Get-Content $f -Raw -Encoding UTF8 | ConvertFrom-Json}catch{$c=$null}; if($c){ $c | Add-Member -Force -NotePropertyName adminPass -NotePropertyValue $p } else { $c=[pscustomobject]@{adminPass=$p} }; $j=$c | ConvertTo-Json -Depth 10; [IO.File]::WriteAllText($f,$j,(New-Object Text.UTF8Encoding($false))); Write-Host ('OK: 管理密码已改为 '+$p)";
  var bat="@echo off\\r\\nchcp 65001 >nul\\r\\ntitle 修改管理后台密码\\r\\necho ========================================\\r\\necho   修改管理后台密码\\r\\necho ========================================\\r\\necho.\\r\\npowershell -NoProfile -Command \\""+ps+"\\"\\r\\necho.\\r\\npause\\r\\n";
  try{ save(utf8b64(bat),'修改管理密码.bat'); document.getElementById('ok2').style.display='block'; }
  catch(e){ alert('下载失败：'+e.message); }
});

document.getElementById('dlap').addEventListener('click',function(){
  var appId=document.getElementById('apAppId').value.trim();
  var priv=document.getElementById('apPriv').value.trim();
  var pub=document.getElementById('apPub').value.trim();
  var seller=document.getElementById('apSeller').value.trim();
  var sandbox=document.querySelector('input[name=apEnv]:checked').value==='sandbox';
  if(!appId||!priv||!pub){ alert('AppID、应用私钥、支付宝公钥三项都要填'); return; }
  var payload=utf8b64(JSON.stringify({appId:appId,privateKey:priv,alipayPublicKey:pub,sellerId:seller,sandbox:sandbox}));
  var ps="$j=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('%P%'));$o=$j|ConvertFrom-Json;$f='C:/buddy-server/config.json';try{$c=Get-Content $f -Raw -Encoding UTF8|ConvertFrom-Json}catch{$c=$null};if(-not $c){$c=[pscustomobject]@{}};$a=[pscustomobject]@{appId=$o.appId;privateKey=$o.privateKey;alipayPublicKey=$o.alipayPublicKey;sellerId=$o.sellerId;sandbox=$o.sandbox};$c|Add-Member -Force -NotePropertyName alipay -NotePropertyValue $a;[IO.File]::WriteAllText($f,($c|ConvertTo-Json -Depth 10),(New-Object Text.UTF8Encoding($false)));Write-Host 'OK1: alipay config saved'";
  var chk="try{$r=iwr 'http://localhost:3000/api/pay/config' -UseBasicParsing -TimeoutSec 8;Write-Host ('OK2: '+$r.Content)}catch{Write-Host ('CHECK2: '+$_.Exception.Message)}";
  var bat="@echo off\\r\\nchcp 65001 >nul\\r\\ntitle Configure Alipay\\r\\n"
    +"echo ========================================\\r\\necho   支付宝 AI 付 · 收款密钥配置\\r\\necho ========================================\\r\\necho.\\r\\n"
    +"set \\"P="+payload+"\\"\\r\\n"
    +"powershell -NoProfile -Command \\""+ps+"\\"\\r\\n"
    +"powershell -NoProfile -Command \\""+chk+"\\"\\r\\n"
    +"echo.\\r\\necho 用完请删除本脚本（内含密钥）\\r\\npause\\r\\n";
  try{ save(utf8b64(bat),'配置支付宝收款.bat'); document.getElementById('ok6').style.display='block'; }
  catch(e){ alert('下载失败：'+e.message); }
});
</script>
</body>
</html>`;
const dir = R + '管理后台安装页';
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(dir + '/index.html', html, 'utf8');
console.log('WROTE:', dir + '/index.html');
console.log('SIZE:', fs.statSync(dir + '/index.html').size);

# 同频 · 找搭子（SAME FREQ）

面向天津的兴趣搭子社区原型：浏览展览、演唱会、音乐会、话剧、相声、漫展、芭蕾等活动，发帖约人同去，再通过私信联系。

## 当前状态

仓库里有两条互相独立、尚未整合的版本线：

| 版本线 | 位置 | 内容 | 运行方式 |
|---|---|---|---|
| 最新 UI | `index.html` | 响应式单页：首页（天津活动、实景配图、模糊搜索）、帖子广场（横向滑动挑选卡）、私信与津小搭匹配度、我的（兴趣 / 想看 / 账号与安全） | 浏览器直接打开 |
| 原业务版 | `deploy/` | 前端 + Node.js 后端：邮箱验证码登录、共享帖子、私信、管理页 | `node server.js` |

最新 UI 已内置 `SiteAPI` 真库适配层：启动后自动探测后端 `/api/data`，连通则广场帖子、真实用户与私信直接读写真实服务器数据库；连不上自动回落本机 `localStorage`。个人资料、兴趣、想看仍只存本机（现有后端没有对应字段）。「设置 · 账号与安全」里的邮箱验证码登录是独立一层，填服务器地址后才由后端校验。详见下文「新版页面对接真实数据库」。

## 快速开始

只看设计：

```
用浏览器打开根目录 index.html
```

首页和广场里的头像、封面图引用 Unsplash，字体引用 Google Fonts，离线时图片会隐藏或回退。

运行后端（Node.js 18.17 以上；支付使用官方 `alipay-sdk`）：

```
npm ci
npm start
# 访问 http://localhost:3000
```

业务端口默认 3000，管理端口默认 3001，可通过 `PORT` / `ADMIN_PORT` 调整。

### 支付宝网页收款与沙箱

五款限定头像框均为 **6.00 元 / 款**。首页、部署页、手机页和用户版页面保持一致；购买权益以服务端核验结果为准，历史本机体验解锁不视为购买。

头像装扮付款入口已接入官方 SDK 的 `alipay.trade.page.pay`。沙箱配置由支付宝 AI 付技能保存在项目根 `.alipay-sandbox.json`，服务端直接读取；该文件不得提交或公开托管。

`node --test tests/payments.test.js` 使用临时生成的测试密钥和模拟网关，不依赖真实 `.alipay-sandbox.json`，也不发起真实支付。需要使用其它路径的真实沙箱配置时，可通过 `ALIPAY_SANDBOX_CONFIG` 指定文件；请勿把测试生成的凭证当作可联调的沙箱账号。

执行 `npm run sandbox`，打开 `http://127.0.0.1:3003/pay/sandbox`，进入“我的 → 点击头像 → 选择限定头像框 → 用支付宝付款”。这是仅限本机的沙箱入口，会建立测试会话，不发生真实扣款。沙箱数据独立于 `deploy/data.json`；可用 `SF_DATA_DIR` 指定独立运行数据目录。支付结果页为 `/pay/return`，以服务端查单结果为准。

生产付款会话在邮箱验证码校验通过后签发；已有本机演示登录需重新用邮箱登录。订单、金额、应用及卖家归属在服务端校验，未付款不会授予服务端权益。未决订单由后台持续查单并在进程重启后恢复；不配置公网通知时也会继续查询。

管理端登录后可调用：

| 接口 | 用途 |
|---|---|
| `POST /api/admin/pay/refund` | `{outTradeNo, requestId, amount, reason}`；同一退款重试必须复用编号和原参数 |
| `GET /api/admin/pay/refund-query?no=…&requestId=…` | 退款查询；申请后至少间隔 10 秒 |
| `POST /api/admin/pay/close` | `{outTradeNo}`；先查单，再关闭未支付订单 |

接口验证：`npm run test:payments`。测试需要已准备好的沙箱配置，网关响应在测试内替换，不发起真实退款或关单；测试结果不能代替买家在沙箱收银台完成付款。

正式收款仍需商户签约及同一生产应用的 APPID、PKCS#1 应用私钥、支付宝公钥和卖家 ID，由商家在服务器安全配置；不要将生产私钥发给 Agent。部署新后端时同时部署 `package.json` / 锁文件并执行 `npm ci --omit=dev`。沿用现有 `config.json.alipay` 或环境变量配置；`SITE_ORIGIN` 可指定实际站点来源，用于同步回跳。

## 网页版与手机端适配

`index.html` 手机优先，一套代码适配两端：

- **电脑 / 平板（≥900px）**：顶部出现「首页 / 广场 / 私信 / 我的」网页导航，横幅放大，推荐区由手机端 2×2 变成一行三栏，39 场活动列表变双列，底部胶囊导航加宽居中。
- **手机（<430px）**：铺满屏幕、无横向滚动；分类横滑、两列推荐卡、黑色胶囊底栏（含 `env(safe-area-inset-bottom)` 安全区），`viewport-fit=cover`；≤360px 和短屏另有字号与兴趣页压缩。
- 网页版规则只写在 `@media(min-width:900px)` 里，手机端原有布局规则未改动。已在 1280×900 与 390×844 实测：`overflowX=false`、推荐三栏 / 活动双列正常、无裁切。
- 登录入口：「我的」页顶部有登录状态条，点开「设置 · 账号与安全」。本机演示默认验证码 `123456`（任意 4~6 位数字也能完成流程），填服务器地址后走后端校验；旧版后端没有 `/api/auth/email` 时前端自动兼容，服务器返回的四位演示码也能登录。

## 本地演示端口（带演示验证码）

根目录 `index.html` 与历史上部署到 `http://47.114.121.11:3000` 的页面是**两代互不依赖的版本**：线上那份是旧业务前端，改动不会自动同步到该链接。想用 HTTP 地址打开最新版并完整走一遍登录：

```
node scripts/demo-server.js
# 打开 http://127.0.0.1:3001/
```

- 演示验证码固定 `123456`（6 位）。页面右上角有角标，「我的 → 设置 · 账号与安全」里有「一键填入」；本机演示模式下任意 4~6 位数字也能完成登录。
- 想连接口演示，把 `http://127.0.0.1:3001` 填进面板的「服务器地址」，四个接口会真实请求本地演示服务，错误验证码会被拒绝。
- 只监听 `127.0.0.1`，不发邮件、不落盘、不联网，验证码与用户只在内存里，重启即清空；不托管 `deploy/`、`docs/`、`.git/` 等其它文件。
- 手机同 WiFi 演示：`HOST=0.0.0.0 node scripts/demo-server.js`，访问终端打印的局域网地址。自定义端口/验证码：`PORT=8080 DEMO_CODE=654321 node scripts/demo-server.js`。
- 旧版线上页面里的四位演示码 `1234` 属于旧后端；最新版在「服务器模式」下也兼容它（会自动显示「一键填入」），本机演示模式仍用 `123456`。

## 部署到真实服务器（`http://47.114.121.11:3000`）

这个地址是带真实 `data.json` 数据的 Node 服务，仓库里的 `index.html` 不会自动同步过去。在**服务器远程桌面的 PowerShell** 里粘贴执行：

```
irm https://raw.githubusercontent.com/Jinia7/zhaodazi/main/scripts/deploy-update.ps1 | iex
```

用 `raw.githubusercontent.com` 而非 jsDelivr `@main`，因为后者可能缓存几分钟到几小时，导致拉到旧脚本 / 旧页面。脚本下载页面时也优先走 raw，并用 `siteStateBox` 标记校验版本，遇到旧缓存会自动换源、不会拿旧页覆盖线上。

**国内服务器常连不上 GitHub，此时上面的 `irm` 会直接失败、原页面不会被改动。用离线包（推荐，零联网）**：把 `scripts/deploy-offline.ps1` 这**一个文件**通过远程桌面剪贴板 / 共享驱动器复制到服务器任意位置，然后执行：

```
powershell -ExecutionPolicy Bypass -File .\deploy-offline.ps1
```

脚本内嵌了最新版 `index.html`（base64），不下载任何东西：解码并校验 → 从运行中的 `node.exe` 命令行、常见路径、脚本所在目录自动定位站点 → 备份原 `index.html` 并保留 `/index_legacy.html` → 写入无 BOM 的 UTF-8 页面 → 校验首页与 `/api/data`。若提示找不到站点目录，把这个 `.ps1` 直接放进含 `index.html` 和 `server.js` 的目录再跑一次。每次改完页面要重新生成离线包：`node scripts/make-offline-deploy.js`。

判断是否部署成功：脚本打印 `DEPLOYED=...`、`HOME_BYTES=... NEW_UI=True`；或直接访问首页看有没有「首页 / 广场 / 私信 / 我的」顶部导航与 `index_legacy.html`。

`scripts/deploy-update.ps1` 会：定位站点目录 → 备份原 `index.html`（同时保留 `/index_legacy.html` 入口）→ 从本仓库下载最新版并校验 → 只替换这一个文件 → 打印 `/api/data` 的帖子/用户数确认数据没动。**不修改** `server.js`、`data.json`、`config.json`、`auth.json`，也无需重启服务（静态文件按请求实时读取）。

替换完成后，新版页面与后端同源，会自动使用 `location.origin` 连接 `/api/data`，无需在面板里填地址，真实数据立即可见。旧业务页保留在 `/index_legacy.html`。页面若以本地文件或本地 http 预览方式打开，会自动尝试连接 `http://47.114.121.11:3000`（后端已允许跨域），效果相同；https 页面不能请求 http 后端，此时会回落本机演示，需先把后端升级到 https。

## 新版页面对接真实数据库

`index.html` 里的 `SiteAPI` 负责对接，**不需要改后端、不需要重启服务**。后端已有全部所需接口，且返回 `Access-Control-Allow-Origin: *`。

| 新版页面 | 接口 | 说明 |
|---|---|---|
| 广场帖子 | `GET /api/data` → `posts` | 旧业务页形状转成横滑卡；新版发的帖子带 `tp` 扩展字段，旧页忽略仍能显示 |
| 发个帖子 | `POST /api/posts` | 同时写入旧页可读的 `title/meta/user/img` 与供新版无损还原的 `tp` |
| 真实用户 | `GET /api/data` → `users` | 生成带「真实用户」标签的私信会话，不把他人账号写进浏览器存储 |
| 私信记录 | `GET /api/chat?me=&other=` | 打开会话时拉取，服务器消息不留浏览器副本 |
| 发送私信 | `POST /api/chat/send` | `{from,to,text}`，对方在旧业务页也能看到 |
| 邮箱登录 | `POST /api/user` 等四个接口 | 需先在设置面板填服务器地址，走服务器验证码 |

地址优先级：测试注入 `__TP_SITE_BASE__` → 设置里填的地址 → 同源部署的 `location.origin` →（同源探测失败时）`http://47.114.121.11:3000`。任何一步失败都会自动回落本机演示，页面不会白屏。本地演示端口（`scripts/demo-server.js`）与 https 页面不连真库。

「我的 → 设置 · 账号与安全」里有真实服务器状态卡：显示连接状态、帖子 / 用户 / 消息数量与实际地址，可一键「刷新真实数据」或「切回本机演示」。

预览环境说明：WorkBuddy 内置预览面板带 CSP（`connect-src` 只允许本地地址），会拦截页面直连外部服务器，此时状态卡显示「未连接」——这是容器限制，不是代码问题。用浏览器直接打开 `index.html`（`file://`），或 `node scripts/preview-server.js` 后访问 `http://127.0.0.1:3002/`（纯静态托管、不模拟任何数据、不注入脚本），都能连上真库。部署到服务器后同源访问没有此限制。

边界（如实说明）：

- 现有后端**没有会话令牌与接口鉴权**，本机演示账号发出的内容同样会写入服务器；正式上线前必须补鉴权。
- 线上后端 `/api/auth/email` 返回 404（旧版接口），前端已做兼容、不再把登录挡在门外；但 SMTP 曾报 535，服务器能否发出或返回可用验证码取决于后端发信配置，本机演示登录始终可用。
- 个人资料、兴趣、想看仍只存本机：`/api/data` 是公开读接口，不宜把私有偏好写进去；需要同步得先在后端加账号级接口。
- 线上 `http://47.114.121.11:3000` 的首页是否已是新版，取决于是否跑过上一节的部署命令；本机预览已连真库，**不等于**线上页面已更新。

## 配置邮箱验证码

登录用 QQ 邮箱 SMTP 发验证码。通过环境变量注入，模板见 `deploy/.env.example`：

```
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=你的QQ邮箱
SMTP_PASS=16位SMTP授权码
SMTP_FROM=与 SMTP_USER 相同
```

- Node 不会自动读取 `.env` 文件，需要由启动环境设置这些变量。
- 环境变量优先于 `deploy/config.json`；`config.json` 不在仓库内，已被 `.gitignore` 排除。
- `SMTP_PASS` 是授权码，不是 QQ 登录密码。获取方式和 535 报错排查见 `docs/收不到验证码_排查指引.md`。
- `SMTP_FROM` 必须与 `SMTP_USER` 一致，否则 QQ 返回 501。
- 未配置有效 SMTP 时，`/api/send-code` 返回 503，不会再降级为演示码。

## 目录结构

```
index.html      最新响应式 UI（首页 / 广场 / 我的）
deploy/         Node.js 后端与原业务前端
  server.js       HTTP 服务 + 邮箱验证码 + 数据接口
  index.html      原业务前端
  admin.html      数据管理页
  setup.html      网页填写 SMTP 授权码
  data.json       活动种子数据（users / messages 已清空）
  .env.example    SMTP 环境变量模板
ui/             各次 UI 迭代版本
archive/pages/  原始与历史业务网页
previews/       手机 / 电脑预览截图
docs/           修复报告与配置说明（部分对应历史版本）
scripts/        Windows 部署与升级脚本（历史归档）
  deploy-update.ps1      真实服务器一键替换页面（联网下载，备份 + 保留旧页入口）
  deploy-offline.ps1      离线部署包：内嵌最新版页面，服务器零联网也能替换（由下方脚本生成）
  make-offline-deploy.js  改完 index.html 后重新生成 deploy-offline.ps1
  preview-server.js       纯静态托管最新版页面，供预览面板绕过 CSP 连真库
  demo-server.js          本地演示端口：挂最新版页面 + 模拟四个登录接口
tools/          页面生成与图像分析脚本
PROJECT.txt     项目入口说明
work.md         工作记录、已知问题与待办
```

## 后端接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/auth/email` | 邮箱验证是否启用 |
| POST | `/api/send-code` | 发送验证码，响应不含验证码 |
| POST | `/api/verify-code` | 校验验证码 |
| POST | `/api/user` | 登录即注册，写入用户 |
| GET | `/api/users`、`/api/conversations`、`/api/chat` | 用户列表、会话列表、聊天记录 |
| POST | `/api/chat/send` | 发送私信 |
| GET | `/api/data` | 活动帖子、用户、消息 |
| POST | `/api/posts`、`/api/messages`、`/api/delete`、`/api/reset` | 数据写入与管理 |
| GET | `/api/mail-diagnose`、`/api/mail-test` | SMTP 诊断与发信自测 |
| POST | `/api/set-smtp` | 网页保存 SMTP 配置 |

验证码规则（依据 `docs/工程修复报告.md`）：6 位随机码，5 分钟有效，一次性，错 5 次作废，同邮箱 60 秒内不能重发，只存 HMAC 摘要。

## 部署前必读

- GitHub Pages 只能托管静态页面，部署不了 `deploy/` 的 Node 后端。
- `scripts/` 里是不同阶段的历史脚本，文件名相近，内嵌的代码版本不同。不要凭文件名直接执行。
- 后端目前**不能直接公网公开**：管理、SMTP 配置、聊天读取等接口没有鉴权，且静态文件服务没有屏蔽 `config.json` 与 `auth.json`。详见 `work.md` 的「已知问题」。

## 隐私与素材

- 仓库已排除真实账号、私信、`config.json`、`auth.json`、`.env`。
- 活动资料（场馆、排期、票价）来自历史页面，未持续核验。
- 外部图片与字体沿用原引用，未声明第三方素材授权。

## 更多文档

- `PROJECT.txt`：入口与边界说明
- `work.md`：当前进度、风险、待办
- `docs/工程修复报告.md`：邮箱验证码修复与测试结果
- `docs/邮箱验证方案说明.md`：验证码机制与配置
- `docs/收不到验证码_排查指引.md`：QQ 535 排查

## 本次归档说明（2026-11-29）

- 根目录 `index.html` 是持续迭代的最新原型：兴趣引导页、活动实景配图与详情大图、广场横滑挑选卡、模糊搜索、「发起搭子邀约」直达发帖、津小搭匹配度与介入聊天、「设置 · 账号与安全」邮箱登录。
- **隐私处理**：`docs/0_先看这里.txt` 原件含明文远程桌面密码，按上文「隐私与素材」约定未入库；仓库内改为 `docs/0_先看这里_已脱敏.txt`，服务器地址、管理员账号与密码均替换为占位符，本地原件保持不变。6 个 Chrome 临时 profile、`.look-tmp1/`、`_debug.html`、`previews/_dom_tmp.html` 等调试产物也未上传。
- **安全待办**：`work.md` 已把该密码标记为「视为已泄露」，请尽快在服务器上轮换；后端仍缺会话令牌与接口鉴权，不要直接作为生产服务公网公开。
- `previews/` 是各版本本机预览截图，含设计参考图，仅作过程对照，不代表第三方素材授权。

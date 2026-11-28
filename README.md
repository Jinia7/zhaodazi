# 同频 · 找搭子（SAME FREQ）

面向天津的兴趣搭子社区原型：浏览展览、演唱会、音乐会、话剧、相声、漫展、芭蕾等活动，发帖约人同去，再通过私信联系。

## 当前状态

仓库里有两条互相独立、尚未整合的版本线：

| 版本线 | 位置 | 内容 | 运行方式 |
|---|---|---|---|
| 最新 UI | `index.html` | 响应式单页：首页（天津活动、实景配图、模糊搜索）、帖子广场（横向滑动挑选卡）、私信与津小搭匹配度、我的（兴趣 / 想看 / 账号与安全） | 浏览器直接打开 |
| 原业务版 | `deploy/` | 前端 + Node.js 后端：邮箱验证码登录、共享帖子、私信、管理页 | `node server.js` |

最新 UI 的帖子、私信、兴趣、想看与登录记录都只存在当前浏览器 `localStorage`，不是跨设备共享社区。其中「设置 · 账号与安全」已预留邮箱验证码登录：默认本机演示不发邮件，在面板里填服务器地址后即走 `deploy/server.js` 的四个真实接口。真实跨设备帖子与私信目前只在 `deploy/` 版本里。

## 快速开始

只看设计：

```
用浏览器打开根目录 index.html
```

首页和广场里的头像、封面图引用 Unsplash，字体引用 Google Fonts，离线时图片会隐藏或回退。

运行后端（需要 Node.js，后端只用内置模块，无需 `npm install`）：

```
cd deploy
node server.js
# 访问 http://localhost:3000
```

端口固定为 3000，写在 `deploy/server.js` 顶部。

## 本地演示端口（带演示验证码）

根目录 `index.html` 与历史上部署到 `http://47.114.121.11:3000` 的页面是**两代互不依赖的版本**：线上那份是旧业务前端，改动不会自动同步到该链接。想用 HTTP 地址打开最新版并完整走一遍登录：

```
node scripts/demo-server.js
# 打开 http://127.0.0.1:3001/
```

- 演示验证码固定 `123456`（6 位）。页面右上角有角标，「我的 → 设置 · 账号与安全」里有「一键填入」；本机演示模式下任意 6 位数字也能完成登录。
- 想连接口演示，把 `http://127.0.0.1:3001` 填进面板的「服务器地址」，四个接口会真实请求本地演示服务，错误验证码会被拒绝。
- 只监听 `127.0.0.1`，不发邮件、不落盘、不联网，验证码与用户只在内存里，重启即清空；不托管 `deploy/`、`docs/`、`.git/` 等其它文件。
- 手机同 WiFi 演示：`HOST=0.0.0.0 node scripts/demo-server.js`，访问终端打印的局域网地址。自定义端口/验证码：`PORT=8080 DEMO_CODE=654321 node scripts/demo-server.js`。
- 旧版线上页面里的四位演示码 `1234` 只属于旧前端，不适用于最新版。

## 部署到真实服务器（`http://47.114.121.11:3000`）

这个地址是带真实 `data.json` 数据的 Node 服务（站点目录在服务器 `C:\buddy-server`），仓库里的 `index.html` 不会自动同步过去。在**服务器远程桌面的 PowerShell** 里粘贴执行：

```
irm https://cdn.jsdelivr.net/gh/Jinia7/zhaodazi@main/scripts/deploy-update.ps1 | iex
```

`scripts/deploy-update.ps1` 会：定位站点目录 → 备份原 `index.html`（同时保留 `/index_legacy.html` 入口）→ 从本仓库下载最新版并校验 → 只替换这一个文件 → 打印 `/api/data` 的帖子/用户数确认数据没动。**不修改** `server.js`、`data.json`、`config.json`、`auth.json`，也无需重启服务（静态文件按请求实时读取）。

注意：新版页面是静态原型，帖子 / 私信 / 兴趣仍存浏览器 `localStorage`；真实共享帖子与私信仍在旧业务页 `/index_legacy.html`。要让新版页面读写后端数据库，需要另外做接口对接，不是替换 `index.html` 能完成的。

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
  demo-server.js  本地演示端口：挂最新版页面 + 模拟四个登录接口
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

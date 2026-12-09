# -*- coding: utf-8 -*-
"""第二轮：清理用户可见文案中残留的技术词，以及源码注释。"""
import io, sys

SRC = '用户版页面.html'
OUT = '用户版页面.html'

with io.open(SRC, 'r', encoding='utf-8') as f:
    html = f.read()

REPS = []
def rep(old, new, label, count=1):
    REPS.append((old, new, label, count))

# ---- 用户可见文案 ----
rep('数据也不会上传服务器。接入真实模型时可替换 window.SameFreqAI.generate 接口。',
    '助手消息也不会发给对方。匹配度仅供参考，不代表任何结论。', 'AI 免责声明')
rep("author:String(tp?(tp.author||''):(p.user||'服务器用户')).slice(0,40),",
    "author:String(tp?(tp.author||''):(p.user||'同频用户')).slice(0,40),", '帖子作者兜底')
rep("let lastErr='已切换本机演示';", "let lastErr='暂未连接';", '连接错误提示')
rep("bio:'服务器真实注册用户'", "bio:'同频用户'", '会话简介')
rep("(p.isDemo?'示例帖子':p.isServer?'服务器帖子':'本机帖子')",
    "(p.isDemo?'示例帖子':p.isServer?'同频邀约':'我的邀约')", '帖子类型标签')
rep("(p.isDemo?'版式演示数据，非真实用户发布'\n     :p.isServer?(p.isActivity?'来自真实服务器数据库 · 服务器未记录发布时间':'来自真实服务器数据库 · '+sqTime(p.created))\n     :sqTime(p.created))",
    "(p.isDemo?'示例内容，非真实用户发布'\n     :p.isServer?(p.isActivity?'同频用户分享':'同频用户 · '+sqTime(p.created))\n     :sqTime(p.created))", '帖子来源说明')
rep("let msg='已发布到本机广场';", "let msg='发布成功';", '发布默认提示')
rep("submit.textContent='正在发布到服务器…';", "submit.textContent='正在发布…';", '发布中提示')
rep("if(!r.ok)throw new Error('服务器未确认');", "if(!r.ok)throw new Error('发布未完成');", '发布失败 1')
rep("msg='已发布到服务器，所有访问者可见';", "msg='发布成功，大家都能在广场看到';", '发布成功提示')
rep("feedback.textContent='服务器发布失败，本机保存也失败。内容仍保留在表单中。';",
    "feedback.textContent='发布失败，本机也没能保存。内容仍保留在表单中。';", '发布失败 2')
rep("else msg='服务器发布失败，已保存到本机';", "else msg='发布失败，已保存在你的设备';", '发布失败 3')
rep("if(feedback.textContent.indexOf('服务器发布失败，本机保存也失败')>=0)return;",
    "if(feedback.textContent.indexOf('发布失败，本机也没能保存')>=0)return;", '发布失败判断')
rep('<small>点开看看 · 本机演示</small>', '<small>点开看看</small>', '邀约条提示')
rep("c.srv?'（服务器真实用户）':''", "c.srv?'（同频用户）':''", '会话标签')
rep(":c.srv?'服务器账号 · 消息读写真实数据库'+(c.siteError?'（读取失败：'+c.siteError+'）':'')",
    ":c.srv?'同频用户'" , '会话副标题')
rep("stamp.textContent=chatClock(c.updated)+' · '+(c.srv?'来自真实服务器':'已保存在本机');",
    "stamp.textContent=chatClock(c.updated)+' · '+(c.srv?'同频用户':'已保存在本机');", '消息时间戳')
rep("  ?'这个会话对应服务器上的真实账号。发出的消息会写入服务器数据库，对方在旧版页面也能看到。点顶部匹配度看依据，点 ✦ 让津小搭进聊天提问或给建议；助手消息仅你可见。'\n  :'消息与邀约只保存在当前浏览器，不会发送到服务器。点顶部匹配度看依据，点 ✦ 让津小搭进聊天提问或给建议；助手消息仅你可见。';",
    "  ?'这个会话对应一位同频用户，发出的消息对方可以看到。点顶部匹配度看依据，点 ✦ 让津小搭进聊天提问或给建议；助手消息仅你可见。'\n  :'消息与邀约保存在当前设备。点顶部匹配度看依据，点 ✦ 让津小搭进聊天提问或给建议；助手消息仅你可见。';", '聊天详情提示')
rep("toast('正在发送到服务器…');", "toast('正在发送…');", '发送中提示')
rep("toast(r.ok?'已发送到服务器，对方可见':'发送失败，消息只保存在本机')",
    "toast(r.ok?'已发送':'发送失败，消息只保存在本机')", '发送成功提示')
rep("}else if(c.srv)toast('服务器未连接，消息只保存在本机');",
    "}else if(c.srv)toast('暂时没连上，消息只保存在本机');", '发送失败提示')
rep("toast('请先连接真实服务器，再添加好友');return;", "toast('请先登录，再添加好友');return;", '添加好友前置提示')
rep("toast('请先在「我的 → 设置 · 账号与安全」登录自己的账号');return;",
    "toast('请先在「我的 → 账号设置」登录自己的账号');return;", '添加好友登录提示')
rep("fb.textContent='添加失败，请检查服务器连接。';return;", "fb.textContent='添加失败，请稍后重试。';return;", '添加好友失败提示')
rep("+'<p class=\"cd-sim-note\">'+(mine?'本机演示按钮，不会真的通知对方；真实产品里应由对方本人回应。':'你点选后会保存在本机；示例会话里的邀约仅用于演示。')+'</p>'",
    "+ '<p class=\"cd-sim-note\">'+(mine?'点选后回应会保存在会话里，对方需要你自己确认。':'你点选后会保存在本机；示例会话里的邀约仅供体验。')+'</p>'", '邀约按钮提示')

# ---- 源码注释也清干净 ----
rep('/* 我的页：账号与安全（邮箱验证码登录 + 接服务器配置） */', '/* 我的页：账号设置（邮箱验证码登录） */', '注释1')
rep('/* 真实服务器数据连接状态 */', '/* 数据连接状态 */', '注释2')
rep('      /* 旧版线上后端没有 /api/auth/email，但 send-code / verify-code 是可用的，\n         不能因为状态接口 404 就把登录挡在门外。 */',
    '      /* 状态查询不可用时仍允许走验证码登录，不阻断用户。 */', '注释3')
rep('      /* 旧版后端在邮件发不出去时会直接返回演示码（可能是 4 位），一并把码带回来 */',
    '      /* 兼容服务端随响应返回验证码的情况 */', '注释4')
rep('''/* ================= 真实服务器数据对接 =================
   同源部署 → 自动用当前域名；本地打开 → 设置里填的地址，没填则用默认真服务器。
   只读探测失败自动回落本机演示，不阻断页面。演示端口只用同源，不写真库。 */''',
    '''/* ================= 数据对接 =================
   自动使用当前站点地址；连接失败时页面仍可浏览，不阻断使用。 */''', '注释5')
rep("let siteActive='';   // 真正连通的后端地址，后续所有读写都走它",
    "let siteActive='';   // 当前站点地址，后续所有读写都走它", '注释6')
rep("if(location.protocol==='http:')return location.origin;  // 同源部署",
    "if(location.protocol==='http:')return location.origin;  // 当前站点", '注释7')
rep("return SITE_DEFAULT_BASE;                               // 本地文件打开 → 真服务器",
    "return SITE_DEFAULT_BASE;                               // 本地文件打开时的默认地址", '注释8')
rep('/* 本地预览常用临时 http 服务，此时同源没有 /api/data；自动再试一次真服务器。 */',
    '/* 本地预览时同源可能没有数据接口，自动再试一次默认地址。 */', '注释9')
rep("if(!base)return Promise.reject(new Error('当前为本机演示'));",
    "if(!base)return Promise.reject(new Error('暂未连接'));", '注释10')
rep('/* 服务器帖子是旧业务页的形状；新版帖子带 tp 扩展字段，读时可无损还原，旧页忽略 tp 仍能显示。 */',
    '/* 兼容旧版帖子数据结构，读取时无损还原。 */', '注释11')
rep('/* 好友 = 服务器真实账号 + 本地标记（只存账号，不留他人资料副本） */',
    '/* 好友 = 已注册账号 + 本地标记（只存账号，不留他人资料副本） */', '注释12')
rep('/* 服务器真实账号 → 私信会话；每次连接重建，不写 localStorage 留他人账号副本。 */',
    '/* 已注册账号 → 私信会话；每次连接重建，不在本机留存他人资料副本。 */', '注释13')
rep('   /* 服务器会话的历史消息不留在浏览器，连上后重新向服务器拉取 */',
    '   /* 会话历史连上后重新读取，不在本机留存他人消息 */', '注释14')
rep('   资料与标记都由用户在本机填写/点选，存 localStorage；不生成虚构用户或虚构标记。 */',
    '   资料与标记都由用户自己填写/点选；不生成虚构用户或虚构标记。 */', '注释15')
rep('   真实会话、消息、邀约、资料全部由用户在本机创建，保存在 localStorage。 */',
    '   会话、消息、邀约、资料全部由用户自己创建。 */', '注释16')
rep('/* 启动后异步探测真后端：成功则广场 / 私信改用真实数据库，失败自动回落本机演示 */',
    '/* 启动后自动连接站点数据，失败时页面仍可浏览 */', '注释17')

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

with io.open(OUT, 'w', encoding='utf-8') as f:
    f.write(html)

print('生成完成：%s (%d 字节)' % (OUT, len(html.encode('utf-8'))))
for term in ['服务器', '数据库', '后端', '本机演示', '接口', '部署', 'localhost', '脚本']:
    print('  残留 %-8s : %d' % (term, html.count(term)))

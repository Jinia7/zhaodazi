# -*- coding: utf-8 -*-
"""第三轮：默认隐藏示例数据，清理原型占位说明，让页面像真实产品。"""
import io, sys

P = '用户版页面.html'
with io.open(P, 'r', encoding='utf-8') as f:
    html = f.read()

REPS = []
def rep(old, new, label, count=1):
    REPS.append((old, new, label, count))

# 1) 示例帖子默认关闭，且不再暴露开关
rep("const SQ_DEMO_KEY='samefreq_square_demo_v1';\nlet sqShowDemo=true;\ntry{sqShowDemo=localStorage.getItem(SQ_DEMO_KEY)!=='0';}catch(e){}",
    "const SQ_DEMO_KEY='samefreq_square_demo_v1';\nlet sqShowDemo=false;   // 面向用户：默认不展示示例内容", '示例帖子默认关闭')
rep("toast(sqShowDemo?'已显示示例帖子':'已隐藏示例帖子');",
    "toast(sqShowDemo?'已显示推荐内容':'已隐藏推荐内容');", '示例帖子开关提示')
rep(""" const note=sqTab==='posts'?'这里只显示你在当前浏览器真实发布的帖子。'
   :sqTab==='saved'?'已挑选的卡片保存在当前浏览器，不与其他设备同步。'
   :'广场展示用户发布的帖子；标「示例」的是版式演示数据，不是真实用户，也不代表线上社区。你发布的帖子只保存在此浏览器。';
 document.getElementById('sqNote').innerHTML=sqEscape(note)
   +'<button class="sq-note-btn" type="button" onclick="toggleSquareDemo()">'+(sqShowDemo?'隐藏示例帖子':'显示示例帖子')+'</button>';""",
    """ const note=sqTab==='posts'?'这里是大家发布的邀约，看到感兴趣的就聊两句，也可以自己发一条。'
   :sqTab==='saved'?'挑中的邀约会收在这里，方便以后再看。'
   :'广场里都是大家发布的邀约，不把活动资料混进来。发起邀约前请勿填写手机号、住址等敏感信息。';
 document.getElementById('sqNote').innerHTML=sqEscape(note);""", '广场说明人话化并移除示例开关')
rep("'广场只展示用户发布的帖子，不把活动资料混进来。<br>示例帖子可在上方一键隐藏。'",
    "'广场里都是大家发布的邀约，不把活动资料混进来。'", '空广场提示')
rep("(p.isDemo?'示例帖子：':'用户帖子：')+p.title", "'邀约：'+p.title", '卡片无障碍标签')
rep("(p.isDemo?'示例':'本机')", "'我的'", '卡片角标')

# 2) 示例会话默认关闭，移除入口按钮
rep('        <button type="button" class="danger" id="chatClearDemo" onclick="clearDemoChats()">清空示例会话</button>\n', '', '移除示例会话按钮')
rep("if(!chatState.demoCleared&&!chatState.conversations.length)chatState.conversations=chatDemoSeed();",
    "chatState.conversations=chatState.conversations.filter(c=>!c.demo); chatState.demoCleared=true;", '不再注入示例会话')
rep(" renderChats();sqLayout();toast(chatHasDemo()?'已载入示例会话（仅演示）':'已清空示例会话');",
    " renderChats();sqLayout();toast(chatHasDemo()?'已载入示例内容':'已清空示例内容');", '示例会话切换提示')
rep(" document.getElementById('chatClearDemo').textContent=chatHasDemo()?'清空示例会话':'载入示例会话（演示）';\n", '', '移除按钮文字更新')
rep("""  document.getElementById('chatDemoNote').innerHTML=chatHasDemo()
  ? '<b>示例会话</b>：标「演示」的会话仅供体验，不是真实用户；你新建的会话不带此标记。'
  : '当前没有示例会话，你新建的会话会保存在这个设备。';""",
    """  document.getElementById('chatDemoNote').innerHTML=chatHasDemo()
  ? '标「演示」的会话仅供体验，不是真实用户；你新建的会话不带此标记。'
  : '你新建的会话和消息会保存在这个设备。';""", '会话区说明')
rep("toast(chatHasDemo?'", "toast(chatHasDemo?'", '占位不改', 0)
rep("'示例内容，非真实用户发布'", "'内容来自示例数据'", '详情来源')

# 3) 注释里的原型痕迹
rep('''/* 示例会话的对话文案唯一来源：chatDemoSeed() 生成、旧本地数据迁移都读这里，
   全部为中文，避免出现英文演示句子。 */''',
    '''/* 示例会话文案（面向用户默认不展示，仅保留内部兼容） */''', '示例会话注释1')
rep("]; // 版式示意配图，示例会话均标注「演示」，不代表真实用户", "]; // 内部示例配图", '示例会话注释2')
rep(" // 第 3 条放一枚「我发出、待回应」的演示邀约，便于直接体验状态流转", " // 内部示例：待回应邀约", '示例会话注释3')
rep(" // 第 4 条放一枚「对方发来、等我回应」的演示邀约，形成双向邀约体验", " // 内部示例：等我回应的邀约", '示例会话注释4')
rep('''/* 版式演示帖子：明确标注「示例」，不是真实用户；可一键隐藏。
   真实用户帖子 = 你在本机「发个帖子」发布的内容（sqState.posts）。 */''',
    '''/* 内部示例帖子（面向用户默认不展示） */''', '示例帖子注释')

errors = []
for old, new, label, expect in REPS:
    if expect == 0:
        continue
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

print('第三轮完成：%d 字节' % len(html.encode('utf-8')))
for term in ['服务器', '数据库', '后端', '本机演示', '接口', '示例帖子', '示例会话', '版式演示']:
    print('  残留 %-8s : %d' % (term, html.count(term)))

# -*- coding: utf-8 -*-
"""修复 PWA 全屏模式下状态栏遮挡顶部内容的问题（安全区适配）。
只改 CSS，不动任何功能 JS。可重复运行（有标记则跳过）。"""
import io, os

ROOT = os.path.dirname(os.path.abspath(__file__))
UI = os.path.join(ROOT, '用户版页面.html')
s = io.open(UI, encoding='utf-8').read()

if 'SF_SAFEAREA_2026' in s:
    print('已注入过，跳过')
    raise SystemExit(0)

# 1) 主顶部栏：内容下移到安全区，背景延伸到状态栏下方
old = '.topbar{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.94);'
new = ('.topbar{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.94);\n'
       '  padding-top:env(safe-area-inset-top);')
assert old in s, 'topbar 锚点未找到'
s = s.replace(old, new, 1)

# 2) topbar-in 底部留白不变，顶部随安全区已经下移；桌面端不受影响

# 3) 广场 / 私聊 / 聊天详情：原来固定 30px 顶部留白，全屏下不够
old2 = '#squareView{max-width:390px;margin:0 auto;padding:30px 30px 118px;overflow:visible}'
new2 = '#squareView{max-width:390px;margin:0 auto;padding:calc(30px + env(safe-area-inset-top)) 30px 118px;overflow:visible}'
assert old2 in s, 'squareView 锚点未找到'
s = s.replace(old2, new2, 1)

old3 = '.chat-view{max-width:390px;margin:0 auto;padding:30px 26px 118px;overflow:visible}'
new3 = '.chat-view{max-width:390px;margin:0 auto;padding:calc(30px + env(safe-area-inset-top)) 26px 118px;overflow:visible}'
assert old3 in s, 'chat-view 锚点未找到'
s = s.replace(old3, new3, 1)

# 4) 新消息横幅：从状态栏下方弹出
old4 = '.sf-notice{position:fixed;left:50%;top:14px;'
new4 = '.sf-notice{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));'
assert old4 in s, 'sf-notice 锚点未找到'
s = s.replace(old4, new4, 1)

# 5) 兴趣引导层已有 safe-area，确认不重复；其他弹窗居中不受影响

# 加标记，便于幂等与验收
s = s.replace('<meta charset="UTF-8">',
              '<meta charset="UTF-8">\n<!-- SF_SAFEAREA_2026 -->', 1)

io.open(UI, 'w', encoding='utf-8', newline='\n').write(s)
print('已注入安全区适配（SF_SAFEAREA_2026）')

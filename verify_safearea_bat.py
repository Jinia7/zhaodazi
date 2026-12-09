# -*- coding: utf-8 -*-
"""确认升级脚本内嵌界面包含安全区修复 + 微信引导"""
import re, io, base64
s = io.open('一键添加桌面图标_双击运行.bat', encoding='utf-8').read()
m = re.search(r'del /q "C:\\buddy-server\\_ui6\.b64" >nul 2>&1\r?\n(.*?)\r?\npowershell', s, re.S)
if not m:
    print('FAIL 找不到内嵌界面数据')
    raise SystemExit(1)
b64 = ''.join(re.findall(r'echo\|set /p="([A-Za-z0-9+/=]*)"', m.group(1)))
d = base64.b64decode(b64).decode('utf-8')
checks = [
    ('安全区修复标记', 'SF_SAFEAREA_2026' in d),
    ('顶部栏 padding-top', 'padding-top:env(safe-area-inset-top)' in d),
    ('广场页安全区', 'padding:calc(30px + env(safe-area-inset-top)) 30px' in d),
    ('聊天页安全区', 'padding:calc(30px + env(safe-area-inset-top)) 26px' in d),
    ('消息横幅安全区', 'top:calc(14px + env(safe-area-inset-top))' in d),
    ('微信引导仍在', 'MicroMessenger' in d),
    ('与本地界面一致', d == io.open('用户版页面.html', encoding='utf-8').read()),
]
p = 0
for n, ok in checks:
    print('PASS ' if ok else 'FAIL ', n)
    p += ok
print('通过 %d/%d' % (p, len(checks)))
raise SystemExit(0 if p == len(checks) else 1)

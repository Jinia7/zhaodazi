# -*- coding: utf-8 -*-
"""确认升级脚本内嵌的界面文件确实包含微信修复逻辑"""
import re, io, base64
s = io.open('一键添加桌面图标_双击运行.bat', encoding='utf-8').read()
m = re.search(r'del /q "C:\\buddy-server\\_ui6\.b64" >nul 2>&1\r?\n(.*?)\r?\npowershell', s, re.S)
if not m:
    print('FAIL 找不到内嵌界面数据')
    raise SystemExit(1)
b64 = ''.join(re.findall(r'echo\|set /p="([A-Za-z0-9+/=]*)"', m.group(1)))
d = base64.b64decode(b64).decode('utf-8')
checks = [
    ('微信检测 MicroMessenger', 'MicroMessenger' in d),
    ('应用内浏览器检测 inApp', 'function inApp()' in d),
    ('文案引导在浏览器中打开', '在浏览器中打开' in d),
    ('按钮 id sfInstallBtn', 'id="sfInstallBtn"' in d),
    ('load 时机修复', "document.readyState==='complete'" in d),
    ('与本地界面一致', d == io.open('用户版页面.html', encoding='utf-8').read()),
]
p = 0
for n, ok in checks:
    print('PASS ' if ok else 'FAIL ', n)
    p += ok
print('通过 %d/%d' % (p, len(checks)))
raise SystemExit(0 if p == len(checks) else 1)

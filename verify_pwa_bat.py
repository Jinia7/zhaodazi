# -*- coding: utf-8 -*-
import re, io, base64, os
ROOT = os.path.dirname(os.path.abspath(__file__))
s = io.open(os.path.join(ROOT, '一键添加桌面图标_双击运行.bat'), encoding='utf-8').read()

def grab(marker):
    pat = r'del /q "C:\\buddy-server\\' + re.escape(marker) + r'" >nul 2>&1\r?\n(.*?)\r?\npowershell'
    m = re.search(pat, s, re.S)
    if not m:
        return None
    return ''.join(re.findall(r'echo\|set /p="([A-Za-z0-9+/=]*)"', m.group(1)))

pairs = [
    ('_sv6.b64', '管理端口发布/server.js'),
    ('_ui6.b64', '用户版页面.html'),
    ('_mf6.b64', 'pwa/manifest.json'),
    ('_i1_6.b64', 'pwa/icon-192.png'),
    ('_i2_6.b64', 'pwa/icon-512.png'),
]
ok = True
for marker, orig in pairs:
    b = grab(marker)
    d = base64.b64decode(b) if b else b''
    src = io.open(os.path.join(ROOT, orig), 'rb').read()
    match = d == src
    print(('PASS ' if match else 'FAIL ') + marker + ' 解码 ' + str(len(d)) + ' / 原文件 ' + str(len(src)))
    if not match:
        ok = False
print('全部内嵌文件完整:', ok)
print('脚本大小:', len(s.encode('utf-8')), '字节')

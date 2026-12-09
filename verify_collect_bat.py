# -*- coding: utf-8 -*-
import re, io, base64
s = io.open('一键接入收款码_双击运行.bat', encoding='utf-8').read()

def grab(marker):
    pat = r'del /q "C:\\buddy-server\\' + marker + r'" >nul 2>&1\r?\n(.*?)\r?\npowershell'
    m = re.search(pat, s, re.S)
    return ''.join(re.findall(r'echo\|set /p="([A-Za-z0-9+/=]*)"', m.group(1))) if m else None

checks = [('_sv5.b64', '管理端口发布/server.js', b'/api/collect/config'),
          ('_ui5.b64', '用户版页面.html', b'avs-qrbox')]
ok = True
for marker, orig, needle in checks:
    b = grab(marker)
    d = base64.b64decode(b) if b else b''
    src = io.open(orig, 'rb').read()
    match = (d == src)
    print(marker, '完整:', match, '长度', len(d), '含标记:', needle in d)
    ok = ok and match and (needle in d)
print('结论:', 'PASS' if ok else 'FAIL')

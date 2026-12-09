# -*- coding: utf-8 -*-
"""校验一键升级脚本里内嵌的 base64 与源文件完全一致。"""
import base64, io, re

bat = io.open('一键升级头像装扮与收款_双击运行.bat', encoding='utf-8').read()

def grab(marker):
    # 从 del 到对应的 powershell 解码行之间，收集所有 echo|set /p="..."，注意文件里是 CRLF
    start = bat.find('del /q "C:\\buddy-server\\' + marker + '"')
    if start < 0:
        return None
    end = bat.find('powershell -NoProfile', start)
    if end < 0:
        return None
    chunk = bat[start:end]
    return ''.join(re.findall(r'echo\|set /p="([A-Za-z0-9+/=]*)"', chunk))

ok = True
for marker, orig in [('_sv4.b64', '管理端口发布/server.js'), ('_ui4.b64', '用户版页面.html')]:
    b = grab(marker)
    if not b:
        print('MISS', marker); ok = False; continue
    decoded = base64.b64decode(b)
    src = io.open(orig, 'rb').read()
    same = decoded == src
    print(marker, 'decoded=%d orig=%d MATCH=%s' % (len(decoded), len(src), same))
    ok = ok and same
for kw in ['OK1:', 'OK7:', '/api/chat/unread', 'SF_NOTIFY_2026', '收款设置']:
    print('包含', kw, kw in bat)
    ok = ok and (kw in bat)
print('RESULT', 'OK' if ok else 'FAIL')

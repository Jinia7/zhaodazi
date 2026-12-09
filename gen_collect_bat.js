/* 生成 ⑦ 一键升级脚本：收款码方案（个人收款码，无需签约）
   更新 server.js + index.html；保留原有未读/装扮/收款功能；数据、邮箱、管理密码不动 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const serverB64 = fs.readFileSync(ROOT + '管理端口发布/server.js').toString('base64');
const uiB64 = fs.readFileSync(ROOT + '用户版页面.html').toString('base64');
const out = ROOT + '一键接入收款码_双击运行.bat';

const L = [];
const A = s => L.push(s);
A('@echo off');
A('chcp 65001 >nul');
A('title 同频 - 接入收款码');
A('echo ============================================');
A('echo   同频  收款码接入（个人收款码，无需签约）');
A('echo ============================================');
A('echo.');
A('echo 如果弹出"用户账户控制"窗口，请点"是"');
A('echo 数据、邮箱配置、管理密码、已有收款密钥都不会改动');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server" mkdir "C:\\buddy-server"');

A('echo 正在写入新版后端（收款码接口）...');
A('del /q "C:\\buddy-server\\_sv5.b64" >nul 2>&1');
for (let i = 0; i < serverB64.length; i += 800) {
  A('echo|set /p="' + serverB64.slice(i, i + 800) + '">>"C:\\buddy-server\\_sv5.b64"');
}
A('powershell -NoProfile -Command "$b=[IO.File]::ReadAllText(\'C:\\buddy-server\\_sv5.b64\');[IO.File]::WriteAllBytes(\'C:\\buddy-server\\server.js\',[Convert]::FromBase64String($b));Write-Host (\'OK1: 后端已写入 \'+(Get-Item \'C:\\buddy-server\\server.js\').Length+\' 字节\')"');
A('del /q "C:\\buddy-server\\_sv5.b64" >nul 2>&1');

A('echo 正在写入新版界面（收款码付款弹窗）...');
A('del /q "C:\\buddy-server\\_ui5.b64" >nul 2>&1');
for (let i = 0; i < uiB64.length; i += 800) {
  A('echo|set /p="' + uiB64.slice(i, i + 800) + '">>"C:\\buddy-server\\_ui5.b64"');
}
A('powershell -NoProfile -Command "$b=[IO.File]::ReadAllText(\'C:\\buddy-server\\_ui5.b64\');[IO.File]::WriteAllBytes(\'C:\\buddy-server\\index.html\',[Convert]::FromBase64String($b));Write-Host (\'OK2: 界面已写入 \'+(Get-Item \'C:\\buddy-server\\index.html\').Length+\' 字节\')"');
A('del /q "C:\\buddy-server\\_ui5.b64" >nul 2>&1');

A('echo 正在重启服务（约 10 秒）...');
A('taskkill /F /IM node.exe >nul 2>&1');
A('timeout /t 2 >nul');
A('if exist "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" start "" "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" "C:\\buddy-server\\server.js"');
A('if exist "C:\\Program Files\\nodejs\\node.exe" start "" "C:\\Program Files\\nodejs\\node.exe" "C:\\buddy-server\\server.js"');
A('timeout /t 6 >nul');

A('echo.');
A('echo 正在验证...');
A('powershell -NoProfile -Command "'
  + "try{$p=iwr 'http://localhost:3000/api/collect/config' -UseBasicParsing -TimeoutSec 10;$j=$p.Content|ConvertFrom-Json;Write-Host ('OK3: 收款码接口已生效 ok='+$j.ok)}catch{Write-Host ('CHECK3: '+$_.Exception.Message)};"
  + "try{$c=(iwr 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK4: 付款弹窗已生效 收款码='+$c.Contains('avs-qrbox')+' 确认解锁='+$c.Contains('avsCollectConfirm'))}catch{Write-Host ('CHECK4: '+$_.Exception.Message)};"
  + "try{$a=iwr 'http://localhost:3000/admin.html' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK5: 管理页收款码设置已生效 '+$a.Content.Contains('收款码设置'))}catch{Write-Host ('CHECK5: '+$_.Exception.Message)};"
  + "try{$d=iwr 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK6: 用户数据完好 '+$d.Content.Length+' 字节')}catch{Write-Host ('CHECK6: '+$_.Exception.Message)};"
  + "try{$u=iwr 'http://localhost:3000/api/chat/unread?me=check' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK7: 未读消息功能仍在 ok='+$u.Content.Contains('ok'))}catch{Write-Host ('CHECK7: '+$_.Exception.Message)}"
  + '"');
A('echo.');
A('echo ============================================');
A('echo  看到 OK1-OK7 就成功了，请把窗口截图发给助手');
A('echo  下一步：打开 /admin.html - 收款码，上传你的支付宝收款码');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');

const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const serverSrc = ROOT + '管理端口发布/server.js';
const uiSrc = ROOT + '用户版页面.html';
const out = ROOT + '一键更新好友功能_双击运行.bat';

const serverB64 = fs.readFileSync(serverSrc).toString('base64');
const uiB64 = fs.readFileSync(uiSrc).toString('base64');

const L = [];
const A = s => L.push(s);
A('@echo off');
A('chcp 65001 >nul');
A('title 同频 - 一键更新好友功能');
A('echo ============================================');
A('echo   同频 好友功能升级（真实申请 + 私信送达）');
A('echo ============================================');
A('echo.');
A('echo 如果弹出“用户账户控制”窗口，请点“是”');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server" mkdir "C:\\buddy-server"');

// ---- 写入后端 server.js ----
A('echo 正在写入新版后端（好友申请 + 私信送达）...');
A('del /q "C:\\buddy-server\\_sv.b64" >nul 2>&1');
for (let i = 0; i < serverB64.length; i += 800) {
  A('echo|set /p="' + serverB64.slice(i, i + 800) + '">>"C:\\buddy-server\\_sv.b64"');
}
A('powershell -NoProfile -Command "$b=[IO.File]::ReadAllText(\'C:\\buddy-server\\_sv.b64\');[IO.File]::WriteAllBytes(\'C:\\buddy-server\\server.js\',[Convert]::FromBase64String($b));Write-Host (\'OK1: 后端已写入 \'+(Get-Item \'C:\\buddy-server\\server.js\').Length+\' 字节\')"');
A('del /q "C:\\buddy-server\\_sv.b64" >nul 2>&1');

// ---- 写入前端 index.html ----
A('echo 正在写入新版界面（好友申请入口）...');
A('del /q "C:\\buddy-server\\_ui2.b64" >nul 2>&1');
for (let i = 0; i < uiB64.length; i += 800) {
  A('echo|set /p="' + uiB64.slice(i, i + 800) + '">>"C:\\buddy-server\\_ui2.b64"');
}
A('powershell -NoProfile -Command "$b=[IO.File]::ReadAllText(\'C:\\buddy-server\\_ui2.b64\');[IO.File]::WriteAllBytes(\'C:\\buddy-server\\index.html\',[Convert]::FromBase64String($b));Write-Host (\'OK2: 界面已写入 \'+(Get-Item \'C:\\buddy-server\\index.html\').Length+\' 字节\')"');
A('del /q "C:\\buddy-server\\_ui2.b64" >nul 2>&1');

// ---- 重启服务（保留数据文件，只重启进程）----
A('echo 正在重启服务...');
A('taskkill /F /IM node.exe >nul 2>&1');
A('timeout /t 2 >nul');
A('if exist "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" start "" "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" "C:\\buddy-server\\server.js"');
A('if exist "C:\\Program Files\\nodejs\\node.exe" start "" "C:\\Program Files\\nodejs\\node.exe" "C:\\buddy-server\\server.js"');
A('timeout /t 6 >nul');

// ---- 验证 ----
A('echo.');
A('echo 正在验证...');
A('powershell -NoProfile -Command "try{$r=iwr \'http://localhost:3000/api/friends?me=check@qq.com\' -UseBasicParsing -TimeoutSec 10;Write-Host (\'OK3: 好友接口已生效 \'+$r.Content)}catch{Write-Host (\'CHECK3: \'+$_.Exception.Message)};try{$c=(iwr \'http://localhost:3000/\' -UseBasicParsing -TimeoutSec 10).Content; Write-Host (\'OK4: 新界面已生效 \'+$c.Contains(\'SF_FRIEND_REAL_2026\'))}catch{Write-Host (\'CHECK4: \'+$_.Exception.Message)};try{$d=iwr \'http://localhost:3000/api/data\' -UseBasicParsing -TimeoutSec 10;Write-Host (\'OK5: 用户数据完好 \'+$d.Content.Length+\'字节\')}catch{Write-Host (\'CHECK5: \'+$_.Exception.Message)}"');
A('echo.');
A('echo ============================================');
A('echo  完成后请把这个窗口截图发给助手');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n'), 'utf8');
console.log('WROTE:', out);
console.log('SIZE:', fs.statSync(out).size, 'lines:', L.length);
console.log('serverB64:', serverB64.length, 'uiB64:', uiB64.length);

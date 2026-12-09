/* 生成「添加到桌面」一键升级脚本
   更新 server.js(MIME) + index.html(PWA) + manifest.json + 两个图标
   不动数据、邮箱、管理密码、收款配置 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const serverB64 = fs.readFileSync(ROOT + '管理端口发布/server.js').toString('base64');
const uiB64 = fs.readFileSync(ROOT + '用户版页面.html').toString('base64');
const mfB64 = fs.readFileSync(ROOT + 'pwa/manifest.json').toString('base64');
const i192B64 = fs.readFileSync(ROOT + 'pwa/icon-192.png').toString('base64');
const i512B64 = fs.readFileSync(ROOT + 'pwa/icon-512.png').toString('base64');
const out = ROOT + '一键添加桌面图标_双击运行.bat';

const L = [];
const A = s => L.push(s);
function writeB64(varName, path, label, dummy, b64) {
  A('del /q "C:\\buddy-server\\' + varName + '" >nul 2>&1');
  for (let i = 0; i < b64.length; i += 800) {
    A('echo|set /p="' + b64.slice(i, i + 800) + '">>"C:\\buddy-server\\' + varName + '"');
  }
  A('powershell -NoProfile -Command "$b=[IO.File]::ReadAllText(\'C:\\buddy-server\\' + varName + '\');[IO.File]::WriteAllBytes(\'' + path + '\',[Convert]::FromBase64String($b))"');
  A('del /q "C:\\buddy-server\\' + varName + '" >nul 2>&1');
}

A('@echo off');
A('chcp 65001 >nul');
A('title 同频 - 添加桌面图标');
A('echo ============================================');
A('echo   同频  添加到手机桌面（像 App 一样打开）');
A('echo ============================================');
A('echo.');
A('echo 如果弹出"用户账户控制"窗口，请点"是"');
A('echo 数据、邮箱配置、管理密码、收款设置都不会改动');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server" mkdir "C:\\buddy-server"');
A('if not exist "C:\\buddy-server\\pwa" mkdir "C:\\buddy-server\\pwa"');

A('echo 正在更新后端...');
writeB64('_sv6.b64', 'C:\\buddy-server\\server.js', '后端', 0, serverB64);
A('echo OK1: 后端已更新');

A('echo 正在更新界面（桌面图标支持）...');
writeB64('_ui6.b64', 'C:\\buddy-server\\index.html', '界面', 0, uiB64);
A('echo OK2: 界面已更新');

A('echo 正在写入桌面配置信息...');
writeB64('_mf6.b64', 'C:\\buddy-server\\manifest.json', '配置', 0, mfB64);
writeB64('_i1_6.b64', 'C:\\buddy-server\\pwa\\icon-192.png', '图标1', 0, i192B64);
writeB64('_i2_6.b64', 'C:\\buddy-server\\pwa\\icon-512.png', '图标2', 0, i512B64);
A('echo OK3: 图标与配置已写入');

A('echo 正在重启服务（约 10 秒）...');
A('taskkill /F /IM node.exe >nul 2>&1');
A('timeout /t 2 >nul');
A('if exist "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" start "" "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" "C:\\buddy-server\\server.js"');
A('if exist "C:\\Program Files\\nodejs\\node.exe" start "" "C:\\Program Files\\nodejs\\node.exe" "C:\\buddy-server\\server.js"');
A('timeout /t 6 >nul');

A('echo.');
A('echo 正在验证...');
A('powershell -NoProfile -Command "'
  + "try{$c=(iwr 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK4: 界面已生效 桌面标记='+$c.Contains('SF_PWA_2026')+' 图标链接='+$c.Contains('apple-touch-icon'))}catch{Write-Host ('CHECK4: '+$_.Exception.Message)};"
  + "try{$m=iwr 'http://localhost:3000/manifest.json' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK5: 桌面配置已生效 名称='+($m.Content|ConvertFrom-Json).short_name)}catch{Write-Host ('CHECK5: '+$_.Exception.Message)};"
  + "try{$i=iwr 'http://localhost:3000/pwa/icon-192.png' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK6: 图标已生效 '+$i.RawContentLength+' 字节')}catch{Write-Host ('CHECK6: '+$_.Exception.Message)};"
  + "try{$d=iwr 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK7: 用户数据完好 '+$d.Content.Length+' 字节')}catch{Write-Host ('CHECK7: '+$_.Exception.Message)}"
  + '"');
A('echo.');
A('echo ============================================');
A('echo  看到 OK1-OK7 就成功了，请把窗口截图发给助手');
A('echo  下一步：手机浏览器打开网站 - 菜单 - 添加到主屏幕');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');

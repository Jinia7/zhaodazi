/* 生成「接入 Vibe Pay 即刻收」一键脚本：替换 server.js + index.html，重启服务；备份原文件，不动数据/邮箱/密码 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const jsB64 = fs.readFileSync(ROOT + '管理端口发布/server.js').toString('base64');
const uiB64 = fs.readFileSync(ROOT + '用户版页面.html').toString('base64');
const out = ROOT + '一键接入VibePay即刻收_双击运行.bat';

const L = [];
const A = s => L.push(s);
function writeB64(varName, path, b64) {
  A('del /q "C:\\buddy-server\\' + varName + '" >nul 2>&1');
  for (let i = 0; i < b64.length; i += 800) {
    A('echo|set /p="' + b64.slice(i, i + 800) + '">>"C:\\buddy-server\\' + varName + '"');
  }
  A(`powershell -NoProfile -Command "$b=[IO.File]::ReadAllText('C:\\buddy-server\\${varName}');[IO.File]::WriteAllBytes('${path}',[Convert]::FromBase64String($b))"`);
  A('del /q "C:\\buddy-server\\' + varName + '" >nul 2>&1');
}

A('@echo off');
A('chcp 65001 >nul');
A('title 同频 - 接入 Vibe Pay 即刻收');
A('echo ============================================');
A('echo   同频  接入 Vibe Pay 即刻收');
A('echo ============================================');
A('echo.');
A('echo 新增「即刻收」收款模式：卖数字权益，无需网站备案');
A('echo 原有手机网站支付、收款码模式都保留，不冲突');
A('echo 会重启一次服务（约 10 秒），数据/账号/邮箱/密码都不动');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server\\server.js" (');
A('  echo 找不到 C:\\buddy-server\\server.js，请确认在服务器电脑上运行');
A('  pause');
A('  exit /b 1');
A(')');
A('echo 正在备份原文件...');
A('copy /y "C:\\buddy-server\\server.js" "C:\\buddy-server\\server.js.bak_before_nowpay" >nul');
A('copy /y "C:\\buddy-server\\index.html" "C:\\buddy-server\\index.html.bak_before_nowpay" >nul');
A('echo 正在更新收款服务...');
writeB64('_np12.b64', 'C:\\buddy-server\\server.js', jsB64);
A('echo 正在更新页面...');
writeB64('_ui12.b64', 'C:\\buddy-server\\index.html', uiB64);
A('echo OK1: 服务与页面已更新');
A('echo.');
A('echo 正在重启服务（约 10 秒）...');
A('taskkill /F /IM node.exe >nul 2>&1');
A('ping -n 3 127.0.0.1 >nul 2>&1');
A('if exist "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" start "" "C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe" "C:\\buddy-server\\server.js"');
A('if exist "C:\\Program Files\\nodejs\\node.exe" start "" "C:\\Program Files\\nodejs\\node.exe" "C:\\buddy-server\\server.js"');
A('ping -n 6 127.0.0.1 >nul 2>&1');
A('echo.');
A('echo 正在验证...');
A('powershell -NoProfile -Command "'
  + "try{$c=(iwr 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK2: 网站正常 页面='+$c.Length+' 字节')}catch{Write-Host ('CHECK2: '+$_.Exception.Message)};"
  + "try{$p=(iwr 'http://localhost:3000/api/pay/config' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK3: 支付状态='+$p.Substring(0,[Math]::Min(120,$p.Length)))}catch{Write-Host ('CHECK3: '+$_.Exception.Message)};"
  + "try{$d=(iwr 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK4: 用户数据完好 '+$d.Length+' 字节')}catch{Write-Host ('CHECK4: '+$_.Exception.Message)};"
  + "try{$a=(iwr 'http://localhost:3000/admin.html' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK5: 管理页正常 即刻收设置='+$a.Contains('nowpayProduct'))}catch{Write-Host ('CHECK5: '+$_.Exception.Message)}"
  + '"');
A('echo.');
A('echo ============================================');
A('echo  看到 OK1 / OK2 / OK3 / OK4 / OK5(True) 就成功了');
A('echo  下一步：打开管理页 - 收款设置 - 填「即刻收」商品 ID');
A('echo  万一网站打不开：把 server.js.bak_before_nowpay 改名回 server.js');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');

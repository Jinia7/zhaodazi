/* 生成「切换手机网站支付接口」一键脚本：替换 server.js + 重启服务，不动数据/配置 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const jsB64 = fs.readFileSync(ROOT + '管理端口发布/server.js').toString('base64');
const out = ROOT + '一键切换手机网站支付接口_双击运行.bat';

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
A('title 同频 - 切换手机网站支付接口');
A('echo ============================================');
A('echo   同频  切换「手机网站支付」接口');
A('echo ============================================');
A('echo.');
A('echo 把下单方式改成和已申请的「手机网站支付」一致');
A('echo 会重启一次服务（约 10 秒），数据/账号/收款设置都不动');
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
A('copy /y "C:\\buddy-server\\server.js" "C:\\buddy-server\\server.js.bak_wap" >nul');
A('echo 正在更新收款方式...');
writeB64('_wap11.b64', 'C:\\buddy-server\\server.js', jsB64);
A('echo OK1: 收款方式已更新');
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
  + "try{$p=(iwr 'http://localhost:3000/api/pay/config' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK3: 收款设置完好 '+$p)}catch{Write-Host ('CHECK3: '+$_.Exception.Message)};"
  + "try{$d=(iwr 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK4: 用户数据完好 '+$d.Length+' 字节')}catch{Write-Host ('CHECK4: '+$_.Exception.Message)}"
  + '"');
A('echo.');
A('echo ============================================');
A('echo  看到 OK1 / OK2 / OK3 / OK4 就成功了');
A('echo  万一网站打不开：把 C:\\buddy-server\\server.js.bak_wap');
A('echo  改名回 server.js 后重新双击本脚本即可还原。');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');

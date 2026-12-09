/* 生成「登录入口收进设置」一键脚本：只替换 index.html，不重启服务、不碰数据/邮箱/密码/收款配置 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const uiB64 = fs.readFileSync(ROOT + '用户版页面.html').toString('base64');
const out = ROOT + '一键收起头像下登录入口_双击运行.bat';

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
A('title 同频 - 登录入口收进设置');
A('echo ============================================');
A('echo   同频  登录入口收进「设置」');
A('echo ============================================');
A('echo.');
A('echo 本次只更新页面：头像下方不再显示登录卡，登录/状态统一放进设置');
A('echo 不会重启服务，数据、邮箱、管理密码、收款设置都不改动');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server" mkdir "C:\\buddy-server"');
A('echo 正在更新页面...');
writeB64('_ui9.b64', 'C:\\buddy-server\\index.html', uiB64);
A('echo OK1: 页面已更新');
A('echo.');
A('echo 正在验证...');
A('powershell -NoProfile -Command "'
  + "try{$c=(iwr 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK2: 新页面已生效 标记='+$c.Contains('SF_LOGIN_IN_SETTINGS_2026')+' 头像下登录卡='+$c.Contains('pfLoginBar')+' 设置入口='+$c.Contains('pfAccountSub'))}catch{Write-Host ('CHECK2: '+$_.Exception.Message)};"
  + "try{$d=iwr 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK3: 用户数据完好 '+$d.Content.Length+' 字节')}catch{Write-Host ('CHECK3: '+$_.Exception.Message)}"
  + '"');
A('echo.');
A('echo ============================================');
A('echo  看到 OK1 / OK2(标记=True 登录卡=False) / OK3 就成功了');
A('echo  手机请强刷一次：Chrome长按刷新按钮选「硬刷新」，或关掉重开');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');

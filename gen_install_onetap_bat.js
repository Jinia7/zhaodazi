/* 生成「添加到桌面一点就装」一键脚本：只替换 index.html，不重启、不动数据/邮箱/密码/收款 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const uiB64 = fs.readFileSync(ROOT + '用户版页面.html').toString('base64');
const out = ROOT + '一键让添加到桌面一点就装_双击运行.bat';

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
A('title 同频 - 添加到桌面一点就装');
A('echo ============================================');
A('echo   同频  添加到桌面：一点就装');
A('echo ============================================');
A('echo.');
A('echo 支持时一点直接弹出系统安装；不支持时弹出大字两步引导');
A('echo 微信/QQ 里一点会尝试打开系统浏览器，并给出明确指引');
A('echo 只更新页面，不重启服务，数据/邮箱/管理密码/收款设置都不动');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server" mkdir "C:\\buddy-server"');
A('echo 正在更新页面...');
writeB64('_ui10.b64', 'C:\\buddy-server\\index.html', uiB64);
A('echo OK1: 页面已更新');
A('echo.');
A('echo 正在验证...');
A('powershell -NoProfile -Command "'
  + "try{$c=(iwr 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content;Write-Host ('OK2: 新页面已生效 一点安装标记='+$c.Contains('SF_INSTALL_ONETAP_2026')+' 系统安装调用='+$c.Contains('deferred.prompt()')+' 设置入口='+$c.Contains('sfInstallApp()'))}catch{Write-Host ('CHECK2: '+$_.Exception.Message)};"
  + "try{$d=iwr 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10;Write-Host ('OK3: 用户数据完好 '+$d.Content.Length+' 字节')}catch{Write-Host ('CHECK3: '+$_.Exception.Message)}"
  + '"');
A('echo.');
A('echo ============================================');
A('echo  看到 OK1 / OK2(三项 True) / OK3 就成功了');
A('echo  手机强刷一次；微信里请先点右上角 ··· 在浏览器中打开');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');

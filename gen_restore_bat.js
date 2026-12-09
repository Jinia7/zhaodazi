/* 生成「一键恢复网站 + 重建守护」双击脚本 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const ps = fs.readFileSync(ROOT + '_restore_body.ps1', 'utf8');
const b64 = Buffer.from(ps, 'utf8').toString('base64');
const out = ROOT + '一键恢复网站并防再挂_双击运行.bat';

const L = [];
const A = s => L.push(s);
A('@echo off');
A('chcp 65001 >nul');
A('title 同频 - 一键恢复网站');
A('echo ============================================');
A('echo   同频  一键恢复网站 + 重建自动守护');
A('echo ============================================');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server\\server.js" (');
A('  echo 找不到网站文件，请确认在服务器电脑上运行');
A('  pause');
A('  exit /b 1');
A(')');
A('echo 正在恢复服务并重建守护（约 10 秒）...');
A('echo.');
// 写 b64 到临时文件
A('del /q "C:\\buddy-server\\_restore.b64" >nul 2>&1');
for (let i = 0; i < b64.length; i += 800) {
  A('echo|set /p="' + b64.slice(i, i + 800) + '">>"C:\\buddy-server\\_restore.b64"');
}
A('powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=[IO.File]::ReadAllText(\'C:\\buddy-server\\_restore.b64\');[IO.File]::WriteAllText(\'C:\\restore.ps1\',[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b)));& \'C:\\restore.ps1\'"');
A('del /q "C:\\buddy-server\\_restore.b64" >nul 2>&1');
A('echo.');
A('echo ============================================');
A('echo  看到 [OK] 网站已恢复 后，刷新网址即可');
A('echo  如果显示 [FAIL]，请把窗口截图发给助手');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');
console.log('内嵌ps字节:', ps.length);

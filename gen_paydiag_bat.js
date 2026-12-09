/* 生成「即刻收 AppID 自检修复」双击脚本：内嵌 PowerShell 诊断，自动试两个编号并保留能用的 */
const fs = require('fs');
const ROOT = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';
const ps = fs.readFileSync(ROOT + '_paydiag_body.ps1', 'utf8');
const b64 = Buffer.from(ps, 'utf8').toString('base64');
const out = ROOT + '一键自检修复支付宝编号_双击运行.bat';

const L = [];
const A = s => L.push(s);
function writeB64(varName) {
  A('del /q "C:\\buddy-server\\' + varName + '" >nul 2>&1');
  for (let i = 0; i < b64.length; i += 800) {
    A('echo|set /p="' + b64.slice(i, i + 800) + '">>"C:\\buddy-server\\' + varName + '"');
  }
}

A('@echo off');
A('chcp 65001 >nul');
A('title 同频 - 自检修复支付宝编号');
A('echo ============================================');
A('echo   同频  即刻收 支付宝编号自检修复');
A('echo ============================================');
A('echo.');
A('net session >nul 2>&1');
A('if %errorlevel% neq 0 (');
A('  powershell -NoProfile -Command "Start-Process -FilePath \'%~f0\' -Verb RunAs"');
A('  exit /b');
A(')');
A('if not exist "C:\\buddy-server\\config.json" (');
A('  echo 找不到配置文件，请确认在服务器电脑上运行');
A('  pause');
A('  exit /b 1');
A(')');
A('echo 正在自检（约 10 秒），会自动试两个编号并保留能用的...');
A('echo.');
writeB64('_paydiag.b64');
A('powershell -NoProfile -ExecutionPolicy Bypass -Command "$b=[IO.File]::ReadAllText(\'C:\\buddy-server\\_paydiag.b64\');[IO.File]::WriteAllText(\'C:\\paydiag.ps1\',[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b)));& \'C:\\paydiag.ps1\'"');
A('del /q "C:\\buddy-server\\_paydiag.b64" >nul 2>&1');
A('echo.');
A('echo ============================================');
A('echo  请把上面 RESULT 两行 + FINAL 那行截图发给助手');
A('echo  出问题可还原配置: C:\\buddy-server\\config.json.bak_paydiag');
A('echo ============================================');
A('pause');

fs.writeFileSync(out, L.join('\r\n') + '\r\n', 'utf8');
console.log('生成:', out, fs.statSync(out).size, '字节');
console.log('内嵌ps字节:', ps.length);

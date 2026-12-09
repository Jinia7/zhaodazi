const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, '管理后台安装页');
const SCRIPT = path.join(__dirname, '_fix502_body.ps1');

const guard = [
  "$ErrorActionPreference='SilentlyContinue'",
  "$root='C:\\buddy-server'",
  "$srv=Join-Path $root 'server.js'",
  "$node=''",
  "foreach($x in @('C:\\nodejs-portable\\node-v20.18.0-win-x64\\node.exe','C:\\Program Files\\nodejs\\node.exe')){if(Test-Path $x){$node=$x;break}}",
  "$ok=$false",
  "try{$r=Invoke-WebRequest -Uri 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 5;$ok=($r.StatusCode -eq 200)}catch{}",
  "if(-not $ok -and $node -and (Test-Path $srv)){",
  "  $ls=netstat -ano -p TCP | Select-String ':3000\\s' | Select-String 'LISTENING'",
  "  foreach($l in $ls){$a=($l.ToString().Trim() -split '\\s+');if($a.Count -ge 5){$q=Get-Process -Id $a[-1] -ErrorAction SilentlyContinue;if($q -and @('System','svchost','services','lsass') -notcontains $q.ProcessName){Stop-Process -Id $a[-1] -Force -ErrorAction SilentlyContinue}}}",
  "  Start-Sleep -Seconds 2",
  "  Start-Process -FilePath $node -ArgumentList ('\"'+$srv+'\"') -WorkingDirectory $root -WindowStyle Hidden",
  "}"
].join('\r\n');

const b64 = s => Buffer.from(s, 'utf8').toString('base64');
let body = fs.readFileSync(SCRIPT, 'utf8');
body = body.replace('__GUARD_B64__', b64(guard));
if (body.includes('__GUARD_B64__')) throw new Error('占位符未替换');

const payload = b64(body);
fs.writeFileSync(path.join(OUT, 'fix502.html'), payload, 'utf8');
fs.writeFileSync(path.join(__dirname, '_fix502_cmd.txt'), CMD(), 'utf8');

// 回读校验
const back = Buffer.from(fs.readFileSync(path.join(OUT, 'fix502.html'), 'utf8').trim(), 'base64').toString('utf8');
console.log('fix502.html 字节 :', Buffer.byteLength(payload));
console.log('解码回脚本字节   :', Buffer.byteLength(back, 'utf8'));
console.log('逐字节一致       :', back === body ? 'YES' : 'NO');
console.log('含启动语句       :', back.includes('Start-Process -FilePath $node') ? 'YES' : 'NO');
console.log('含守护语句       :', back.includes('SameFreqGuard') ? 'YES' : 'NO');
console.log('含窗口停留       :', back.includes('Read-Host') ? 'YES' : 'NO');
console.log('');
console.log('=== 给用户的命令 ===');
console.log(CMD());

function CMD() {
  return "powershell -NoProfile -ExecutionPolicy Bypass -Command \"iex ([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String((iwr 'https://samefreq-mobile-fix.app.workbuddy.host/fix502.html?sharecode=56FDF7M63C' -UseBasicParsing).Content.Trim())))\"";
}

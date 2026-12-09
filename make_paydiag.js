// 生成「即刻收 AppID 自检 + 自动修复」载荷，供服务器粘贴一行命令运行
const fs = require('fs');
const R = 'C:/Users/Lenovo/WorkBuddy/2026-12-04-15-02-44/';

const ps = String.raw`$ErrorActionPreference = 'Continue'
$root = 'C:\buddy-server'
$cfgPath = Join-Path $root 'config.json'
Write-Host '=== Tongpin NowPay Diagnose ==='
if (-not (Test-Path $cfgPath)) { Write-Host ('CONFIG_NOT_FOUND: ' + $cfgPath); exit 1 }
$txt = [IO.File]::ReadAllText($cfgPath, [Text.Encoding]::UTF8)
$c = $txt | ConvertFrom-Json
$orig = $c.alipay.appId
Write-Host ('AppID now      : ' + $orig)
Write-Host ('PrivateKey len : ' + $c.alipay.privateKey.Length)
Write-Host ('AlipayPub len  : ' + $c.alipay.alipayPublicKey.Length)
Write-Host ('ProductId      : ' + $c.alipay.nowpay.productId)
$backup = $cfgPath + '.bak_paydiag'
[IO.File]::Copy($cfgPath, $backup, $true)
Write-Host ('Backup         : ' + $backup)
$utf8 = New-Object Text.UTF8Encoding($false)
$results = @{}
foreach ($id in @('2021007136604624','2021007130650424')) {
  $c.alipay.appId = $id
  $json = $c | ConvertTo-Json -Depth 30 -Compress
  [IO.File]::WriteAllText($cfgPath, $json, $utf8)
  Start-Sleep -Milliseconds 400
  $payload = '{"account":"diagnose@example.com","sku":"aurora"}'
  try {
    $resp = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/pay/create' -Method POST -Body $payload -ContentType 'application/json' -UseBasicParsing -TimeoutSec 25
    $j = $resp.Content | ConvertFrom-Json
    if ($j.ok) {
      Write-Host ('RESULT ' + $id + ' = SUCCESS')
      Write-Host ('  purchaseUrl: ' + $j.purchaseUrl)
      $results[$id] = $true
    } else {
      $msg = [string]$j.error
      if ($msg.Length -gt 180) { $msg = $msg.Substring(0,180) }
      Write-Host ('RESULT ' + $id + ' = FAIL: ' + $msg)
      $results[$id] = $false
    }
  } catch {
    Write-Host ('RESULT ' + $id + ' = ERROR: ' + $_.Exception.Message)
    $results[$id] = $false
  }
}
$final = $orig
foreach ($k in $results.Keys) { if ($results[$k]) { $final = $k } }
$c.alipay.appId = $final
$json = $c | ConvertTo-Json -Depth 30 -Compress
[IO.File]::WriteAllText($cfgPath, $json, $utf8)
Write-Host ('FINAL AppID kept: ' + $final)
if ($final -eq $orig) { Write-Host 'NO_CHANGE (original kept)' } else { Write-Host ('CHANGED from ' + $orig + ' to ' + $final) }
Write-Host '=== DONE ==='
`;

const b64 = Buffer.from(ps, 'utf8').toString('base64');
fs.writeFileSync(R + '管理后台安装页/paydiag.html', b64);
console.log('paydiag.html 字节:', Buffer.byteLength(b64));
console.log('脚本字符:', ps.length);
const cmd = "$b=(iwr 'https://samefreq-mobile-fix.app.workbuddy.host/paydiag.html?sharecode=56FDF7M63C' -UseBasicParsing).Content.Trim();[IO.File]::WriteAllText('C:\\paydiag.ps1',[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($b)));& 'C:\\paydiag.ps1'";
fs.writeFileSync(R + '_paydiag_cmd.txt', cmd);
console.log('命令:', cmd);

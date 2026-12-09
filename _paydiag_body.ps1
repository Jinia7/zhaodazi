$ErrorActionPreference = 'Continue'
$root = 'C:\buddy-server'
$cfgPath = Join-Path $root 'config.json'
Write-Host '=== 同频服务修复 + 支付自检 ==='
Write-Host ''

# ===== 第 0 步：先把网站服务拉起来 =====
$alive = $false
try {
  $null = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 6
  $alive = $true
  Write-Host '[OK] 网站服务正在运行'
} catch {
  Write-Host '[!] 网站服务没在运行，正在启动...'
  $nodeExe = ''
  foreach ($p in @('C:\nodejs-portable\node-v20.18.0-win-x64\node.exe','C:\Program Files\nodejs\node.exe')) {
    if (Test-Path $p) { $nodeExe = $p; break }
  }
  if ($nodeExe) {
    Start-Process -FilePath $nodeExe -ArgumentList ('"' + $root + '\server.js"') -WorkingDirectory $root -WindowStyle Hidden
    Write-Host ('    已启动: ' + $nodeExe)
  } else {
    Write-Host '[FAIL] 找不到 Node.js，无法启动服务'
  }
  Start-Sleep -Seconds 8
  try {
    $null = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 6
    $alive = $true
    Write-Host '[OK] 网站服务已恢复'
  } catch {
    Write-Host '[FAIL] 网站服务启动失败，请检查 C:\buddy-server\server.js'
  }
}
Write-Host ''

if (-not $alive) {
  Write-Host '服务没起来，先不做支付自检。请把上面的输出截图发我。'
  Write-Host '=== ABORT ==='
  exit 1
}

# ===== 第 1 步：读取并备份配置 =====
if (-not (Test-Path $cfgPath)) { Write-Host ('CONFIG_NOT_FOUND: ' + $cfgPath); exit 1 }
$txt = [IO.File]::ReadAllText($cfgPath, [Text.Encoding]::UTF8)
$c = $txt | ConvertFrom-Json
$orig = $c.alipay.appId
Write-Host ('AppID now : ' + $orig)
Write-Host ('KeyLen    : ' + $c.alipay.privateKey.Length + ' / ' + $c.alipay.alipayPublicKey.Length)
$backup = $cfgPath + '.bak_paydiag'
[IO.File]::Copy($cfgPath, $backup, $true)
Write-Host ('Backup    : ' + $backup)
Write-Host ''
Write-Host '正在自检（约 10 秒），会自动试两个编号并保留能用的...'
Write-Host ''

# ===== 第 2 步：试两个 AppID =====
$utf8 = New-Object Text.UTF8Encoding($false)
$results = @{}
foreach ($id in @('2021007136604624','2021007130650424')) {
  $c.alipay.appId = $id
  $json = $c | ConvertTo-Json -Depth 30 -Compress
  [IO.File]::WriteAllText($cfgPath, $json, $utf8)
  Start-Sleep -Milliseconds 600
  $payload = '{"account":"diagnose@example.com","sku":"aurora"}'
  try {
    $resp = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/api/pay/create' -Method POST -Body $payload -ContentType 'application/json' -UseBasicParsing -TimeoutSec 25
    $j = $resp.Content | ConvertFrom-Json
    if ($j.ok) {
      Write-Host ('RESULT ' + $id + ' = SUCCESS')
      $results[$id] = $true
    } else {
      $msg = [string]$j.error
      $idx = $msg.IndexOf('验签')
      if ($idx -ge 0) { $msg = $msg.Substring(0, $idx + 20) }
      if ($msg.Length -gt 120) { $msg = $msg.Substring(0,120) }
      Write-Host ('RESULT ' + $id + ' = FAIL: ' + $msg)
      $results[$id] = $false
    }
  } catch {
    Write-Host ('RESULT ' + $id + ' = ERROR: ' + $_.Exception.Message)
    $results[$id] = $false
  }
}

# ===== 第 3 步：保留成功的编号 =====
$final = $orig
foreach ($k in $results.Keys) { if ($results[$k]) { $final = $k } }
$c.alipay.appId = $final
$json = $c | ConvertTo-Json -Depth 30 -Compress
[IO.File]::WriteAllText($cfgPath, $json, $utf8)
Write-Host ''
Write-Host ('FINAL AppID kept: ' + $final)
if ($final -eq $orig) { Write-Host 'NO_CHANGE' } else { Write-Host ('CHANGED ' + $orig + ' -> ' + $final) }
Write-Host '=== DONE ==='
Write-Host ''
Write-Host '请把 RESULT 两行 + FINAL 那行截图发我。'
Write-Host '出问题可还原配置: ' + $backup

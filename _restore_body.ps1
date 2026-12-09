$ErrorActionPreference = 'Continue'
$root = 'C:\buddy-server'
Write-Host '============================================'
Write-Host '  同频网站  一键恢复 + 重建自动守护'
Write-Host '============================================'
Write-Host ''
$node = 'C:\nodejs-portable\node-v20.18.0-win-x64\node.exe'
if (-not (Test-Path $node)) { $node = 'C:\Program Files\nodejs\node.exe' }
Write-Host ('Node: ' + $node)

# ===== 1) 立即拉起服务 =====
$listen = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if ($listen) {
  Write-Host '[OK] 服务本来就在运行'
} else {
  Write-Host '[!] 服务没在跑，正在启动...'
  if (Test-Path $node) {
    Start-Process -FilePath $node -ArgumentList ('"' + $root + '\server.js"') -WorkingDirectory $root -WindowStyle Hidden
    Write-Host '[OK] 已发出启动命令'
  } else {
    Write-Host '[FAIL] 找不到 Node.exe，无法启动'
  }
}

# ===== 2) 等待并验证 =====
Start-Sleep -Seconds 8
$ok = $false
try {
  $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 8
  $ok = ($r.StatusCode -eq 200)
} catch {}
if ($ok) { Write-Host '[OK] 网站已恢复，可以打开了！' }
else { Write-Host '[FAIL] 网站还没起来，请把这个窗口截图发我' }

# ===== 3) 写守护脚本 guard.ps1 =====
$guard = @'
$ErrorActionPreference = 'SilentlyContinue'
$root = 'C:\buddy-server'
$node = 'C:\nodejs-portable\node-v20.18.0-win-x64\node.exe'
if (-not (Test-Path $node)) { $node = 'C:\Program Files\nodejs\node.exe' }
$listen = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
if (-not $listen -and (Test-Path $node)) {
  Start-Process -FilePath $node -ArgumentList ('"' + $root + '\server.js"') -WorkingDirectory $root -WindowStyle Hidden
}
'@
try {
  [IO.File]::WriteAllText((Join-Path $root 'guard.ps1'), $guard, (New-Object Text.UTF8Encoding($false)))
  Write-Host '[OK] 守护脚本已写入 guard.ps1'
} catch {
  Write-Host ('[FAIL] 写守护脚本失败: ' + $_.Exception.Message)
}

# ===== 4) 注册计划任务：每1分钟检测一次，挂了自动拉起 =====
try {
  schtasks /Create /TN "SameFreqGuard" /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File C:\buddy-server\guard.ps1" /SC MINUTE /MO 1 /RU SYSTEM /RL HIGHEST /F | Out-Null
  Write-Host '[OK] 自动守护已设置（每1分钟检测，挂了自动拉起）'
} catch {
  Write-Host ('[FAIL] 设置守护失败: ' + $_.Exception.Message)
}

Write-Host ''
Write-Host '============================================'
Write-Host '  完成。现在刷新 http://47.114.121.11:3000/'
Write-Host '============================================'

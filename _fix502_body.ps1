$ErrorActionPreference = 'Continue'
try { chcp 65001 | Out-Null } catch {}
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch {}
$root = 'C:\buddy-server'
$srv = Join-Path $root 'server.js'

Write-Host '============================================'
Write-Host '  同频 - 一键修复网站打不开 / 502'
Write-Host '============================================'
Write-Host ''

# ---- 1) 3000 端口现在被谁占着 ----
Write-Host '[1] 检查 3000 端口占用...'
$lines = netstat -ano -p TCP 2>$null | Select-String ':3000\s' | Select-String 'LISTENING'
$procIds = @()
foreach ($l in $lines) {
  $parts = ($l.ToString().Trim() -split '\s+')
  if ($parts.Count -ge 5) { $procIds += $parts[-1] }
}
$procIds = @($procIds | Sort-Object -Unique)
$ours = $false
if ($procIds.Count -eq 0) {
  Write-Host '    没有人监听 3000（多半是前面的转发找不到后端）'
} else {
  foreach ($procId in $procIds) {
    $p  = Get-Process -Id $procId -ErrorAction SilentlyContinue
    $ci = Get-CimInstance Win32_Process -Filter "ProcessId=$procId" -ErrorAction SilentlyContinue
    $cl = ''; if ($ci) { $cl = [string]$ci.CommandLine }
    $pn = '?'; if ($p) { $pn = $p.ProcessName }
    Write-Host ('    PID ' + $procId + ' | ' + $pn + ' | ' + $cl)
    if ($cl -match 'server\.js') { $ours = $true }
  }
}
Write-Host ''

# ---- 2) 找 Node 和 server.js ----
$node = ''
foreach ($x in @('C:\nodejs-portable\node-v20.18.0-win-x64\node.exe','C:\Program Files\nodejs\node.exe','C:\Program Files (x86)\nodejs\node.exe')) {
  if (Test-Path $x) { $node = $x; break }
}
if (-not $node) { $n = Get-Command node -ErrorAction SilentlyContinue; if ($n) { $node = $n.Source } }
Write-Host ('[2] Node      : ' + $(if ($node) { $node } else { '★ 没找到' }))
Write-Host ('    server.js : ' + $(if (Test-Path $srv) { '存在' } else { '★ 不存在（C:\buddy-server\server.js）' }))
Write-Host ''

# ---- 3) 当前返回码 ----
function Get-Code {
  try { $r = Invoke-WebRequest -Uri 'http://127.0.0.1:3000/' -UseBasicParsing -TimeoutSec 6; return [int]$r.StatusCode }
  catch { return 0 }
}
$c0 = Get-Code
Write-Host ('[3] 本机 3000 返回: ' + $c0 + '  （200 才是正常）')
Write-Host ''

# ---- 4) 清掉占着 3000 的旧程序 ----
$protect = @('System','svchost','services','lsass','wininit','csrss','Idle','smss')
if ($procIds.Count -gt 0) {
  foreach ($procId in $procIds) {
    $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($p -and ($protect -notcontains $p.ProcessName)) {
      try {
        Stop-Process -Id $procId -Force -ErrorAction Stop
        Write-Host ('[4] 已停掉占用 3000 的旧程序 PID ' + $procId + ' (' + $p.ProcessName + ')')
      } catch {
        Write-Host ('[!] 停不掉 PID ' + $procId + '，可能需要管理员权限')
      }
    } else {
      Write-Host ('[!] PID ' + $procId + ' 是系统进程，跳过不动')
    }
  }
  Start-Sleep -Seconds 2
} else {
  Write-Host '[4] 3000 空闲，无需清理'
}
Write-Host ''

# ---- 5) 启动真正的网站服务 ----
if ($node -and (Test-Path $srv)) {
  try {
    Start-Process -FilePath $node -ArgumentList ('"' + $srv + '"') -WorkingDirectory $root -WindowStyle Hidden
    Write-Host '[5] 已启动 server.js'
  } catch {
    Write-Host ('[FAIL] 启动失败: ' + $_.Exception.Message)
  }
} else {
  Write-Host '[FAIL] 缺 Node 或 server.js，无法启动。请把这个窗口截图发我。'
}
Start-Sleep -Seconds 9
$c1 = Get-Code
Write-Host ''
if ($c1 -eq 200) {
  Write-Host '[OK] 网站已恢复！现在刷新 http://47.114.121.11:3000/'
} else {
  Write-Host ('[FAIL] 仍然返回 ' + $c1 + '，请把这个窗口整屏截图发我')
}
Write-Host ''

# ---- 6) 自动守护：以后挂了自动拉起 ----
$guard = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('__GUARD_B64__'))
try {
  [IO.File]::WriteAllText((Join-Path $root 'guard.ps1'), $guard, (New-Object Text.UTF8Encoding($false)))
  Write-Host '[OK] 守护脚本已写入'
} catch { Write-Host ('[!] 写守护脚本失败: ' + $_.Exception.Message) }
try {
  $out = schtasks /Create /TN "SameFreqGuard" /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File C:\buddy-server\guard.ps1" /SC MINUTE /MO 1 /RU SYSTEM /RL HIGHEST /F 2>&1
  if ($LASTEXITCODE -eq 0) { Write-Host '[OK] 自动守护已开启（每 1 分钟检测，挂了自动重启）' }
  else { Write-Host '[!] 守护没设上（多半要管理员），但网站已经能开了' }
} catch { Write-Host '[!] 守护设置失败，但网站已经能开了' }

Write-Host ''
Write-Host '============================================'
Write-Host ('  结果: ' + $(if ($c1 -eq 200) { '成功' } else { '未恢复，请截图' }))
Write-Host '============================================'
Write-Host ''
Read-Host '看完结果后按回车关闭窗口'

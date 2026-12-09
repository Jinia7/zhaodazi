# SameFreq / Zhaodazi - one-click MERGE of the newest UI into the LIVE server.
# Run this INSIDE the Windows server (Remote Desktop -> PowerShell), NOT on your own PC.
#   1) finds the folder containing index.html + server.js
#   2) backs up the old page and keeps /index_legacy.html
#   3) downloads the newest UI from GitHub Pages / raw / jsDelivr (or local index_new.html)
#   4) replaces ONLY index.html; server.js / data.json / config.json / auth.json are untouched
#   5) starts the Node service on port 3000 if it is NOT running (fixes 502 / connection refused)
#   6) verifies /api/data is intact and the homepage is the new UI
# The newest index.html already calls the SAME-ORIGIN /api/* endpoints, so the new UI and
# the real database merge automatically. No data migration, no backend change.

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Net.WebRequest]::DefaultWebProxy = $null   # never send localhost requests through a proxy

$marker = 'tongpin_site_cfg:me'

# 1. Locate the live site folder
$cands = New-Object System.Collections.ArrayList
if ($PSScriptRoot) { [void]$cands.Add($PSScriptRoot) }
if (Get-Location) { [void]$cands.Add((Get-Location).Path) }
foreach ($r in @('C:\buddy-server','D:\buddy-server','C:\inetpub\wwwroot','C:\www','D:\www',
                 'C:\site','D:\site','C:\wwwroot','D:\wwwroot',
                 'C:\Users\Administrator\Desktop','C:\Users\Administrator\Documents')) {
  [void]$cands.Add($r)
}
# a running node process reveals its own folder
try {
  foreach ($p in (Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue)) {
    $cl = [string]$p.CommandLine
    foreach ($m in [regex]::Matches($cl, '[A-Za-z]:\\[^\s"]+\.js')) {
      $d = Split-Path $m.Value -Parent
      if ($d) { [void]$cands.Add($d) }
    }
  }
} catch { Write-Host 'PROCESS_SCAN_SKIPPED' }
try {
  foreach ($r in (Get-ChildItem 'C:\' -Directory -ErrorAction SilentlyContinue)) { [void]$cands.Add($r.FullName) }
} catch {}
try {
  foreach ($r in (Get-ChildItem 'D:\' -Directory -ErrorAction SilentlyContinue)) { [void]$cands.Add($r.FullName) }
} catch {}
try {
  foreach ($r in (Get-ChildItem 'C:\Users\Administrator' -Directory -ErrorAction SilentlyContinue)) { [void]$cands.Add($r.FullName) }
} catch {}

$dir = $null
foreach ($r in $cands) {
  if ($r -and (Test-Path (Join-Path $r 'index.html')) -and (Test-Path (Join-Path $r 'server.js'))) {
    $dir = $r; break
  }
}
if (-not $dir) {
  Write-Host 'ERROR: site folder not found (need index.html + server.js in the same folder).'
  Write-Host 'Put this script INTO that folder and run it again.'
  exit 1
}
Write-Host "SITE_DIR=$dir"

$target = Join-Path $dir 'index.html'

# 2. Back up the current live page BEFORE replacing anything
$stamp  = Get-Date -Format 'yyyyMMdd_HHmmss'
$backup = Join-Path $dir ("index_backup_$stamp.html")
Copy-Item $target $backup -Force
Copy-Item $target (Join-Path $dir 'index_legacy.html') -Force
Write-Host "BACKUP=$backup"
Write-Host 'LEGACY_URL=/index_legacy.html'

# 3. Get the newest index.html
$tmp = Join-Path $env:TEMP 'tp_index_new.html'
$local = Join-Path $dir 'index_new.html'
$ok = $false
if (Test-Path $local) {
  $len = (Get-Item $local).Length
  if ($len -gt 100000 -and (Select-String -Path $local -Pattern $marker -Quiet)) {
    Copy-Item $local $tmp -Force; $ok = $true; Write-Host "SOURCE=LOCAL index_new.html ($len bytes)"
  }
}
if (-not $ok) {
  # GitHub Pages is the exact same page you can open in a browser; raw / jsDelivr are fallbacks.
  $urls = @(
    'https://jinia7.github.io/zhaodazi/index.html',
    'https://jinia7.github.io/zhaodazi/',
    'https://raw.githubusercontent.com/Jinia7/zhaodazi/main/index.html',
    'https://cdn.jsdelivr.net/gh/Jinia7/zhaodazi@main/index.html',
    'https://gcore.jsdelivr.net/gh/Jinia7/zhaodazi@main/index.html',
    'https://fastly.jsdelivr.net/gh/Jinia7/zhaodazi@main/index.html'
  )
  foreach ($u in $urls) {
    try {
      Invoke-WebRequest -Uri $u -OutFile $tmp -UseBasicParsing -TimeoutSec 60
      $len = (Get-Item $tmp).Length
      if ($len -gt 100000 -and (Select-String -Path $tmp -Pattern $marker -Quiet)) {
        $ok = $true; Write-Host "SOURCE=$u ($len bytes)"; break
      }
      Write-Host "STALE_OR_INVALID=$u ($len bytes)"
    } catch { Write-Host "TRY_FAIL=$u" }
  }
}
if (-not $ok) {
  Write-Host 'ERROR: could not get a valid newest index.html. Original live page is UNCHANGED.'
  exit 1
}

# 4. Replace only index.html
Copy-Item $tmp $target -Force
Write-Host "DEPLOYED=$target"

# 5. Make sure port 3000 is REALLY answering HTTP, not just "open" (fixes stale listener / Empty reply)
function Test-Port3000 {
  try {
    $c = New-Object Net.Sockets.TcpClient
    $r = $c.BeginConnect('127.0.0.1', 3000, $null, $null)
    $open = $r.AsyncWaitHandle.WaitOne(700, $false)
    $c.Close()
    return $open
  } catch { return $false }
}
function Test-ServiceAlive {
  try {
    $r = Invoke-WebRequest 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 5
    return ($r.StatusCode -eq 200)
  } catch { return $false }
}
if (-not (Test-ServiceAlive)) {
  if (Test-Port3000) {
    Write-Host 'PORT3000_STUCK (port listening but no HTTP reply) - removing stale listener'
    try {
      $staleIds = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
      foreach ($staleId in $staleIds) {
        if ($staleId -and $staleId -ne $PID) {
          try { Stop-Process -Id $staleId -Force -ErrorAction Stop; Write-Host "KILLED_STALE_PID=$staleId" }
          catch { Write-Host "KILL_FAILED_PID=$staleId" }
        }
      }
      Start-Sleep -Milliseconds 800
    } catch { Write-Host 'STALE_PROCESS_SCAN_FAILED' }
  }
  if ($env:TP_SKIP_START -eq '1') {
    Write-Host 'SERVICE_START_SKIPPED (TP_SKIP_START=1)'
  } else {
    $node = $null
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { $node = $cmd.Source }
    if (-not $node) {
      foreach ($p in @('C:\Program Files\nodejs\node.exe','C:\Program Files (x86)\nodejs\node.exe')) {
        if (Test-Path $p) { $node = $p; break }
      }
    }
    $srv = Join-Path $dir 'server.js'
    if ($node -and (Test-Path $srv)) {
      Start-Process -FilePath $node -ArgumentList 'server.js' -WorkingDirectory $dir -WindowStyle Hidden | Out-Null
      Write-Host "SERVICE_STARTED=$node server.js"
      for ($i=0; $i -lt 10; $i++) { Start-Sleep -Milliseconds 800; if (Test-ServiceAlive) { break } }
    } else {
      Write-Host 'SERVICE_START_FAILED (node.exe or server.js not found - start it manually)'
    }
  }
}
Write-Host ("PORT3000_OPEN=" + (Test-Port3000))
Write-Host ("SERVICE_ALIVE=" + (Test-ServiceAlive))

# 6. Verify: real backend data must still be intact, homepage must be the new page
try {
  $d = (Invoke-WebRequest 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10).Content | ConvertFrom-Json
  Write-Host "DATA_OK posts=$($d.posts.Count) users=$($d.users.Count) messages=$($d.messages.Count)"
} catch { Write-Host 'DATA_CHECK_SKIPPED (check /api/data manually)' }

try {
  $h = (Invoke-WebRequest 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content
  Write-Host ("HOME_BYTES=" + $h.Length + " NEW_UI=" + $h.Contains($marker))
} catch { Write-Host 'HOME_CHECK_SKIPPED' }

Write-Host 'OPEN_URL=http://47.114.121.11:3000/'
Write-Host 'DONE. If NEW_UI=True and DATA_OK is printed, the merge succeeded.'

# SameFreq / Zhaodazi - one-click update of the LIVE site's index.html
# Run this INSIDE the Windows server (Remote Desktop -> PowerShell), not on your own PC.
# It only replaces index.html. server.js, data.json, config.json and auth.json are untouched.
# No restart needed: server.js streams static files from disk on every request.

$ErrorActionPreference = 'Stop'

# 1. Locate the live site folder (must contain index.html + server.js)
$dir = $null
$candidates = @('C:\buddy-server', 'D:\buddy-server', 'C:\inetpub\wwwroot')
foreach ($r in $candidates) {
  if ((Test-Path (Join-Path $r 'index.html')) -and (Test-Path (Join-Path $r 'server.js'))) { $dir = $r; break }
}
if (-not $dir) {
  foreach ($r in (Get-ChildItem 'C:\' -Directory -ErrorAction SilentlyContinue)) {
    if ((Test-Path (Join-Path $r.FullName 'index.html')) -and (Test-Path (Join-Path $r.FullName 'server.js'))) {
      $dir = $r.FullName; break
    }
  }
}
if (-not $dir) { Write-Host 'ERROR: site folder not found (need index.html + server.js).'; exit 1 }
Write-Host "SITE_DIR=$dir"

$target = Join-Path $dir 'index.html'

# 2. Back up the current live page BEFORE replacing anything
$stamp  = Get-Date -Format 'yyyyMMdd_HHmmss'
$backup = Join-Path $dir ("index_backup_$stamp.html")
Copy-Item $target $backup -Force
Copy-Item $target (Join-Path $dir 'index_legacy.html') -Force
Write-Host "BACKUP=$backup"
Write-Host 'LEGACY_URL=/index_legacy.html'

# 3. Get the newest index.html (GitHub raw / jsDelivr mirrors; or a local index_new.html)
$tmp = Join-Path $env:TEMP 'tp_index_new.html'
$local = Join-Path $dir 'index_new.html'
$ok = $false
if (Test-Path $local) {
  $len = (Get-Item $local).Length
  if ($len -gt 100000 -and (Select-String -Path $local -Pattern 'siteStateBox' -Quiet)) {
    Copy-Item $local $tmp -Force; $ok = $true; Write-Host "SOURCE=LOCAL index_new.html ($len bytes)"
  }
}
if (-not $ok) {
  # raw.githubusercontent.com has no CDN cache; jsDelivr @main may serve a stale copy for a while.
  $urls = @(
    'https://raw.githubusercontent.com/Jinia7/zhaodazi/main/index.html',
    'https://cdn.jsdelivr.net/gh/Jinia7/zhaodazi@main/index.html',
    'https://gcore.jsdelivr.net/gh/Jinia7/zhaodazi@main/index.html',
    'https://fastly.jsdelivr.net/gh/Jinia7/zhaodazi@main/index.html'
  )
  foreach ($u in $urls) {
    try {
      Invoke-WebRequest -Uri $u -OutFile $tmp -UseBasicParsing -TimeoutSec 60
      $len = (Get-Item $tmp).Length
      if ($len -gt 100000 -and (Select-String -Path $tmp -Pattern 'siteStateBox' -Quiet)) {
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

# 5. Verify: real backend data must still be intact, homepage must be the new page
try {
  $d = (Invoke-WebRequest 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10).Content | ConvertFrom-Json
  Write-Host "DATA_OK posts=$($d.posts.Count) users=$($d.users.Count) messages=$($d.messages.Count)"
} catch { Write-Host 'DATA_CHECK_SKIPPED (check /api/data manually)' }

try {
  $h = (Invoke-WebRequest 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content
  $newUI = $h.Contains('siteStateBox')
  Write-Host "HOME_BYTES=$($h.Length) NEW_UI=$newUI"
} catch { Write-Host 'HOME_CHECK_SKIPPED' }

Write-Host 'DONE. Service restart is NOT required.'

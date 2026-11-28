/* 生成 scripts/deploy-offline.ps1：把当前 index.html 内嵌进 PowerShell 脚本。
   服务器无需联网、无需猜目录，拖这一个文件过去运行即可。
   每次改完 index.html 后重新执行 `node scripts/make-offline-deploy.js`。 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
if (!html.includes('siteStateBox')) throw new Error('index.html 缺少新版标记，拒绝生成');
if (html.length < 100000) throw new Error('index.html 体积异常，拒绝生成');

const b64 = Buffer.from(html, 'utf8').toString('base64');
const b64Lines = b64.match(/.{1,120}/g).join('\n');

const ps = [
  '# SameFreq / Zhaodazi - OFFLINE one-click deployment (NO internet needed).',
  '# Copy this single file to the Windows server (Remote Desktop clipboard / shared drive), then run:',
  '#   powershell -ExecutionPolicy Bypass -File .\\deploy-offline.ps1',
  '# It finds the live site folder, backs up index.html, and writes the newest page.',
  '# server.js / data.json / config.json are NEVER touched. No restart required.',
  '',
  "$ErrorActionPreference = 'Stop'",
  "$marker = 'siteStateBox'",
  '',
  '# 1. Decode the embedded newest page',
  "$b64Raw = @'",
  b64Lines,
  "'@",
  "$b64 = $b64Raw -replace '\\s',''",
  '$bytes = [Convert]::FromBase64String($b64)',
  '$html = [Text.Encoding]::UTF8.GetString($bytes)',
  "if ($html.Length -lt 100000 -or -not $html.Contains($marker)) { Write-Host 'ERROR: embedded page is invalid'; exit 1 }",
  'Write-Host ("EMBEDDED_PAGE_OK chars=" + $html.Length)',
  '',
  '# 2. Locate the live site folder (running node process first, then common paths)',
  '$cands = New-Object System.Collections.ArrayList',
  'if ($PSScriptRoot) { [void]$cands.Add($PSScriptRoot) }',
  'if (Get-Location) { [void]$cands.Add((Get-Location).Path) }',
  "foreach ($r in @('C:\\buddy-server','D:\\buddy-server','C:\\inetpub\\wwwroot','C:\\www','C:\\site','D:\\site')) { [void]$cands.Add($r) }",
  'try {',
  '  foreach ($p in (Get-CimInstance Win32_Process -Filter "Name=\'node.exe\'" -ErrorAction SilentlyContinue)) {',
  "    $cl = [string]$p.CommandLine",
  "    foreach ($m in [regex]::Matches($cl, '[A-Za-z]:\\\\[^\\s\"]+\\.js')) {",
  "      $d = Split-Path $m.Value -Parent",
  "      if ($d -and (Test-Path (Join-Path $d 'index.html'))) { [void]$cands.Add($d) }",
  '    }',
  '  }',
  '} catch { Write-Host "PROCESS_SCAN_SKIPPED" }',
  'try {',
  "  foreach ($r in (Get-ChildItem 'C:\\' -Directory -ErrorAction SilentlyContinue)) { [void]$cands.Add($r.FullName) }",
  '} catch {}',
  '$dir = $null',
  'foreach ($r in $cands) {',
  "  if ($r -and (Test-Path (Join-Path $r 'index.html')) -and (Test-Path (Join-Path $r 'server.js'))) { $dir = $r; break }",
  '}',
  'if (-not $dir) {',
  "  Write-Host 'ERROR: site folder not found (need index.html + server.js).'",
  "  Write-Host 'Put this .ps1 INTO the folder that contains index.html and server.js, then run it again.'",
  '  exit 1',
  '}',
  'Write-Host ("SITE_DIR=" + $dir)',
  '',
  '# 3. Back up the current live page, then replace only index.html',
  "$target = Join-Path $dir 'index.html'",
  "$stamp = Get-Date -Format 'yyyyMMdd_HHmmss'",
  '$backup = Join-Path $dir ("index_backup_$stamp.html")',
  'Copy-Item $target $backup -Force',
  "Copy-Item $target (Join-Path $dir 'index_legacy.html') -Force",
  'Write-Host ("BACKUP=" + $backup)',
  "Write-Host 'LEGACY_URL=/index_legacy.html'",
  '[IO.File]::WriteAllText($target, $html, (New-Object Text.UTF8Encoding($false)))',
  'Write-Host ("DEPLOYED=" + $target)',
  '',
  '# 4. Verify: real data must be intact and the homepage must be the new page',
  'try {',
  "  $d = (Invoke-WebRequest 'http://localhost:3000/api/data' -UseBasicParsing -TimeoutSec 10).Content | ConvertFrom-Json",
  '  Write-Host ("DATA_OK posts=" + $d.posts.Count + " users=" + $d.users.Count + " messages=" + $d.messages.Count)',
  "} catch { Write-Host 'DATA_CHECK_SKIPPED (check /api/data manually)' }",
  'try {',
  "  $h = (Invoke-WebRequest 'http://localhost:3000/' -UseBasicParsing -TimeoutSec 10).Content",
  '  Write-Host ("HOME_BYTES=" + $h.Length + " NEW_UI=" + $h.Contains($marker))',
  "} catch { Write-Host 'HOME_CHECK_SKIPPED' }",
  "Write-Host 'DONE. Service restart is NOT required.'",
  ''
].join('\n');

const out = path.join(__dirname, 'deploy-offline.ps1');
fs.writeFileSync(out, ps, 'utf8');
const nonAscii = [...Buffer.from(ps, 'utf8')].filter(b => b > 127).length;
console.log('GENERATED', out);
console.log('html_chars=' + html.length, 'ps_bytes=' + Buffer.byteLength(ps), 'non_ascii=' + nonAscii);

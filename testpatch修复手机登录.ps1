$f='C:\Users\Lenovo\WorkBuddy\2026-12-04-15-02-44\testpatch\index.html'
if(!(Test-Path $f)){Write-Host "NOT_FOUND: $f"; exit}
$s=[IO.File]::ReadAllText($f,[Text.Encoding]::UTF8)
$o=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('cmV0dXJuIC9eaHR0cHM/OlwvXC8vaS50ZXN0KGIpP2I6Jyc7'))
$n=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('cmV0dXJuIGJ8fGxvY2F0aW9uLm9yaWdpbjs='))
if($s.Contains($o)){
  Copy-Item $f "$f.bak" -Force
  [IO.File]::WriteAllText($f,$s.Replace($o,$n),(New-Object Text.UTF8Encoding($false)))
  Write-Host "PATCHED=True"
} elseif($s.Contains('return b||location.origin;')) {
  Write-Host "PATCHED=ALREADY"
} else {
  Write-Host "PATCHED=False NEED_MANUAL"
}


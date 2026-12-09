$f='C:/buddy-server/index.html'
$s=[IO.File]::ReadAllText($f,[Text.Encoding]::UTF8)
$o=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('cmV0dXJuIC9eaHR0cHM/OlwvXC8vaS50ZXN0KGIpP2I6Jyc7'))
$n=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('cmV0dXJuIGJ8fGxvY2F0aW9uLm9yaWdpbjs='))
if($s.Contains($o)){Copy-Item $f "$f.bak" -Force;[IO.File]::WriteAllText($f,$s.Replace($o,$n),(New-Object Text.UTF8Encoding($false)));'PATCHED=True'}else{'PATCHED=False'}

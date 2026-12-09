@echo off
chcp 65001 >nul
echo ============================================
echo   修复手机端验证码 - 自动下载新版页面
echo ============================================
echo.
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; $u='https://samefreq-mobile-fix.app.workbuddy.host/?sharecode=56FDF7M63C'; $f='C:\buddy-server\index.html'; try { Copy-Item $f \"$f.bak_%RANDOM%\" -Force -ErrorAction SilentlyContinue; Invoke-WebRequest $u -OutFile $f -UseBasicParsing; $s=[IO.File]::ReadAllText($f,[Text.Encoding]::UTF8); if($s -like '*location.protocol*'+[char]39+'http:'+[char]39+'*'){ Write-Host 'SUCCESS: 页面已更新，手机端修复完成' } else { Write-Host 'WARN: 已下载但补丁检查未通过' }; Write-Host ('SIZE=' + (Get-Item $f).Length) } catch { Write-Host ('ERROR: ' + $_.Exception.Message) }"
echo.
echo ============================================
echo   完成后请告诉助手，助手会从外部验证
echo ============================================
pause

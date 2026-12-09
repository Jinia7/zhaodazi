@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在修复手机端登录...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0修复手机登录.ps1"
echo.
echo 完成后请把上面的结果告诉助手。
pause

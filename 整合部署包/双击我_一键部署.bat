@echo off
chcp 65001 >nul
title 同频找搭子 · 一键把新UI装到服务器
color 0A
echo.
echo  ==================================================
echo    同频找搭子  -  一键部署新版UI到服务器
echo  ==================================================
echo.
echo   正在安装，请稍候（约 10 秒）...
echo.

REM 自动以管理员权限运行（若当前不是管理员则提权）
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo   正在请求管理员权限...
  powershell -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

set PS=%~dp0一键部署_合并UI到服务器.ps1
if not exist "%PS%" (
  echo   [错误] 找不到部署脚本：%PS%
  echo   请把本文件和「一键部署_合并UI到服务器.ps1」放在同一个文件夹里。
  pause
  exit /b 1
)

powershell -NoProfile -ExecutionPolicy Bypass -File "%PS%"
echo.
echo  ==================================================
echo   部署已执行完毕，正在打开网站...
echo  ==================================================
start http://127.0.0.1:3000/
echo.
echo   如果打开的页面还是旧的，请刷新一次（Ctrl+F5）。
echo   本窗口可以直接关闭。
echo.
pause

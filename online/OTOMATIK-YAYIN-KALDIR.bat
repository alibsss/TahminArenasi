@echo off
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\otomatik-yayin.ps1" -Kaldir
echo.
pause

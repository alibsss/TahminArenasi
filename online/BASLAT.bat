@echo off
cd /d "%~dp0"
title Tahmin Arenasi - Baslat
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\yayinla.ps1"
if errorlevel 1 goto son
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\otomatik-yayin.ps1" -Kur
:son
echo.
pause

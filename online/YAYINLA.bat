@echo off
cd /d "%~dp0"
title Tahmin Arenasi - Yayinla
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\yayinla.ps1"
echo.
pause

@echo off
rem Nhap dup = CAI LICH tu dong: sao luu moi dem + dien tap khoi phuc ngay 1 hang thang (bao Telegram).
chcp 65001 >nul
cd /d "%~dp0..\.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0cai-lich.ps1"
echo.
pause

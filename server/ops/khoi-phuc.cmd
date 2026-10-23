@echo off
rem Nhap dup = DIEN TAP KHOI PHUC (an toan, khong dung du lieu that). Ket qua hien o cua so nay.
chcp 65001 >nul
cd /d "%~dp0..\.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0khoi-phuc.ps1"
echo.
pause

@echo off
rem Nhap dup = SUA LOI Docker Desktop khong mo duoc (tep ket noi cu bi ket). Doi ten thu muc socket, mo lai Docker.
chcp 65001 >nul
cd /d "%~dp0..\.."
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0sua-docker.ps1"
echo.
pause

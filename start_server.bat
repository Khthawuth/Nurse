@echo off
title Nurse Portal Backend Server (Port 4000)
color 0A
echo ========================================================
echo   [Nurse Portal] Starting Backend Server...
echo ========================================================
cd /d "%~dp0backend"

echo Checking Node.js installation...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

:: Get Local IP Address
set "LAN_IP="
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4 Address" /c:"IPv4"') do (
    if not defined LAN_IP (
        set "LAN_IP=%%a"
    )
)
if defined LAN_IP set "LAN_IP=%LAN_IP: =%"

echo.
echo ========================================================
echo   [Local Access - สำหรับเครื่องนี้]
echo   Frontend (Apache):      http://localhost/Nurse/frontend/index.html
echo   Frontend (Direct Node): http://localhost:4000/
echo.
if defined LAN_IP (
echo   [LAN / Wi-Fi Access - ลิงก์สำหรับส่งให้เครื่องคอมอื่น]
echo   Frontend (Apache):      http://%LAN_IP%/Nurse/frontend/index.html
echo   Frontend (Direct Node): http://%LAN_IP%:4000/
echo.
echo   * หากส่งลิงก์ให้เครื่องอื่นแล้วเข้าไม่ได้:
echo     คลิกขวาที่ไฟล์ open_firewall.bat แล้วเลือก "Run as administrator"
)
echo ========================================================
echo.
echo * Note: Keep this window OPEN while using the website.
echo.

:: Free Port 4000 if previously occupied
for /f "tokens=5" %%a in ('netstat -aon 2^>nul ^| findstr ":4000" ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

node server.js
pause

@echo off
title Nurse Portal - Open Firewall Port 4000
color 0B
echo ========================================================
echo   [Nurse Portal] Setting up Windows Defender Firewall
echo   Allowing TCP Port 4000 for LAN Access
echo ========================================================
echo.
echo Please run this file as Administrator (Right click -> Run as administrator)
echo.

netsh advfirewall firewall add rule name="Nurse Portal Backend (Port 4000)" dir=in action=allow protocol=TCP localport=4000 profile=any
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to add firewall rule. Make sure you ran this script as Administrator.
) else (
    echo.
    echo [SUCCESS] Port 4000 is now open in Windows Firewall!
    echo Other computers in your network can now connect directly.
)
echo.
pause


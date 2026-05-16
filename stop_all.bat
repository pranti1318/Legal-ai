@echo off
title LegalAI - Stopping All Services
color 0C

echo.
echo ========================================
echo   LegalAI - Stopping All Services
echo ========================================
echo.

:: Kill processes by port number
echo Stopping Backend Server (Port 5000)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5000" ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>nul
)

echo Stopping Frontend (Port 5173)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173" ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>nul
)

echo Stopping AI Service (Port 8000)...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000" ^| findstr "LISTENING"') do (
    taskkill /PID %%a /F >nul 2>nul
)

:: Also kill any remaining node/python processes from terminal windows
echo Cleaning up terminal windows...
taskkill /FI "WINDOWTITLE eq LegalAI*" /F >nul 2>nul

timeout /t 2 /nobreak >nul

echo.
echo ========================================
echo   All Services Stopped!
echo ========================================
echo.
pause

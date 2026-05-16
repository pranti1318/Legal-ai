@echo off
title LegalAI - Starting All Services
color 0A

echo.
echo ========================================
echo   LegalAI - Starting All Services
echo ========================================
echo.

:: Get the directory where this batch file is located
set "SCRIPT_DIR=%~dp0"

:: Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Download from: https://nodejs.org/
    pause
    exit /b 1
)

:: Check if Python is installed
where python >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in PATH.
    echo Download from: https://python.org/
    pause
    exit /b 1
)

echo [1/3] Checking dependencies...
echo.

:: Install server dependencies if needed
if not exist "%SCRIPT_DIR%server\node_modules" (
    echo Installing server dependencies...
    cd /d "%SCRIPT_DIR%server"
    call npm install --silent
    echo.
)

:: Install client dependencies if needed
if not exist "%SCRIPT_DIR%client\node_modules" (
    echo Installing client dependencies...
    cd /d "%SCRIPT_DIR%client"
    call npm install --silent
    echo.
)

:: Install AI service dependencies if needed
if not exist "%SCRIPT_DIR%ai-service\venv" (
    echo Creating Python virtual environment...
    cd /d "%SCRIPT_DIR%ai-service"
    python -m venv venv
    echo.
)

echo [2/3] Stopping any old services on ports 5000 and 5173...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    taskkill /F /PID %%a >nul 2>&1
)
timeout /t 1 /nobreak >nul
echo.
echo [3/3] Starting services...

:: Start Backend Server (Port 5000)
echo [+] Starting Backend Server on http://localhost:5000
start "LegalAI - Backend" cmd /k "cd /d %SCRIPT_DIR%server && echo Backend Server Running... && npm run dev"
timeout /t 2 /nobreak >nul

:: Start Frontend (Port 5173)
echo [+] Starting Frontend on http://localhost:5173
start "LegalAI - Frontend" cmd /k "cd /d %SCRIPT_DIR%client && echo Frontend Running... && npm run dev"
timeout /t 2 /nobreak >nul

:: Start AI Service (Port 8000)
echo [+] Starting AI Service on http://localhost:8000
start "LegalAI - AI Service" cmd /k "cd /d %SCRIPT_DIR%ai-service && echo AI Service Running... && python main.py"
timeout /t 3 /nobreak >nul

echo.
echo ========================================
echo   All Services Started!
echo ========================================
echo.
echo   Backend:    http://localhost:5000
echo   Frontend:   http://localhost:5173
echo   AI Service: http://localhost:8000
echo.
echo   Opening frontend in your browser...
echo.

:: Wait a moment then open browser
timeout /t 5 /nobreak >nul
start http://localhost:5173

echo Done! Close the terminal windows to stop services.
echo Or run stop_all.bat to stop all services at once.
echo.
pause

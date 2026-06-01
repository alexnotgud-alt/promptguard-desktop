@echo off
echo =============================================
echo  PromptGuard - Building .exe
echo =============================================
echo.

:: Check Node is installed
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js is not installed or not in PATH.
    echo Download it from https://nodejs.org and re-run this script.
    pause
    exit /b 1
)

echo [1/4] Closing any running PromptGuard instance...
taskkill /f /im "PromptGuard.exe" >nul 2>&1
taskkill /f /im "promptguard-desktop.exe" >nul 2>&1
timeout /t 1 /nobreak >nul

echo [2/4] Clearing old build output...
if exist "dist" (
    rmdir /s /q "dist" >nul 2>&1
)

echo [3/4] Installing dependencies...
call npm install --silent
echo.

echo [4/4] Building PromptGuard.exe ...
call npm run build
echo.

if exist "dist\PromptGuard.exe" (
    echo =============================================
    echo  SUCCESS!
    echo  dist\PromptGuard.exe is ready.
    echo  Double-click it to launch.
    echo =============================================
) else if exist "dist\win-unpacked\PromptGuard.exe" (
    echo =============================================
    echo  SUCCESS!
    echo  dist\win-unpacked\PromptGuard.exe is ready.
    echo  Double-click it to launch.
    echo =============================================
) else (
    echo =============================================
    echo  Build failed - no .exe found in dist\
    echo  Check the errors above.
    echo =============================================
)

echo.
pause

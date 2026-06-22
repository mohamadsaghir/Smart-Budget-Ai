@echo off
title Smart Budget AI Desktop
echo.
echo  ============================================
echo   Smart Budget AI Desktop - Starting...
echo  ============================================
echo.

cd /d "%~dp0"

echo  [1/3] Closing any old instances...
taskkill /F /IM electron.exe >nul 2>&1

echo  [2/3] Starting Vite renderer server...
start "Vite Server" cmd /c "npm run dev:renderer"

echo  [3/3] Waiting for Vite to be ready...
timeout /t 4 /nobreak >nul

echo  [4/3] Launching Electron app...
call npm run dev:electron

echo.
echo  App closed. Press any key to exit.
pause >nul

@echo off
cd /d "%~dp0"
start "" /b cmd /c "timeout /t 2 >nul & start http://localhost:4173"
node server\server.js
pause

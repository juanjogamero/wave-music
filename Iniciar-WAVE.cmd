@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instala Node.js 24.12 o posterior. & pause & exit /b 1)
if not exist node_modules (call npm ci || goto fin)
if not exist dist\index.html (call npm run build || goto fin)
call npm run local
:fin
pause

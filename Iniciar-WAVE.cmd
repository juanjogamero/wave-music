@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Instala Node.js 24.12 o posterior. & pause & exit /b 1)
if not exist node_modules (call npm ci || goto fin)
if not exist dist\index.html (call npm run build || goto fin)
rem Audio completo con yt-dlp (uso personal, en este ordenador). Se descarga una sola vez.
if not exist yt-dlp.exe (
  echo Descargando yt-dlp...
  powershell -NoProfile -Command "Invoke-WebRequest https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe -OutFile yt-dlp.exe" || goto fin
)
if not exist .env (
  > .env echo WAVE_YTDLP_SEARCH=1
  >> .env echo WAVE_YTDLP_BIN=%~dp0yt-dlp.exe
  >> .env echo WAVE_YTDLP_ARGS=--js-runtimes node
  >> .env echo WAVE_PUBLIC_API_URL=http://127.0.0.1:8787/api
)
yt-dlp.exe -U >nul 2>nul
call npm run local
:fin
pause

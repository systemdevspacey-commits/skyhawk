@echo off
cd /d "%~dp0"
if not exist dist\server.mjs (
  echo Execute npm.cmd ci e npm.cmd run build antes de iniciar.
  pause
  exit /b 1
)
echo Abra http://127.0.0.1:8787 no navegador.
node dist\server.mjs
pause

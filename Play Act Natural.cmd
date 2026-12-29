@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 or newer to host a game, or open the offline solo HTML file.
  pause
  exit /b 1
)
if not exist node_modules\three\build\three.module.js goto install
if not exist node_modules\ws\index.js goto install
goto play
:install
echo Installing game dependencies...
call npm.cmd ci --omit=dev --ignore-scripts --no-fund --no-audit
if errorlevel 1 (
  pause
  exit /b 1
)
:play
set PORT=4173
node server.js --open
if errorlevel 1 pause

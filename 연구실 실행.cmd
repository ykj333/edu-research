@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 goto error
if not exist "node_modules\.bin\next.cmd" (
  call npm ci || goto error
)
if not exist "prisma\research.db" (
  node -e "new (require('node:sqlite').DatabaseSync)('prisma/research.db').close()" || goto error
  call npm run db || goto error
)
if not exist "node_modules\.prisma\client\index.js" (
  call npm run db || goto error
)
if not exist ".next\BUILD_ID" (
  call npm run build || goto error
)
curl.exe --noproxy "*" -fsS http://127.0.0.1:3465/api >nul 2>&1
if not errorlevel 1 (
  start "" "http://127.0.0.1:3465"
  exit /b
)
echo EduResearch AI - http://127.0.0.1:3465
start "" /b node -e "let n=0;const t=setInterval(async()=>{if(++n>45)process.exit(1);try{if((await fetch('http://127.0.0.1:3465/api')).ok){clearInterval(t);require('child_process').execFile('explorer.exe',['http://127.0.0.1:3465'])}}catch{}},1000)"
call npm start
if not errorlevel 1 exit /b
:error
echo Please check Node.js 24, npm, and port 3465.
pause


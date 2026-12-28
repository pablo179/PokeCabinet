@echo off
setlocal
cd /d "%~dp0" || exit /b 1
call npm.cmd run release
set "result=%errorlevel%"
pause
exit /b %result%

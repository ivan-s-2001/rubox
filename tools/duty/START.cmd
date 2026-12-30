@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0" || goto folder_error
if not exist "START.ps1" goto missing
if not exist "stress-run.mjs" goto missing
if not exist "voicebank\voice-bank.json" goto missing
if not exist "start-logs" mkdir "start-logs"
echo SHLYUZ Duty v6 - START
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0START.ps1" %*
set "result=%errorlevel%"
echo.
echo Exit code: %result%
if not "%result%"=="0" echo ERROR: send a screenshot of this window or the newest log in start-logs.
echo Press any key to close this window.
pause >nul
popd
exit /b %result%
:missing
echo ERROR: Extract ALL files from the ZIP first. Do not start it inside the archive.
pause
popd
exit /b 2
:folder_error
echo ERROR: Cannot open the script folder.
pause
exit /b 2

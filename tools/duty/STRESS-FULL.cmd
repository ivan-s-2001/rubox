@echo off
setlocal DisableDelayedExpansion
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "result=1"
set "NODE_EXE=%ProgramFiles%\nodejs\node.exe"
if exist "%NODE_EXE%" goto check_node
set "NODE_EXE=node.exe"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js not found. Install Node.js 24+ from https://nodejs.org/
    goto finish
)
:check_node
"%NODE_EXE%" -v
if errorlevel 1 (
    echo ERROR: Node.js failed to start.
    goto finish
)
"%NODE_EXE%" -e "process.exit(parseInt(process.versions.node,10)>=24?0:1)"
if errorlevel 1 (
    echo ERROR: Node.js 24+ required or version check failed.
    goto finish
)
if not exist "stress-run.mjs" (
    echo ERROR: stress-run.mjs not found.
    goto finish
)
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
"%NODE_EXE%" stress-run.mjs full %*
set "result=%errorlevel%"
:finish
popd
pause
exit /b %result%

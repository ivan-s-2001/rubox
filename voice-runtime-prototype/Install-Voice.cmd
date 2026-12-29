@echo off
chcp 65001 >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-voice.ps1"
if errorlevel 1 (echo Установка не выполнена.& pause & exit /b 1)
pause

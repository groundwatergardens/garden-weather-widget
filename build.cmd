@echo off
rem Double-click this to build the widget. The window stays open so you can see what happened.
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-windows.ps1"
echo.
pause

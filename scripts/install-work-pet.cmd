@echo off
setlocal
node "%~dp0install-work-pet.mjs" %*
if errorlevel 1 (pause & exit /b 1)
pause

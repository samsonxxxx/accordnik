@echo off
cd /d "%~dp0"
node phone.mjs --open
if errorlevel 1 pause

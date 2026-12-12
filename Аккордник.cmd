@echo off
title Accordnik - Admin - localhost 4180
cd /d "%~dp0"
if not exist "dist\index.html" call npm.cmd run build
if not exist "dist\index.html" exit /b 1
node server.mjs --open
if errorlevel 1 pause

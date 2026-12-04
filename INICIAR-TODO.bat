@echo off
title SANTI NEXUS - Lanzador
cd /d "%~dp0"
start "SANTI NEXUS - BACKEND" cmd /k "cd /d %~dp0 && node server.js"
timeout /t 5 >nul
start "SANTI NEXUS - FRONTEND" cmd /k "cd /d %~dp0 && npm run dev"
echo Se abrieron 2 ventanas: BACKEND y FRONTEND.
echo Abre Chrome en http://127.0.0.1:5174  -  NO cierres esas 2 ventanas.
pause

@echo off
chcp 65001 >nul
cd /d "%~dp0"
where py >nul 2>nul && (py server.py & goto end)
where python >nul 2>nul && (python server.py & goto end)
echo Python not found. Please open index.html directly, or install Python from python.org
:end
pause

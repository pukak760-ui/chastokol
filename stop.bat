@echo off
chcp 65001 >nul
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8321 " ^| findstr LISTENING') do taskkill /f /pid %%a >nul 2>&1
echo  Сервер игры остановлен.
timeout /t 2 /nobreak >nul

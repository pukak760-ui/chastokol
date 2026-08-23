@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist dist\index.html (
  echo.
  echo  Игра ещё не собрана. Сначала запустите setup.bat
  echo.
  pause
  exit /b 1
)
echo  ЧАСТОКОЛ: запускаю сервер http://localhost:8321 ...
start "" http://localhost:8321
node server.js

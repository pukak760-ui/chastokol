@echo off
chcp 65001 >nul
title CHASTOKOL - setup
cd /d "%~dp0"
echo ======================================================
echo   ЧАСТОКОЛ — полная подготовка игры
echo ======================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [!] Node.js не найден. Пробую установить автоматически...
  where winget >nul 2>nul
  if not errorlevel 1 (
    winget install OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
    set "PATH=%PATH%;%ProgramFiles%\nodejs"
  )
)
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [!] Не вышло. Установите Node.js с https://nodejs.org
  echo     и запустите setup.bat ещё раз.
  echo.
  pause
  exit /b 1
)

echo.
echo [1/4] Ставим зависимости...
call npm install --no-audit --no-fund
if errorlevel 1 ( echo [!] Ошибка npm install & pause & exit /b 1 )

echo [2/4] Собираем игру...
call npm run build
if errorlevel 1 ( echo [!] Ошибка сборки & pause & exit /b 1 )

echo [3/4] Рисуем иконку игры...
powershell -NoProfile -ExecutionPolicy Bypass -File make_icon.ps1

echo [4/4] Создаём ярлык на рабочем столе...
powershell -NoProfile -Command "$ws=New-Object -ComObject WScript.Shell; $name=-join([char]1063,[char]1072,[char]1089,[char]1090,[char]1086,[char]1082,[char]1086,[char]1083); $d=[Environment]::GetFolderPath('Desktop'); $sc=$ws.CreateShortcut((Join-Path $d ($name+'.lnk'))); $sc.TargetPath='wscript.exe'; $sc.Arguments=[char]34+'%~dp0launcher.vbs'+[char]34; $sc.WorkingDirectory='%~dp0'; if(Test-Path '%~dp0icon.ico'){$sc.IconLocation='%~dp0icon.ico,0'}; $sc.Description='Chastokol - pixel defense'; $sc.Save()"

echo.
echo ======================================================
echo   ГОТОВО! Ярлык «Частокол» появился на рабочем столе.
echo   Двойной клик по ярлыку — и можно играть.
echo ======================================================
echo.
pause

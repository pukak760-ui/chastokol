@echo off
chcp 65001 >nul
title CHASTOKOL — Master of Installation
cd /d "%~dp0"
color 0E

:WELCOME
cls
echo.
echo   ╔══════════════════════════════════════════════════════════╗
echo   ║                                                            ║
echo   ║        ▄████▄  ▄▄▄▄▄▄▄  ▄████▄  ▄▄▄▄▄▄▄  ▄████▄           ║
echo   ║        ██      ██       ██  ██    ██    ██  ██            ║
echo   ║        ██      ██████   ██████    ██    ██  ██            ║
echo   ║        ██      ██       ██  ██    ██    ██  ██            ║
echo   ║        ▀████▀  ▀▀▀▀▀▀▀  ▀▀  ▀▀    ▀▀    ▀████▀            ║
echo   ║         Ч  А  С  Т  О  К  О  Л                             ║
echo   ║         Defense of the northern village                    ║
echo   ║                                                            ║
echo   ╚══════════════════════════════════════════════════════════╝
echo.
echo    Master of installation will do everything by himself:
echo.
echo      [1] Prepare the game (build it if necessary)
echo      [2] Draw a pixel icon
echo      [3] Create the shortcut "Chastokol (Palisade)" on the desktop
echo      [4] Add the game to the "Start" menu
echo.
echo    After that, just double-click the shortcut — and play.
echo.
set /p "=    Press ENTER to continue, or close the window to cancel... " <nul
pause >nul

:INSTALL
cls
echo.
echo   ┌──────────────────────────────────────────────────────┐
echo   │  INSTALLATION IN PROGRESS...                          │
echo   └──────────────────────────────────────────────────────┘
echo.

echo   [1/5] Checking the game files...
if exist "dist\index.html" (
    echo         Game is already built — OK
    goto ICON
)

echo         Build needed. Checking Node.js...
where node >nul 2>nul
if errorlevel 1 (
    echo         Node.js not found. Trying to install it automatically...
    where winget >nul 2>nul
    if errorlevel 1 (
        echo.
        echo   [X] Error: cannot install Node.js.
        echo       Install it yourself: https://nodejs.org ^(LTS^)
        echo       and run the installation again.
        echo.
        pause
        exit /b 1
    )
    winget install OpenJS.NodeJS.LTS --silent --accept-package-agreements --accept-source-agreements
    set "PATH=%PATH%;%ProgramFiles%\nodejs"
)
where node >nul 2>nul
if errorlevel 1 (
    echo.
    echo   [X] Error: Node.js was not installed.
    echo       Install from https://nodejs.org and run again.
    pause
    exit /b 1
)

echo   [2/5] Installing dependencies ^(this may take several minutes^)...
call npm install --no-audit --no-fund
if errorlevel 1 goto ERR

echo   [3/5] Building the game...
call npm run build
if errorlevel 1 goto ERR
echo         Build complete — OK

:ICON
echo   [4/5] Drawing the game icon...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
 "Add-Type -AssemblyName System.Drawing;" ^
 "$b=New-Object System.Drawing.Bitmap 32,32;" ^
 "$g=[System.Drawing.Graphics]::FromImage($b);" ^
 "function Px($x,$y,$w,$h,$c){$br=New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($c));$g.FillRectangle($br,$x,$y,$w,$h);$br.Dispose()};" ^
 "Px 0 0 32 32 '#0e1530';" ^
 "foreach($s in @(@(4,3),@(9,6),@(15,2),@(22,6),@(27,10),@(12,9),@(6,10),@(19,4))){Px $s[0] $s[1] 1 1 '#f2ead8'};" ^
 "Px 24 3 5 5 '#f2ead8';Px 27 3 2 5 '#c9cfd6';" ^
 "Px 0 27 32 5 '#241a10';" ^
 "for($x=0;$x -lt 32;$x+=3){Px $x 14 2 13 '#6e4823';Px $x 14 1 13 '#a06c38';Px $x 12 2 2 '#4a2f16'};" ^
 "Px 13 9 3 18 '#4a2f16';Px 22 9 3 18 '#4a2f16';Px 12 11 10 2 '#6e4823';" ^
 "Px 11 7 2 3 '#f0c050';Px 11 6 2 2 '#e2543e';" ^
 "Px 25 7 2 3 '#f0c050';Px 25 6 2 2 '#e2543e';" ^
 "Px 15 20 6 7 '#4a76b0';Px 16 21 4 5 '#31517c';Px 17 22 2 3 '#f0c050';" ^
 "Px 11 19 1 9 '#c9cfd6';Px 24 19 1 9 '#c9cfd6';" ^
 "$g.Dispose();" ^
 "$ic=[System.Drawing.Icon]::FromHandle($b.GetHicon());" ^
 "$fs=[System.IO.File]::Create('%~dp0icon.ico');" ^
 "$ic.Save($fs);$fs.Close();$b.Dispose()"
if exist "icon.ico" (echo         Icon is ready — OK) else (echo         Without icon ^(not fatal^))

echo   [5/5] Creating the launcher and shortcut...
> "%~dp0Запустить_Частокол.vbs" echo Set fso = CreateObject("Scripting.FileSystemObject")
>>"%~dp0Запустить_Частокол.vbs" echo Set ws  = CreateObject("WScript.Shell")
>>"%~dp0Запустить_Частокол.vbs" echo dir   = fso.GetParentFolderName(WScript.ScriptFullName)
>>"%~dp0Запустить_Частокол.vbs" echo ps    = "$l=[System.Net.HttpListener]::new();$l.Prefixes.Add('http://localhost:8321/');try{$l.Start()}catch{exit};" ^& "$root='" ^& dir ^& "\dist';" ^& "while($l.IsListening){$c=$l.GetContext();$p=$c.Request.Url.LocalPath;if($p -eq '/'){$p='/index.html'};" ^& "$f=Join-Path $root $p.TrimStart('/');" ^& "if(Test-Path $f -PathType Leaf){$b=[IO.File]::ReadAllBytes($f);" ^& "$ct=switch([IO.Path]::GetExtension($f).ToLower()){'.html'{'text/html;charset=utf-8'}'.js'{'application/javascript'}'.css'{'text/css'}'.png'{'image/png'}'.ico'{'image/x-icon'}'.svg'{'image/svg+xml'}'.woff2'{'font/woff2'}default{'application/octet-stream'}};" ^& "$c.Response.ContentType=$ct;$c.Response.ContentLength64=$b.Length;$c.Response.OutputStream.Write($b,0,$b.Length)}else{$c.Response.StatusCode=404};$c.Response.Close()}"
>>"%~dp0Запустить_Частокол.vbs" echo already = False
>>"%~dp0Запустить_Частокол.vbs" echo On Error Resume Next
>>"%~dp0Запустить_Частокол.vbs" echo Set t = CreateObject("MSXML2.XMLHTTP")
>>"%~dp0Запустить_Частокол.vbs" echo t.Open "GET", "http://localhost:8321/", False
>>"%~dp0Запустить_Частокол.vbs" echo t.Send
>>"%~dp0Запустить_Частокол.vbs" echo If t.Status = 200 Then already = True
>>"%~dp0Запустить_Частокол.vbs" echo On Error Goto 0
>>"%~dp0Запустить_Частокол.vbs" echo If Not already Then
>>"%~dp0Запустить_Частокол.vbs" echo   ws.Run "powershell -NoProfile -WindowStyle Hidden -Command """ ^& ps ^& """", 0, False
>>"%~dp0Запустить_Частокол.vbs" echo   WScript.Sleep 1200
>>"%~dp0Запустить_Частокол.vbs" echo End If
>>"%~dp0Запустить_Частокол.vbs" echo ws.Run "http://localhost:8321", 1, False

powershell -NoProfile -Command ^
 "$ws=New-Object -ComObject WScript.Shell;" ^
 "$name=-join([char]1063,[char]1072,[char]1089,[char]1090,[char]1086,[char]1082,[char]1086,[char]1083);" ^
 "$d=[Environment]::GetFolderPath('Desktop');" ^
 "$sc=$ws.CreateShortcut((Join-Path $d ($name+'.lnk')));" ^
 "$sc.TargetPath='wscript.exe';" ^
 "$sc.Arguments=[char]34+'%~dp0Запустить_Частокол.vbs'+[char]34;" ^
 "$sc.WorkingDirectory='%~dp0';" ^
 "if(Test-Path '%~dp0icon.ico'){$sc.IconLocation='%~dp0icon.ico,0'};" ^
 "$sc.Description='Chastokol — pixel defense';" ^
 "$sc.Save();" ^
 "$sm=Join-Path ([Environment]::GetFolderPath('Programs')) 'Chastokol';" ^
 "New-Item -ItemType Directory -Force -Path $sm ^| Out-Null;" ^
 "$sc2=$ws.CreateShortcut((Join-Path $sm ($name+'.lnk')));" ^
 "$sc2.TargetPath='wscript.exe';" ^
 "$sc2.Arguments=[char]34+'%~dp0Запустить_Частокол.vbs'+[char]34;" ^
 "$sc2.WorkingDirectory='%~dp0';" ^
 "if(Test-Path '%~dp0icon.ico'){$sc2.IconLocation='%~dp0icon.ico,0'};" ^
 "$sc2.Save()"
echo         Shortcut created — OK

:DONE
cls
echo.
echo   ╔══════════════════════════════════════════════════════════╗
echo   ║                                                            ║
echo   ║               INSTALLATION COMPLETE!                       ║
echo   ║                                                            ║
echo   ║   On the desktop, the shortcut "Chastokol (Palisade)" has appeared.   ║
echo   ║   Double-click it — and the game will open in the browser. ║
echo   ║                                                            ║
echo   ╚══════════════════════════════════════════════════════════╝
echo.
choice /c YN /m "    Launch the game right now? (Y/N)"
if errorlevel 2 goto END
wscript "%~dp0Запустить_Частокол.vbs"

:END
echo.
echo   You can close this window. Enjoy the game!
timeout /t 3 /nobreak >nul
exit /b 0

:ERR
echo.
echo   [X] Installation error. Read the message above.
echo.
pause
exit /b 1

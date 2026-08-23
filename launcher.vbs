' Тихий запуск игры из ярлыка на рабочем столе (без консольного окна)
Set fso = CreateObject("Scripting.FileSystemObject")
Set ws = CreateObject("WScript.Shell")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
ws.CurrentDirectory = dir
ws.Run "cmd /c """ & dir & "\play.bat""", 0, False

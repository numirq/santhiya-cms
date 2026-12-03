@echo off
rem Uruchamia lokalny podglad strony i otwiera panel Santhiya w Chrome (albo Edge).
rem W panelu wybierz "Pracuj z lokalnym repozytorium" i wskaz ten folder (santhiya-cms).
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
start "Santhiya - podglad strony (nie zamykaj)" cmd /k npx @11ty/eleventy --serve --port=8080
timeout /t 8 /nobreak >nul
set "URL=http://localhost:8080/admin/"
if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" (start "" "%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%URL%" & goto :eof)
if exist "%LocalAppData%\Google\Chrome\Application\chrome.exe" (start "" "%LocalAppData%\Google\Chrome\Application\chrome.exe" "%URL%" & goto :eof)
start "" msedge "%URL%"

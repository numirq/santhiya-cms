@echo off
rem Uruchamia lokalnie podglad strony i panel Santhiya, potem otwiera panel w przegladarce.
cd /d "%~dp0"
set "PATH=C:\Program Files\nodejs;%PATH%"
start "Santhiya - zapis z panelu (nie zamykaj)" cmd /k npx decap-server
start "Santhiya - podglad strony (nie zamykaj)" cmd /k npx @11ty/eleventy --serve --port=8080
timeout /t 8 /nobreak >nul
start "" http://localhost:8080/admin/

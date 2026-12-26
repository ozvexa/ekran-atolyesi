@echo off
rem Ekran Atolyesi: sunucuyu baslatir ve sayfayi tarayicida acar.
cd /d "%~dp0"
dotnet run --project atolye -c Release
if errorlevel 1 pause

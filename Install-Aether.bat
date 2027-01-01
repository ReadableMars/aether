@echo off
setlocal enabledelayedexpansion
title Aether v3.1.0 — 1-Click Installer for Adobe After Effects

echo ============================================================
echo   Aether v3.1.0 — 1-Click Installer for After Effects
echo ============================================================
echo.

set "SRC=%~dp0"
if "%SRC:~-1%"=="\" set "SRC=%SRC:~0,-1%"
set "DEST=%APPDATA%\Adobe\CEP\extensions\com.phonkbeat.marker"

echo [1/3] Enabling Adobe CEP unsigned extension debug mode (CSXS.10 / 11 / 12)...
reg add "HKCU\Software\Adobe\CSXS.10" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
reg add "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
reg add "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul 2>&1
echo       Done.

echo [2/3] Installing Aether to "%DEST%"...
if not exist "%DEST%" mkdir "%DEST%"
robocopy "%SRC%" "%DEST%" /MIR /XD .git docs .agents .serena _archive /XF Install-Aether.bat install-mac.sh README.md README.tr.md .gitignore *.zip *.mp4 >nul
if %ERRORLEVEL% GEQ 8 (
  echo [ERROR] Copy failed with exit code %ERRORLEVEL%.
  pause
  exit /b 1
)
echo       Done.

echo [3/3] Installation complete!
echo.
echo   Next Step: Restart Adobe After Effects, then open:
echo   Window ^> Extensions ^> Aether
echo.
pause
endlocal

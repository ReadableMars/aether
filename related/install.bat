@echo off
setlocal enabledelayedexpansion

set "EXT_ID=com.phonkbeat.marker"
set "SRC_DIR=%~dp0"
if "%SRC_DIR:~-1%"=="\" set "SRC_DIR=%SRC_DIR:~0,-1%"

if /I "%~1"=="--system" (
    set "DEST_BASE=%ProgramFiles(x86)%\Common Files\Adobe\CEP\extensions"
) else (
    set "DEST_BASE=%APPDATA%\Adobe\CEP\extensions"
)
set "DEST_DIR=%DEST_BASE%\%EXT_ID%"

echo ========================================================
echo   PhonkBeat Marker - Adobe After Effects CEP Installer
echo ========================================================
echo Source: %SRC_DIR%
echo Target: %DEST_DIR%
echo.

if not exist "%SRC_DIR%\CSXS\manifest.xml" (
    echo [ERROR] Could not find CSXS\manifest.xml next to install.bat.
    exit /b 1
)

if not exist "%DEST_BASE%" (
    mkdir "%DEST_BASE%"
)

if exist "%DEST_DIR%" (
    echo Removing previous installation...
    rmdir /s /q "%DEST_DIR%"
)

mkdir "%DEST_DIR%"
mkdir "%DEST_DIR%\CSXS"
mkdir "%DEST_DIR%\css"
mkdir "%DEST_DIR%\js"
mkdir "%DEST_DIR%\jsx"

echo Copying extension files...
copy /Y "%SRC_DIR%\index.html" "%DEST_DIR%\index.html" >nul
xcopy /E /I /Y /Q "%SRC_DIR%\CSXS" "%DEST_DIR%\CSXS" >nul
xcopy /E /I /Y /Q "%SRC_DIR%\css" "%DEST_DIR%\css" >nul
xcopy /E /I /Y /Q "%SRC_DIR%\js" "%DEST_DIR%\js" >nul
xcopy /E /I /Y /Q "%SRC_DIR%\jsx" "%DEST_DIR%\jsx" >nul

if errorlevel 1 (
    echo [ERROR] Failed to copy extension files.
    exit /b 1
)

echo Enabling unsigned CEP extensions (PlayerDebugMode=1 for CSXS.11 & CSXS.12)...
reg add "HKCU\Software\Adobe\CSXS.11" /v PlayerDebugMode /t REG_SZ /d "1" /f >nul
reg add "HKCU\Software\Adobe\CSXS.12" /v PlayerDebugMode /t REG_SZ /d "1" /f >nul

echo.
echo [SUCCESS] PhonkBeat Marker installed successfully!
echo Next steps:
echo   1. Restart Adobe After Effects 2024.
echo   2. Open Window ^> Extensions ^> PhonkBeat Marker.
echo.
endlocal
exit /b 0

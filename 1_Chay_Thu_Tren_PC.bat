@echo off
chcp 65001 >nul
title Chinese by Phoenix - Server PC va Dien Thoai (Full Tinh Nang)
cd /d "%~dp0"

set "PATH=%PATH%;D:\Program Files\nodejs"
set "npm_config_cache=D:\AI\_Cache\npm"
set "PIP_CACHE_DIR=D:\AI\_Cache\pip"

if exist "tools\edge_tts_server.py" (
  if exist ".venv\Scripts\python.exe" (
    netstat -ano | findstr ":5005 " | findstr "LISTENING" >nul 2>&1
    if errorlevel 1 (
      echo [1/3] Khoi dong Server Giong doc Edge TTS ^(cong 5005^)...
      start /min "Phoenix Edge TTS" ".venv\Scripts\python.exe" "tools\edge_tts_server.py" --host 0.0.0.0 --port 5005
    )
  )
)

netstat -ano | findstr ":5174 " | findstr "LISTENING" >nul 2>&1
if errorlevel 1 (
  echo [2/3] Khoi dong cong HTTPS 5174 ^(Mo khoa 100%% Micro Thu am tren Dien thoai^)...
  start /min "Phoenix HTTPS Mobile (5174)" cmd /c "cd /d ""%~dp0"" && set ""PATH=%PATH%;D:\Program Files\nodejs"" && call npm run dev:https"
)

echo.
echo ===========================================================================
echo   CHINESE BY PHOENIX - SAN SANG TREN PC VA DIEN THOAI
echo   - Tren PC nay           : http://localhost:5173/
echo   - Tren Dien thoai nhanh : http://192.168.2.15:5173/
echo   - Tren Dien thoai Micro : https://192.168.2.15:5174/  ^(Thu am Full^)
echo ===========================================================================
echo.
call npm run dev
pause

@echo off
chcp 65001 >nul
title Chinese by Phoenix - Tao Am Thanh MP3 Giong Neural
cd /d "%~dp0"

set "PIP_CACHE_DIR=D:\AI\_Cache\pip"

if not exist ".venv\Scripts\python.exe" (
  echo Dang khoi tao moi truong Python .venv tren o D:...
  python -m venv ".venv"
  ".venv\Scripts\python.exe" -m pip install --upgrade pip edge-tts aiohttp
)

echo Dang tao bo file MP3 giong Microsoft Edge Neural cho iPhone ^& PC...
".venv\Scripts\python.exe" "tools\generate_audio_pack.py"
echo.
echo Hoan tat! Ban co the chay file 3_Cap_Nhat_Len_GitHub.bat de day len web.
pause

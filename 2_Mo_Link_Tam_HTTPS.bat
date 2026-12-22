@echo off
chcp 65001 >nul
title Chinese by Phoenix - Link HTTPS Tam Thoi (Dong cua so nay de tat link)
cd /d "D:\AI\Chinese_Lexis_Mastery"
set "PATH=%PATH%;D:\Program Files\nodejs"

echo ========================================================
echo   CHINESE BY PHOENIX - MO LINK HTTPS TAM THOI
echo   (Chay song song, khong anh huong cong 5173 va 5174)
echo ========================================================
echo.

:: Chi khoi dong cong 5175 neu chua chay
netstat -ano | findstr ":5175 " | findstr "LISTENING" >nul
if errorlevel 1 (
  start "Phoenix Preview 5175" /MIN cmd /c "set PATH=%PATH%;D:\Program Files\nodejs && npx vite preview --host 127.0.0.1 --port 5175"
  timeout /t 2 /nobreak >nul
)

del /q "D:\AI\Chinese_Lexis_Mastery\tunnel_url.log" 2>nul
echo Dang tao link HTTPS cong khai tam thoi...
echo (Dong cua so nay bat cu luc nao ban muon tat link tam)
echo.

ssh -T -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:5175 nokey@localhost.run -- --output json > "D:\AI\Chinese_Lexis_Mastery\tunnel_url.log" 2>&1
type "D:\AI\Chinese_Lexis_Mastery\tunnel_url.log"
pause

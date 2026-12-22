@echo off
chcp 65001 >nul
title Chinese by Phoenix - Cap Nhat Len GitHub Pages
cd /d "%~dp0"

set "npm_config_cache=D:\AI\_Cache\npm"

echo ==============================================================
echo   CHINESE BY PHOENIX - DONG GOI ^& DAY LEN GITHUB PAGES
echo ==============================================================

if not exist ".git" (
  echo Khoi tao Git lan dau tien...
  git init
  git branch -M main
  echo.
  set /p REPO_URL="Dan duong link GitHub Repo cua ban (VD: https://github.com/tenban/phoenix-chinese.git): "
  git remote add origin "%REPO_URL%"
)

echo.
echo [1/2] Kiem tra bien dich Web App...
call npm run build
if errorlevel 1 (
  echo [LOI] Bien dich that bai. Vui long kiem tra thong bao loi phia tren.
  pause
  exit /b 1
)

echo.
echo [2/2] Dang day ma nguon ^& am thanh MP3 len GitHub ^(GitHub Actions se tu dong xuat ban Pages^)...
git add -A
git commit -m "Update Chinese by Phoenix"
git push -u origin main

echo.
echo ==============================================================
echo   THANH CONG! Sau khoang 45 giay, trang GitHub Pages cua ban
echo   se cap nhat phien ban moi nhat tren ca PC ^& Dien thoai!
echo ==============================================================
pause

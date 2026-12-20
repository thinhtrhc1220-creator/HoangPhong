@echo off
chcp 65001 >nul
title TatsuYTB Setup
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua cai Node.js. Tai ban LTS tai https://nodejs.org roi chay lai file nay.
  pause
  exit /b 1
)
echo Node:
node -v
echo npm:
call npm -v

REM Lock cu lam npm co bien dich thu vien native (can Visual Studio) -> xoa de dung ban dung san
if exist package-lock.json del /f /q package-lock.json

echo.
echo === Cai thu vien (lan dau co the mat vai phut) ===
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo.
  echo [LOI] npm install that bai. Thu: xoa thu muc node_modules va file package-lock.json roi chay lai setup.bat
  pause
  exit /b 1
)

echo.
echo === Cai yt-dlp (tai nhac YouTube/SoundCloud/TikTok) ===
node tools\install-ytdlp.js

echo.
echo === Kiem tra moi truong ===
node tools\doctor.js
echo.
echo === Thu bot voi dang nhap gia (khong dung Facebook) ===
node tools\selftest.js
echo.
echo Xong. Chay bot that bang: run.bat
pause

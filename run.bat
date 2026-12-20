@echo off
chcp 65001 >nul
title TatsuYTB Bot
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] Chua cai Node.js. Tai ban LTS tai https://nodejs.org roi chay lai.
  pause
  exit /b 1
)

:loop
echo.
echo ===== Khoi dong TatsuYTB (%date% %time%) =====
node index.js
set CODE=%ERRORLEVEL%

REM Ma 0 = dung chu dong | 3 = loi dang nhap | 4 = loi config | 5 = chet lien tuc  -> KHONG tu chay lai
if "%CODE%"=="0" goto done
if "%CODE%"=="3" goto done
if "%CODE%"=="4" goto done
if "%CODE%"=="5" goto done
if "%CODE%"=="6" goto done

echo.
echo [!] Tien trinh giam sat bi thoat bat ngo (ma %CODE%). Se chay lai sau 15 giay... (dong cua so de huy)
timeout /t 15 /nobreak >nul
goto loop

:done
echo.
echo Bot da dung (ma %CODE%). Xem thong bao phia tren de biet ly do.
pause

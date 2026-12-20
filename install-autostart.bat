@echo off
chcp 65001 >nul
cd /d "%~dp0"
REM Tu chay bot khi dang nhap Windows (Task Scheduler). Go bo: remove-autostart.bat
schtasks /Create /TN "TatsuYTB-Bot" /TR "\"%~dp0run.bat\"" /SC ONLOGON /RL LIMITED /F
if errorlevel 1 (echo [LOI] Khong tao duoc tac vu. Thu chay file nay bang "Run as administrator".) else (echo Da bat tu chay cung Windows.)
echo.
echo Goi y: tat che do Sleep de bot chay lien tuc:  powercfg /change standby-timeout-ac 0
pause

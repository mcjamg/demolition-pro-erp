@echo off
chcp 65001 > nul
cd /d "%~dp0"
echo ========================================================
echo   철거PRO ERP 웹 서버를 시작합니다...
echo   - 내 PC 브라우저가 자동으로 열립니다 (http://localhost:3100)
echo   - 아래 표시되는 Wi-Fi 주소로 스마트폰/다른 PC도 접속 가능합니다.
echo   - 종료하려면 이 창을 닫아 주세요.
echo ========================================================
start "" http://localhost:3100
node server/index.js
pause

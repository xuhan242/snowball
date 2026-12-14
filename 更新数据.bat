@echo off
chcp 65001 > nul
cd /d "%~dp0app"
if not exist logs mkdir logs
echo [%date% %time%] 开始周度数据巡检 >> logs\weekly.log
node tools\weekly-update.mjs >> logs\weekly.log 2>&1
echo [%date% %time%] 结束，退出码 %errorlevel% >> logs\weekly.log
if errorlevel 1 (
  echo 数据更新失败，详见 app\logs\weekly.log
) else (
  echo 数据更新完成
)
pause

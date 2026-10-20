@echo off
chcp 65001 >nul
title Mum Called - AI 模拟反诈演练系统
color 0A

echo ======================================================================
echo           Mum Called: AI 反诈演练与应急处置系统 - 一键启动
echo ======================================================================
echo.

where python >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo [错误] 未检测到 Python 环境！请先安装 Python 3.10+ 并添加到系统 PATH。
    pause
    exit /b
)

where npm >nul 2>&1
if %errorlevel% neq 0 (
    color 0C
    echo [错误] 未检测到 Node.js/NPM 环境！请先安装 Node.js 18+。
    pause
    exit /b
)

echo [1/3] 检查前端依赖...
if not exist "%~dp0frontend\node_modules" (
    echo [提示] 首次运行，正在为前端安装依赖模块，请稍候...
    cd /d "%~dp0frontend"
    call npm install
)

echo.
echo [2/3] 正在启动后端服务 (FastAPI / Uvicorn - 端口 8000)...
start "Mum Called - Backend (FastAPI)" cmd /k "cd /d "%~dp0backend" && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

echo.
echo [3/3] 正在启动前端服务 (Vite - 端口 5173)...
start "Mum Called - Frontend (Vite)" cmd /k "cd /d "%~dp0frontend" && npm run dev"

echo.
echo ======================================================================
echo  服务启动成功！正在自动在浏览器中打开主界面...
echo.
echo  * 前端体验界面:  http://localhost:5173
echo  * 后端接口文档:  http://127.0.0.1:8000/docs
echo.
echo  [提示] 
echo  - 后端与前端服务已在两个独立窗口中运行。
echo  - 如需停止服务，可直接关闭对应窗口，或双击运行目录下的 stop.bat。
echo ======================================================================
echo.

ping 127.0.0.1 -n 4 >nul
start http://localhost:5173

echo 按任意键可退出此启动器窗口 (服务将继续在后台运行)...
pause >nul
exit
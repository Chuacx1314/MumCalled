# Mum Called: 一键启动脚本 (PowerShell 版)
$OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host "          Mum Called: AI 反诈演练与应急处置系统 - 一键启动" -ForegroundColor Cyan
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host ""

$rootPath = $PSScriptRoot

# 检查 Python
if (-not (Get-Command python -ErrorAction SilentlyContinue)) {
    Write-Host "[错误] 未检测到 Python 环境！请先安装 Python 3.10+。" -ForegroundColor Red
    pause
    exit
}

# 检查 Node / npm
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-Host "[错误] 未检测到 Node.js/NPM 环境！请先安装 Node.js 18+。" -ForegroundColor Red
    pause
    exit
}

# 检查前端依赖
$frontendModules = Join-Path $rootPath "frontend\node_modules"
if (-not (Test-Path $frontendModules)) {
    Write-Host "[提示] 首次运行，正在安装前端依赖模块..." -ForegroundColor Yellow
    Set-Location (Join-Path $rootPath "frontend")
    npm install
}

# 启动后端
Write-Host "[1/2] 正在启动后端服务 (FastAPI / Uvicorn - 端口 8000)..." -ForegroundColor Green
$backendProcess = Start-Process -FilePath "cmd.exe" -ArgumentList "/k cd /d `"$rootPath\backend`" && python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload" -PassThru

# 启动前端
Write-Host "[2/2] 正在启动前端服务 (Vite - 端口 5173)..." -ForegroundColor Green
$frontendProcess = Start-Process -FilePath "cmd.exe" -ArgumentList "/k cd /d `"$rootPath\frontend`" && npm run dev" -PassThru

Write-Host ""
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host " 服务启动完成！" -ForegroundColor Green
Write-Host " * 前端体验界面:  http://localhost:5173" -ForegroundColor White
Write-Host " * 后端接口文档:  http://127.0.0.1:8000/docs" -ForegroundColor White
Write-Host "======================================================================" -ForegroundColor Cyan
Write-Host ""

Start-Sleep -Seconds 3
Start-Process "http://localhost:5173"

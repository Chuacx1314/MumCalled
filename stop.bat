@echo off
chcp 65001 >nul
title Mum Called - 停止服务
color 0E

echo ======================================================================
echo           Mum Called: 正在关闭所有相关后台服务...
echo ======================================================================
echo.

powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 8000, 5173 -ErrorAction SilentlyContinue | ForEach-Object { $proc = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; Write-Host ('[已停止] 进程: ' + $proc.Name + ' (PID: ' + $_.OwningProcess + ') 端口: ' + $_.LocalPort); Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"

echo.
echo ======================================================================
echo  所有服务已成功关闭！端口 8000 与 5173 已释放。
echo ======================================================================
echo.
ping 127.0.0.1 -n 3 >nul
exit
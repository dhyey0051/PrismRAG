@echo off
title PrismRAG Local Frontend
echo ===================================================
echo   PrismRAG Local Frontend - Starting Vite Server...
echo ===================================================
cd /d "%~dp0frontend"

if not exist "node_modules" (
    echo Installing node dependencies...
    npm install
)

echo Starting frontend dev server...
npm run dev
pause

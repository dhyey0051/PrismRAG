@echo off
title PrismRAG Local Backend (Zero API Key)
echo ===================================================
echo   PrismRAG Local Backend - Starting FastAPI...
echo   No API keys required (100%% Local AI Execution)
echo ===================================================
cd /d "%~dp0backend"

if not exist ".venv" (
    echo Creating virtual environment .venv...
    python -m venv .venv
)

call .venv\Scripts\activate.bat
echo Installing/Verifying requirements...
pip install -r requirements.txt

echo Starting backend on http://127.0.0.1:8000 ...
python main.py
pause

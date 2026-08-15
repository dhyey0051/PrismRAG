@echo off
title PrismRAG Local Launcher (Zero API Key)
echo ===================================================
echo   PrismRAG Local Launcher - Universal 0-API-Key RAG
echo ===================================================
start "PrismRAG Backend" cmd /k "%~dp0run_backend.bat"
timeout /t 3 /nobreak >nul
start "PrismRAG Frontend" cmd /k "%~dp0run_frontend.bat"
echo Done! Backend and Frontend are starting in separate windows.

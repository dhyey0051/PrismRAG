#!/usr/bin/env bash
echo "==================================================="
echo "  PrismRAG Local Backend - Starting FastAPI..."
echo "  No API keys required (100% Local AI Execution)"
echo "==================================================="
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR/backend"

if [ ! -d ".venv" ]; then
    echo "Creating virtual environment .venv..."
    python3 -m venv .venv
fi

source .venv/bin/activate
pip install -r requirements.txt

echo "Starting backend server on http://127.0.0.1:8000 ..."
python3 main.py

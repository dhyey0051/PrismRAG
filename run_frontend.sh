#!/usr/bin/env bash
echo "==================================================="
echo "  PrismRAG Local Frontend - Starting Vite Server..."
echo "==================================================="
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR/frontend"

if [ ! -d "node_modules" ]; then
    echo "Installing node dependencies..."
    npm install
fi

echo "Starting frontend dev server..."
npm run dev

#!/usr/bin/env bash
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
echo "==================================================="
echo "  PrismRAG Universal Local Launcher (0 API Keys)"
echo "==================================================="
chmod +x "$DIR/run_backend.sh" "$DIR/run_frontend.sh"
"$DIR/run_backend.sh" &
BACKEND_PID=$!
echo "Backend started (PID $BACKEND_PID)..."
sleep 3
"$DIR/run_frontend.sh" &
FRONTEND_PID=$!
echo "Frontend started (PID $FRONTEND_PID)..."
wait $BACKEND_PID $FRONTEND_PID

#!/bin/bash
cd ~/ai-server
export PATH=$HOME/.local/bin:$PATH
# Kill any existing server
pkill -f "uvicorn main:app" 2>/dev/null || true
sleep 1
# Start server
nohup uvicorn main:app --host 0.0.0.0 --port 8000 > server.log 2>&1 &
echo "PID: $!"
sleep 3
# Verify
if curl -s http://localhost:8000/health; then
    echo ""
    echo "Server started successfully!"
else
    echo "Server failed to start. Log:"
    cat server.log
fi

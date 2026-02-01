#!/bin/bash

set -e

echo "🚀 Starting Python service natively (required for Bluetooth on macOS)"
echo ""

cd python-service

if [ ! -d "venv" ]; then
    echo "📦 Creating Python virtual environment..."
    python3 -m venv venv
fi

echo "🔌 Activating virtual environment..."
source venv/bin/activate

echo "📥 Installing/updating dependencies..."
pip install --upgrade pip --quiet
pip install -r requirements.txt --quiet

echo ""
echo "✅ Starting Python service on http://localhost:8000"
echo "   Make sure Docker containers are running (db, app)"
echo "   Press Ctrl+C to stop"
echo ""

export DATABASE_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public}"
export PYTHON_SERVICE_URL="http://localhost:8000"

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
